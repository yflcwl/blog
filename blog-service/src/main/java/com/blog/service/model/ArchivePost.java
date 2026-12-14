package com.blog.service.model;

import java.time.LocalDateTime;

/** 归档中的一篇文章。 */
public record ArchivePost(String id, String slug, String title, LocalDateTime publishedAt) {
}
