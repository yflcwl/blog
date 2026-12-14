package com.blog.service.model;

import java.time.LocalDateTime;

/** 一条评论，含评论者用户名。 */
public record CommentItem(
        String id,
        String username,
        String content,
        LocalDateTime createdAt) {
}
