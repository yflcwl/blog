package com.blog.service.model;

import java.time.LocalDateTime;

/** 读取到的工作副本。 */
public record DraftResponse(
        String postId,
        String title,
        String slug,
        String excerpt,
        String contentMd,
        String categoryId,
        String tags,
        boolean featured,
        LocalDateTime updatedAt) {
}
