package com.blog.service.model;

/**
 * 后台专栏编辑回填的章节。
 * state 为 UNPUBLISHED、PUBLISHED、PUBLISHED_WITH_CHANGES，失效关联为 MISSING 或 DELETED。
 */
public record AdminSeriesChapter(
        String id,
        String title,
        String slug,
        String state,
        boolean readable) {
}
