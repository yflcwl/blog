package com.blog.service.model;

import java.time.LocalDateTime;
import java.util.List;

/** 文章列表中的一项。编号使用字符串，因为雪花编号超出了 JavaScript 能精确表示的整数范围。 */
public record PostSummary(
        String id,
        String slug,
        String title,
        String excerpt,
        String categoryId,
        String categoryName,
        int readMinutes,
        int likes,
        boolean featured,
        LocalDateTime publishedAt,
        List<String> tags) {
}
