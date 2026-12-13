package com.blog.service.model;

import java.time.LocalDateTime;

/** 后台文章列表中的一项。未发布的文章显示工作副本中的标题。 */
public record AdminPostItem(
        String id,
        String title,
        String slug,
        PostState state,
        boolean featured,
        LocalDateTime publishedAt,
        LocalDateTime updatedAt) {
}
