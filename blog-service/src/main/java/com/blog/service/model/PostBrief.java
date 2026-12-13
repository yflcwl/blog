package com.blog.service.model;

import java.time.LocalDateTime;

/** 上一篇、下一篇和归档中使用的文章简要信息。归档页在每篇文章前显示发布日期。 */
public record PostBrief(String id, String slug, String title, LocalDateTime publishedAt) {
}
