package com.blog.service.distribution;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.Post;
import com.blog.data.mapper.PostMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.ResourceLoader;
import org.springframework.stereotype.Service;
import org.w3c.dom.Document;
import org.w3c.dom.Element;

import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.transform.OutputKeys;
import javax.xml.transform.Transformer;
import javax.xml.transform.TransformerFactory;
import javax.xml.transform.dom.DOMSource;
import javax.xml.transform.stream.StreamResult;
import java.io.InputStream;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** 公开内容分发：RSS、站点地图、抓取说明和文章分享页 HTML。只读取已发布文章。 */
@Service
public class DistributionService {

    private static final Logger log = LoggerFactory.getLogger(DistributionService.class);

    private static final int FEED_LIMIT = 20;
    private static final String SITEMAP_NAMESPACE = "http://www.sitemaps.org/schemas/sitemap/0.9";
    private static final List<String> CANONICAL_PAGES = List.of("/", "/archive", "/tags", "/series", "/about");
    private static final DateTimeFormatter RSS_DATE_FORMAT =
            DateTimeFormatter.ofPattern("EEE, dd MMM yyyy HH:mm:ss Z", Locale.US);

    private static final Pattern HEAD_END = Pattern.compile("</head\\s*>", Pattern.CASE_INSENSITIVE);
    private static final Pattern TITLE_TAG = Pattern.compile("(?is)<title\\b[^>]*>.*?</title\\s*>");
    private static final Pattern META_TAG = Pattern.compile("(?is)<meta\\b[^>]*>");
    private static final Pattern LINK_TAG = Pattern.compile("(?is)<link\\b[^>]*>");
    private static final Pattern META_NAME_DESCRIPTION =
            Pattern.compile("(?is)\\bname\\s*=\\s*(?:\"description\"|'description'|description(?=[\\s/>]))");
    private static final Pattern META_OG_PROPERTY =
            Pattern.compile("(?is)\\bproperty\\s*=\\s*(?:\"og:(?:title|description|url)\"|'og:(?:title|description|url)'|og:(?:title|description|url)(?=[\\s/>]))");
    private static final Pattern LINK_REL_CANONICAL =
            Pattern.compile("(?is)\\brel\\s*=\\s*(?:\"canonical\"|'canonical'|canonical(?=[\\s/>]))");

    private final PostMapper postMapper;
    private final ResourceLoader resourceLoader;
    private final ZoneId zone;

    public DistributionService(PostMapper postMapper, ResourceLoader resourceLoader,
                               @Value("${blog.stats.time-zone:Asia/Shanghai}") String timeZone) {
        this.postMapper = postMapper;
        this.resourceLoader = resourceLoader;
        this.zone = parseZone(timeZone);
    }

    /** 最近 20 篇公开文章的 RSS 2.0 XML。只取发布版本的标题和摘要，不读取草稿和正文。 */
    public String buildRss(String baseUrl, String siteName, String siteDescription) {
        List<Post> posts = postMapper.selectList(new LambdaQueryWrapper<Post>()
                .select(Post::getId, Post::getSlug, Post::getTitle, Post::getExcerpt, Post::getPublishedAt)
                .isNotNull(Post::getPublishedAt)
                .orderByDesc(Post::getPublishedAt)
                .orderByDesc(Post::getId)
                .last("LIMIT " + FEED_LIMIT));
        Document document = newDocument();
        Element rss = document.createElement("rss");
        rss.setAttribute("version", "2.0");
        document.appendChild(rss);
        Element channel = document.createElement("channel");
        rss.appendChild(channel);
        appendText(document, channel, "title", isBlank(siteName) ? "Blog" : siteName.trim());
        appendText(document, channel, "link", baseUrl);
        appendText(document, channel, "description", nullToEmpty(siteDescription));
        for (Post post : posts) {
            Element item = document.createElement("item");
            channel.appendChild(item);
            String link = postUrl(baseUrl, post.getSlug());
            appendText(document, item, "title", nullToEmpty(post.getTitle()));
            appendText(document, item, "link", link);
            Element guid = document.createElement("guid");
            guid.setAttribute("isPermaLink", "true");
            guid.setTextContent(link);
            item.appendChild(guid);
            appendText(document, item, "description", nullToEmpty(post.getExcerpt()));
            appendText(document, item, "pubDate", formatPubDate(post.getPublishedAt()));
        }
        return serialize(document);
    }

