package com.blog.service.model;

import java.time.LocalDateTime;
import java.util.List;

/** 文章详情。 */
public record PostDetail(
        String id,
        String slug,
        String title,
        String excerpt,
        String categoryId,
        String categoryName,
        int readMinutes,
        int likes,
        boolean featured,
        LocalDateTime publishedAt,
        List<String> tags,
        String contentHtml,
        PostBrief prev,
        PostBrief next) {

    public static PostDetail of(PostSummary summary, String contentHtml, PostBrief prev, PostBrief next) {
        return new PostDetail(summary.id(), summary.slug(), summary.title(), summary.excerpt(),
                summary.categoryId(), summary.categoryName(), summary.readMinutes(), summary.likes(),
                summary.featured(), summary.publishedAt(), summary.tags(), contentHtml, prev, next);
    }
}
