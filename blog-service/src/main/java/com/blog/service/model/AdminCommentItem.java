package com.blog.service.model;

import java.time.LocalDateTime;

/**
 * 后台评论列表项。postReadable 为 true 时 postSlug 才返回文章地址；
 * postTitle 已发布文章用发布标题，未发布用草稿标题，文章失效时用可读占位。
 */
public record AdminCommentItem(
        String id,
        String postId,
        String postTitle,
        String postSlug,
        String nickname,
        String content,
        LocalDateTime createdAt,
        boolean visible,
        boolean postReadable) {
}
