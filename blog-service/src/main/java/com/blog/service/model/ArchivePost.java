package com.blog.service.model;

import java.time.LocalDateTime;

/** 归档中的一篇文章。归档页在每篇文章前显示发布日期，在后面显示分类。 */
public record ArchivePost(String id, String slug, String title, LocalDateTime publishedAt, String categoryName) {
}
