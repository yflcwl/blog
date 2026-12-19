package com.blog.service.model;

/** 公开专栏目录中的一章，标题和地址名只读已发布版本。 */
public record SeriesChapter(
        String id,
        String slug,
        String title) {
}
