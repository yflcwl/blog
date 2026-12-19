package com.blog.service.model;

import java.util.List;

/**
 * 新建或更新专栏的请求。
 * postIds 为有序文章编号字符串数组；更新时传 null 表示保留现有章节。
 */
public record SeriesRequest(
        String name,
        String slug,
        String intro,
        Boolean visible,
        Integer sortOrder,
        List<String> postIds) {
}
