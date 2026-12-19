package com.blog.service.model;

import java.util.List;

/** 后台编辑专栏时的回填数据，postIds 与 chapters 都按 position 顺序。 */
public record AdminSeriesDetail(
        String id,
        String name,
        String slug,
        String intro,
        boolean visible,
        int sortOrder,
        List<String> postIds,
        List<AdminSeriesChapter> chapters) {
}
