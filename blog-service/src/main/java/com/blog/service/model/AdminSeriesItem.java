package com.blog.service.model;

/** 后台专栏列表项。chapterCount 为总关联章数，readableCount 为可读章数。 */
public record AdminSeriesItem(
        String id,
        String name,
        String slug,
        String intro,
        boolean visible,
        int sortOrder,
        long chapterCount,
        long readableCount) {
}
