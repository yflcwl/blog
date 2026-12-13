package com.blog.service.model;

/** 文章在后台列表中的状态。 */
public enum PostState {
    /** 从未发布过。 */
    UNPUBLISHED,
    /** 已发布，工作副本与已发布内容一致。 */
    PUBLISHED,
    /** 已发布，但工作副本在发布之后又被修改。 */
    PUBLISHED_WITH_CHANGES
}
