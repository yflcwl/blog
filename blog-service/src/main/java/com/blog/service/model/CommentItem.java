package com.blog.service.model;

import java.time.LocalDateTime;

/** 一条评论，含评论者昵称。 */
public record CommentItem(
        String id,
        String nickname,
        String content,
        LocalDateTime createdAt) {
}