    /** 站点地图：规范公开页面和全部公开文章，顺序固定。 */
    public String buildSitemap(String baseUrl) {
        List<Post> posts = postMapper.selectList(new LambdaQueryWrapper<Post>()
                .select(Post::getId, Post::getSlug, Post::getPublishedAt)
                .isNotNull(Post::getPublishedAt)
                .orderByDesc(Post::getPublishedAt)
                .orderByDesc(Post::getId));
        Document document = newDocument();
        Element urlset = document.createElementNS(SITEMAP_NAMESPACE, "urlset");
        document.appendChild(urlset);
        for (String page : CANONICAL_PAGES) {
            appendUrl(document, urlset, baseUrl + page);
        }
        for (Post post : posts) {
            appendUrl(document, urlset, postUrl(baseUrl, post.getSlug()));
        }
        return serialize(document);
    }

    /** robots.txt 纯文本内容。 */
    public String buildRobots(String baseUrl) {
        return "User-agent: *\nAllow: /\nSitemap: " + baseUrl + "/sitemap.xml\n";
    }

    /**
     * 用构建后的 index.html 模板为公开文章生成分享页 HTML。
     * 保留模板原有挂载节点和带哈希的资源，只替换或注入标题与分享元数据。
     */
    public String renderPostHtml(String baseUrl, String templateLocation, String slug, String siteName) {
        Post post = postMapper.selectOne(new LambdaQueryWrapper<Post>()
                .select(Post::getId, Post::getSlug, Post::getTitle, Post::getExcerpt, Post::getPublishedAt)
                .eq(Post::getSlug, slug)
                .isNotNull(Post::getPublishedAt));
        if (post == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文章不存在");
        }
        String template = loadTemplate(templateLocation);
        return injectMetadata(template, baseUrl, post, siteName);
    }

    private String loadTemplate(String templateLocation) {
        if (isBlank(templateLocation)) {
            throw new TemplateUnavailableException();
        }
        try {
            Resource resource = resourceLoader.getResource(templateLocation.trim());
            if (!resource.exists() || !resource.isReadable()) {
                throw new TemplateUnavailableException();
            }
            try (InputStream inputStream = resource.getInputStream()) {
                return new String(inputStream.readAllBytes(), StandardCharsets.UTF_8);
            }
        } catch (TemplateUnavailableException e) {
            throw e;
        } catch (Exception e) {
            log.warn("读取分发模板失败", e);
            throw new TemplateUnavailableException();
        }
    }

    private static String injectMetadata(String template, String baseUrl, Post post, String siteName) {
        Matcher headEndMatcher = HEAD_END.matcher(template);
        if (!headEndMatcher.find()) {
            throw new TemplateUnavailableException();
        }
        int headEnd = headEndMatcher.start();
        String head = template.substring(0, headEnd);
        String rest = template.substring(headEnd);

        String title = nullToEmpty(post.getTitle());
        String description = nullToEmpty(post.getExcerpt());
        String canonical = postUrl(baseUrl, post.getSlug());
        String pageTitle = isBlank(siteName) ? title : title + " - " + siteName.trim();

        String escapedTitle = escapeHtml(title);
        String escapedPageTitle = escapeHtml(pageTitle);
        String escapedDescription = escapeHtml(description);
        String escapedCanonical = escapeHtml(canonical);

        String cleanedHead = removeTags(head, TITLE_TAG, tag -> true);
        cleanedHead = removeTags(cleanedHead, META_TAG,
                tag -> META_NAME_DESCRIPTION.matcher(tag).find() || META_OG_PROPERTY.matcher(tag).find());
        cleanedHead = removeTags(cleanedHead, LINK_TAG, tag -> LINK_REL_CANONICAL.matcher(tag).find());

        String metadata = "    <title>" + escapedPageTitle + "</title>\n"
                + "    <meta name=\"description\" content=\"" + escapedDescription + "\">\n"
                + "    <link rel=\"canonical\" href=\"" + escapedCanonical + "\">\n"
                + "    <meta property=\"og:title\" content=\"" + escapedTitle + "\">\n"
                + "    <meta property=\"og:description\" content=\"" + escapedDescription + "\">\n"
                + "    <meta property=\"og:url\" content=\"" + escapedCanonical + "\">\n";
        return cleanedHead + metadata + rest;
    }

