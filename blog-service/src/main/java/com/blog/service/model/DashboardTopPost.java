package com.blog.service.model;

/** 看板近七日阅读次数前五的公开文章。 */
public record DashboardTopPost(String id, String slug, String title, long count) {
}
