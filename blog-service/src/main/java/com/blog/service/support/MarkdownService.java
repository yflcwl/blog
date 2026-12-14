package com.blog.service.support;

import com.vladsch.flexmark.ext.tables.TablesExtension;
import com.vladsch.flexmark.html.HtmlRenderer;
import com.vladsch.flexmark.parser.Parser;
import com.vladsch.flexmark.util.data.MutableDataSet;
import com.vladsch.flexmark.util.ast.Node;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Markdown 转 HTML，发布文章时在后端执行一次。 */
@Service
public class MarkdownService {

    /** 匹配渲染结果中的标题开始标签。渲染结果由本类生成，其中的 HTML 都已转义，所以不会误匹配。 */
    private static final Pattern HEADING_OPEN_TAG = Pattern.compile("<h([1-6])>");

    private final Parser parser;
    private final HtmlRenderer renderer;

    public MarkdownService() {
        MutableDataSet options = new MutableDataSet()
                .set(Parser.EXTENSIONS, List.of(TablesExtension.create()))
                // 文章中的原始 HTML 按文字显示，不执行
                .set(Parser.HTML_BLOCK_PARSER, false)
                .set(HtmlRenderer.ESCAPE_HTML, true)
                .set(HtmlRenderer.ESCAPE_HTML_BLOCKS, true)
                .set(HtmlRenderer.ESCAPE_HTML_COMMENT_BLOCKS, true);
        parser = Parser.builder(options).build();
        renderer = HtmlRenderer.builder(options).build();
    }

    /**
     * 转换成 HTML。标题按出现顺序带上方位编号（h-1、h-2……），文章页的目录用这些编号跳转。
     * 中文标题无法生成有意义的英文锚点，所以使用顺序编号。
     */
    public String toHtml(String markdown) {
        if (markdown == null || markdown.isBlank()) {
            return "";
        }
        Node document = parser.parse(markdown);
        String html = renderer.render(document);
        return addHeadingIds(html);
    }

    private static String addHeadingIds(String html) {
        Matcher matcher = HEADING_OPEN_TAG.matcher(html);
        StringBuilder result = new StringBuilder();
        int headingCount = 0;
        while (matcher.find()) {
            headingCount++;
            matcher.appendReplacement(result, Matcher.quoteReplacement("<h" + matcher.group(1) + " id=\"h-" + headingCount + "\">"));
        }
        matcher.appendTail(result);
        return result.toString();
    }
}
