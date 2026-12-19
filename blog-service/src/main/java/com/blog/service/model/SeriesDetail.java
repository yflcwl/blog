package com.blog.service.model;

import java.util.List;

/** 公开专栏详情及按 position 排序的可读章节。 */
public record SeriesDetail(
        String name,
        String slug,
        String intro,
        long chapterCount,
        List<SeriesChapter> chapters) {
}
