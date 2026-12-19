package com.blog.it;

import com.blog.api.config.DistributionProperties;
import com.blog.api.config.SiteProperties;
import com.blog.api.distribution.DistributionController;
import com.blog.data.entity.Post;
import com.blog.data.entity.PostDraft;
import com.blog.data.entity.Tag;
import com.blog.data.mapper.PostDraftMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import com.blog.data.mapper.TagMapper;
import com.blog.service.distribution.DistributionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;
import org.xml.sax.InputSource;

import javax.xml.parsers.DocumentBuilderFactory;
import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 公开内容分发接口：RSS、站点地图、robots.txt 和文章分享页 HTML。 */
@TestPropertySource(properties = {
        "blog.distribution.base-url=https://example.test",
        "blog.distribution.template=classpath:distribution-template.html",
        "blog.site.name=测试博客",
        "blog.site.tagline=测试标语"
})
class DistributionApiTest extends IntegrationTestBase {

    private static final String SITEMAP_NAMESPACE = "http://www.sitemaps.org/schemas/sitemap/0.9";
    private static final MediaType RSS_MEDIA_TYPE = new MediaType("application", "rss+xml", StandardCharsets.UTF_8);
    private static final MediaType SITEMAP_MEDIA_TYPE = new MediaType("application", "xml", StandardCharsets.UTF_8);
    private static final MediaType TEXT_PLAIN_UTF8 = new MediaType("text", "plain", StandardCharsets.UTF_8);
    private static final MediaType TEXT_HTML_UTF8 = new MediaType("text", "html", StandardCharsets.UTF_8);

    @Autowired MockMvc mockMvc;
    @Autowired PostMapper postMapper;
    @Autowired PostDraftMapper postDraftMapper;
    @Autowired PostTagMapper postTagMapper;
    @Autowired TagMapper tagMapper;
    @Autowired DistributionService distributionService;
    @Autowired SiteProperties siteProperties;

