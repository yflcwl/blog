package com.blog.data.projection;

import java.time.LocalDateTime;

public record AdminPostRow(Long id, String title, String slug, String publicationState,
                           boolean featured, LocalDateTime publishedAt, LocalDateTime updatedAt) {
}
