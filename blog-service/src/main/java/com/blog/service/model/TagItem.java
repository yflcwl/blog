package com.blog.service.model;

/** 标签及其已发布文章数。 */
public record TagItem(String id, String name, long count) {
}
