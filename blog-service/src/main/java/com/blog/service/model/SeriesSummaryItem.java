package com.blog.service.model;

/** 公开专栏列表项，chapterCount 只统计可读章节。 */
public record SeriesSummaryItem(
        String id,
        String name,
        String slug,
        String intro,
        long chapterCount) {
}
