package com.blog.service.model;

/** 上一篇、下一篇和归档中使用的文章简要信息。 */
public record PostBrief(String id, String slug, String title) {
}
