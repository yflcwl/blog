package com.blog.service.model;

/** 点赞一次请求之后的状态。 */
public record LikeResult(boolean liked, int likes) {
}