    private static String removeTags(String html, Pattern pattern, Predicate<String> shouldRemove) {
        Matcher matcher = pattern.matcher(html);
        StringBuilder result = new StringBuilder(html.length());
        int last = 0;
        boolean removed = false;
        while (matcher.find()) {
            if (shouldRemove.test(matcher.group())) {
                result.append(html, last, matcher.start());
                last = matcher.end();
                removed = true;
            }
        }
        if (!removed) {
            return html;
        }
        result.append(html, last, html.length());
        return result.toString();
    }

    private static void appendText(Document document, Element parent, String tag, String value) {
        Element element = document.createElement(tag);
        element.setTextContent(value);
        parent.appendChild(element);
    }

    private static void appendUrl(Document document, Element urlset, String loc) {
        Element url = document.createElementNS(SITEMAP_NAMESPACE, "url");
        Element locElement = document.createElementNS(SITEMAP_NAMESPACE, "loc");
        locElement.setTextContent(loc);
        url.appendChild(locElement);
        urlset.appendChild(url);
    }

    private String formatPubDate(LocalDateTime publishedAt) {
        if (publishedAt == null) {
            return "";
        }
        return RSS_DATE_FORMAT.format(publishedAt.atZone(zone));
    }

    private static String postUrl(String baseUrl, String slug) {
        return baseUrl + "/posts/" + nullToEmpty(slug);
    }

    private static Document newDocument() {
        try {
            return DocumentBuilderFactory.newInstance().newDocumentBuilder().newDocument();
        } catch (Exception e) {
            throw new IllegalStateException("无法创建 XML 文档", e);
        }
    }

    private static String serialize(Document document) {
        try {
            TransformerFactory factory = TransformerFactory.newInstance();
            Transformer transformer = factory.newTransformer();
            transformer.setOutputProperty(OutputKeys.ENCODING, "UTF-8");
            transformer.setOutputProperty(OutputKeys.INDENT, "yes");
            StringWriter writer = new StringWriter();
            transformer.transform(new DOMSource(document), new StreamResult(writer));
            return writer.toString();
        } catch (Exception e) {
            throw new IllegalStateException("无法序列化 XML", e);
        }
    }

    /** 按 HTML 文本和属性上下文统一转义五个特殊字符。 */
    static String escapeHtml(String value) {
        if (value == null) {
            return "";
        }
        StringBuilder escaped = new StringBuilder(value.length());
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '&' -> escaped.append("&amp;");
                case '<' -> escaped.append("&lt;");
                case '>' -> escaped.append("&gt;");
                case '"' -> escaped.append("&quot;");
                case '\'' -> escaped.append("&#39;");
                default -> escaped.append(c);
            }
        }
        return escaped.toString();
    }

    private static ZoneId parseZone(String value) {
        if (isBlank(value)) {
            return ZoneId.of("Asia/Shanghai");
        }
        try {
            return ZoneId.of(value.trim());
        } catch (Exception e) {
            log.warn("无效的站点时区配置，使用 Asia/Shanghai");
            return ZoneId.of("Asia/Shanghai");
        }
    }

    private static String nullToEmpty(String value) {
        return value == null ? "" : value;
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    /** 模板缺失、不可读或结构无效时抛出，由接口层转换成不泄露内部路径的失败响应。 */
    public static class TemplateUnavailableException extends RuntimeException {
        public TemplateUnavailableException() {
            super("分发模板不可用");
        }
    }
}
