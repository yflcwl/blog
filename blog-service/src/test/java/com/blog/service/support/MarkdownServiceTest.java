package com.blog.service.support;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class MarkdownServiceTest {

    private final MarkdownService service = new MarkdownService();

    @Test
    void headingsGetSequentialAnchorIdsForTheTableOfContents() {
        String html = service.toHtml("# 一\n\n## 二\n\n正文\n\n### 三");

        assertThat(html).contains("<h1 id=\"h-1\">一</h1>")
                .contains("<h2 id=\"h-2\">二</h2>")
                .contains("<h3 id=\"h-3\">三</h3>");
    }

    @Test
    void tablesRenderAsTableElements() {
        String html = service.toHtml("| 名称 | 值 |\n|---|---|\n| 甲 | 1 |\n");

        assertThat(html).contains("<table>").contains("<th>名称</th>").contains("<td>甲</td>");
    }

    @Test
    void rawHtmlIsShownAsTextNotExecuted() {
        String html = service.toHtml("段落 <script>alert(1)</script>\n\n<div onclick=\"x\">块</div>");

        assertThat(html).doesNotContain("<script>").doesNotContain("<div")
                .contains("&lt;script&gt;").contains("&lt;div");
    }

    @Test
    void fencedCodeKeepsItsLanguageMarker() {
        String html = service.toHtml("```java\nint x = 1;\n```");

        assertThat(html).contains("<pre><code class=\"language-java\">");
    }

    @Test
    void emptyMarkdownRendersEmptyHtml() {
        assertThat(service.toHtml("")).isEmpty();
    }
}