    @Test
    void rssIsValidXmlWithNewestPublishedPostsEscapedAndIgnoringHostAndDraft() throws Exception {
        String specialTitle = "中文 \"引号\" & <标签>";
        String specialExcerpt = "摘要 \"引号\" & <标签> '单引号'";
        LocalDateTime newest = LocalDateTime.of(2026, 12, 19, 14, 0);
        Post special = createPublishedPost("special", specialTitle, specialExcerpt, newest,
                "正文 SECRET_RSS_BODY");
        saveDraft(special, "草稿标题", "草稿摘要", "草稿正文");
        for (int i = 0; i < 20; i++) {
            createPublishedPost("post-" + i, "标题 " + i, "摘要 " + i,
                    newest.minusMinutes(i + 1), "正文 " + i);
        }
        createUnpublishedPost("unpublished", "未发布标题", "未发布摘要");
        Post deleted = createPublishedPost("deleted", "已删除标题", "已删除摘要",
                newest.plusDays(1), "已删除正文");
        postMapper.deleteById(deleted.getId());

        MvcResult result = mockMvc.perform(get("/api/distribution/rss.xml")
                        .header("Host", "evil.test")
                        .header("X-Forwarded-Host", "evil.test")
                        .header("X-Forwarded-Proto", "http"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(RSS_MEDIA_TYPE))
                .andReturn();
        String xml = result.getResponse().getContentAsString(StandardCharsets.UTF_8);

        assertThat(xml).doesNotContain("evil.test", "草稿标题", "草稿摘要", "SECRET_RSS_BODY",
                "未发布标题", "已删除标题", "<标签>");
        Document document = parseXml(xml);
        Element rss = document.getDocumentElement();
        assertThat(rss.getTagName()).isEqualTo("rss");
        assertThat(rss.getAttribute("version")).isEqualTo("2.0");

        Element channel = (Element) document.getElementsByTagName("channel").item(0);
        assertThat(directChildText(channel, "title")).isEqualTo("测试博客");
        assertThat(directChildText(channel, "link")).isEqualTo("https://example.test");
        assertThat(directChildText(channel, "description")).isEqualTo("测试标语");

        NodeList items = document.getElementsByTagName("item");
        assertThat(items.getLength()).isEqualTo(20);
        Element first = (Element) items.item(0);
        assertThat(directChildText(first, "title")).isEqualTo(specialTitle);
        assertThat(directChildText(first, "link")).isEqualTo("https://example.test/posts/special");
        Element guid = (Element) first.getElementsByTagName("guid").item(0);
        assertThat(guid.getAttribute("isPermaLink")).isEqualTo("true");
        assertThat(guid.getTextContent()).isEqualTo("https://example.test/posts/special");
        assertThat(directChildText(first, "description")).isEqualTo(specialExcerpt);
        assertThat(directChildText(first, "pubDate")).isEqualTo("Sat, 19 Dec 2026 14:00:00 +0800");

        Element second = (Element) items.item(1);
        assertThat(directChildText(second, "title")).isEqualTo("标题 0");
        Element last = (Element) items.item(19);
        assertThat(directChildText(last, "title")).isEqualTo("标题 18");
        assertThat(xml).doesNotContain("标题 19");
        assertThat(first.getElementsByTagName("content").getLength()).isZero();
    }

    @Test
    void sitemapListsCanonicalPagesAndAllPublishedPostsWithStableOrder() throws Exception {
        LocalDateTime newest = LocalDateTime.of(2026, 12, 19, 14, 0);
        createPublishedPost("older", "旧文章", "旧摘要", newest.minusDays(1), "旧正文");
        createPublishedPost("a&b", "转义地址", "转义摘要", newest, "转义正文");
        createUnpublishedPost("draft-post", "草稿", "草稿摘要");
        Post deleted = createPublishedPost("deleted-post", "已删除", "已删除摘要",
                newest.plusDays(1), "已删除正文");
        postMapper.deleteById(deleted.getId());

        MvcResult result = mockMvc.perform(get("/api/distribution/sitemap.xml")
                        .header("Host", "evil.test")
                        .header("X-Forwarded-Host", "evil.test"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(SITEMAP_MEDIA_TYPE))
                .andReturn();
        String xml = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(xml).doesNotContain("evil.test", "draft-post", "deleted-post", "/login", "/register", "/admin", "?utm");
        assertThat(xml).contains("https://example.test/posts/a&amp;b");

        Document document = parseXml(xml);
        Element urlset = document.getDocumentElement();
        assertThat(urlset.getTagName()).isEqualTo("urlset");
        assertThat(urlset.getNamespaceURI()).isEqualTo(SITEMAP_NAMESPACE);
        List<String> locs = locs(document);
        assertThat(locs).containsExactly(
                "https://example.test/",
                "https://example.test/archive",
                "https://example.test/tags",
                "https://example.test/series",
                "https://example.test/about",
                "https://example.test/posts/a&b",
                "https://example.test/posts/older");
        assertThat(locs).allSatisfy(loc -> assertThat(loc).doesNotContain("?"));

        String secondXml = mockMvc.perform(get("/api/distribution/sitemap.xml"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(secondXml).isEqualTo(xml);
    }

    @Test
    void robotsIsPlainTextAndReferencesSitemapUsingConfiguredBaseUrl() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/distribution/robots.txt")
                        .header("Host", "evil.test")
                        .header("X-Forwarded-Host", "evil.test"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(TEXT_PLAIN_UTF8))
                .andReturn();
        String body = result.getResponse().getContentAsString(StandardCharsets.UTF_8);

        assertThat(body).contains("User-agent: *", "Allow: /",
                "Sitemap: https://example.test/sitemap.xml");
        assertThat(body).doesNotContain("evil.test", "\"code\"");
        assertThat(body.trim()).doesNotStartWith("{");
    }

    @Test
    void shareHtmlInjectsUniqueMetadataAndPreservesTemplateAndPublishedContent() throws Exception {
        String specialTitle = "中文 \"引号\" & <标签>";
        String specialExcerpt = "摘要 \"引号\" & <标签> '单引号'";
        Post post = createPublishedPost("share-post", specialTitle, specialExcerpt,
                LocalDateTime.of(2026, 12, 19, 14, 0), "正文发布");
        saveDraft(post, "草稿标题泄露", "草稿摘要泄露", "草稿正文泄露");

        MvcResult result = mockMvc.perform(get("/api/distribution/posts/share-post")
                        .param("utm_source", "weibo")
                        .header("Host", "evil.test")
                        .header("X-Forwarded-Host", "evil.test")
                        .header("X-Forwarded-Proto", "http"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(TEXT_HTML_UTF8))
                .andReturn();
        String html = result.getResponse().getContentAsString(StandardCharsets.UTF_8);

        assertThat(html).contains(
                "<div id=\"app\"></div>",
                "<link rel=\"stylesheet\" crossorigin href=\"/assets/index-XyZ789.css\" />",
                "<link rel=\"icon\" href=\"/favicon.svg\" />",
                "<script type=\"module\" crossorigin src=\"/assets/index-AbC123.js\"></script>");
        assertThat(html).contains(
                "<link rel=\"canonical\" href=\"https://example.test/posts/share-post\">",
                "<meta property=\"og:url\" content=\"https://example.test/posts/share-post\">",
                "中文 &quot;引号&quot; &amp; &lt;标签&gt;",
                "摘要 &quot;引号&quot; &amp; &lt;标签&gt; &#39;单引号&#39;");
        assertThat(countOccurrences(html, "<title")).isEqualTo(1);
        assertThat(countOccurrences(html, "name=\"description\"")).isEqualTo(1);
        assertThat(countOccurrences(html, "rel=\"canonical\"")).isEqualTo(1);
        assertThat(countOccurrences(html, "property=\"og:title\"")).isEqualTo(1);
        assertThat(countOccurrences(html, "property=\"og:description\"")).isEqualTo(1);
        assertThat(countOccurrences(html, "property=\"og:url\"")).isEqualTo(1);
        assertThat(html).contains("<meta name=\"description\" content=\"摘要 &quot;引号&quot; &amp; &lt;标签&gt; &#39;单引号&#39;\">");
        assertThat(html).contains("<meta property=\"og:title\" content=\"中文 &quot;引号&quot; &amp; &lt;标签&gt;\">");
        assertThat(html).doesNotContain("旧标题", "旧描述", "旧 OG", "https://old.example/old",
                "evil.test", "utm_source", "weibo", "草稿标题泄露", "草稿摘要泄露", "<标签>");
    }

    @Test
    void shareHtmlReturns404ForMissingUnpublishedAndDeletedPosts() throws Exception {
        createUnpublishedPost("draft-share", "隐藏标题", "隐藏摘要");
        Post deleted = createPublishedPost("deleted-share", "删除标题", "删除摘要",
                LocalDateTime.of(2026, 12, 19, 14, 0), "删除正文");
        postMapper.deleteById(deleted.getId());

        for (String slug : List.of("no-such-post", "draft-share", "deleted-share")) {
            MvcResult result = mockMvc.perform(get("/api/distribution/posts/" + slug))
                    .andExpect(status().isNotFound())
                    .andReturn();
            String body = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
            assertThat(body).doesNotContain("隐藏标题", "隐藏摘要", "删除标题", "删除摘要", "draft-share");
        }
    }

    @Test
    void blankBaseUrlReturns503WithoutReadingHostAndTrailingSlashIsTrimmed() throws Exception {
        DistributionController blankController = new DistributionController(
                new DistributionProperties("   ", "classpath:distribution-template.html"),
                distributionService, siteProperties);
        MockMvc standalone = MockMvcBuilders.standaloneSetup(blankController).build();
        for (String path : List.of("/api/distribution/rss.xml", "/api/distribution/sitemap.xml",
                "/api/distribution/robots.txt", "/api/distribution/posts/any-slug")) {
            MvcResult result = standalone.perform(get(path)
                            .header("Host", "evil.test")
                            .header("X-Forwarded-Host", "evil.test")
                            .header("X-Forwarded-Proto", "http"))
                    .andExpect(status().isServiceUnavailable())
                    .andExpect(content().contentType(TEXT_PLAIN_UTF8))
                    .andReturn();
            String body = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
            assertThat(body).doesNotContain("evil.test", "example.test", "classpath:", "distribution-template");
        }

        DistributionController trailingSlashController = new DistributionController(
                new DistributionProperties("https://example.test///", "classpath:distribution-template.html"),
                distributionService, siteProperties);
        MockMvc trailingSlashMvc = MockMvcBuilders.standaloneSetup(trailingSlashController).build();
        String robots = trailingSlashMvc.perform(get("/api/distribution/robots.txt"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(robots).contains("Sitemap: https://example.test/sitemap.xml");
        assertThat(robots).doesNotContain("example.test//");
    }

    @Test
    void missingTemplateReturnsServerErrorWithoutLeakingInternalPath() throws Exception {
        createPublishedPost("template-check", "模板检查", "模板摘要",
                LocalDateTime.of(2026, 12, 19, 14, 0), "模板正文");
        DistributionController controller = new DistributionController(
                new DistributionProperties("https://example.test", "classpath:no-such-template-xyz.html"),
                distributionService, siteProperties);
        MockMvc standalone = MockMvcBuilders.standaloneSetup(controller).build();

        MvcResult result = standalone.perform(get("/api/distribution/posts/template-check"))
                .andExpect(status().isInternalServerError())
                .andExpect(content().contentType(TEXT_PLAIN_UTF8))
                .andReturn();
        String body = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(body).doesNotContain("no-such-template-xyz", "classpath:", "distribution-template");
    }

    @Test
    void ordinaryPublicEndpointsRemainUnchanged() throws Exception {
        Tag tag = TestData.tag(tagMapper, "回归标签");
        Post post = TestData.post(postMapper, postTagMapper, "regression", true, false, "# 回归正文", tag);
        long readerId = insertReader();
        String token = readerToken(readerId);

        mockMvc.perform(get("/api/posts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.list[0].slug").value("regression"));
        mockMvc.perform(get("/api/posts/regression"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.contentHtml").value("<p>regression</p>"));
        mockMvc.perform(get("/api/archive"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data[0].months[0].posts[0].slug").value("regression"));
        mockMvc.perform(get("/api/tags"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data[0].name").value("回归标签"))
                .andExpect(jsonPath("$.data[0].count").value(1));
        mockMvc.perform(get("/api/posts/" + post.getId() + "/comments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0));
        mockMvc.perform(get("/api/posts/" + post.getId() + "/like")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.liked").value(false));
        mockMvc.perform(post("/api/posts/" + post.getId() + "/like")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.liked").value(true));
        mockMvc.perform(post("/api/posts/" + post.getId() + "/comments")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"回归评论\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0));
        mockMvc.perform(get("/api/posts/" + post.getId() + "/comments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].content").value("回归评论"));
    }

    private Post createPublishedPost(String slug, String title, String excerpt,
                                     LocalDateTime publishedAt, String contentMd) {
        Post post = new Post();
        post.setSlug(slug);
        post.setTitle(title);
        post.setExcerpt(excerpt);
        post.setContentMd(contentMd);
        post.setContentHtml("<p>" + contentMd + "</p>");
        post.setFeatured(false);
        post.setPublishedAt(publishedAt);
        postMapper.insert(post);
        return post;
    }

    private Post createUnpublishedPost(String slug, String title, String excerpt) {
        Post post = new Post();
        post.setSlug(slug);
        post.setTitle(title);
        post.setExcerpt(excerpt);
        post.setContentMd("草稿正文");
        post.setContentHtml("<p>草稿正文</p>");
        post.setFeatured(false);
        postMapper.insert(post);
        return post;
    }

    private void saveDraft(Post post, String title, String excerpt, String contentMd) {
        PostDraft draft = new PostDraft();
        draft.setPostId(post.getId());
        draft.setTitle(title);
        draft.setExcerpt(excerpt);
        draft.setContentMd(contentMd);
        draft.setSlug(post.getSlug());
        draft.setTags("");
        draft.setFeatured(false);
        draft.setUpdatedAt(LocalDateTime.now());
        postDraftMapper.insert(draft);
    }

    private static Document parseXml(String xml) throws Exception {
        DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
        factory.setNamespaceAware(true);
        factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
        return factory.newDocumentBuilder().parse(new InputSource(new StringReader(xml)));
    }

    private static String directChildText(Element parent, String tag) {
        NodeList children = parent.getChildNodes();
        for (int i = 0; i < children.getLength(); i++) {
            if (children.item(i) instanceof Element element && tag.equals(element.getTagName())) {
                return element.getTextContent();
            }
        }
        return null;
    }

    private static List<String> locs(Document document) {
        NodeList urls = document.getElementsByTagNameNS(SITEMAP_NAMESPACE, "url");
        List<String> locs = new ArrayList<>();
        for (int i = 0; i < urls.getLength(); i++) {
            Element url = (Element) urls.item(i);
            locs.add(directChildText(url, "loc"));
        }
        return locs;
    }

    private static int countOccurrences(String text, String needle) {
        int count = 0;
        int from = 0;
        while ((from = text.indexOf(needle, from)) >= 0) {
            count++;
            from += needle.length();
        }
        return count;
    }
}
