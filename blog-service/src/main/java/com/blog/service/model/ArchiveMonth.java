package com.blog.service.model;

import java.time.LocalDateTime;
import java.util.List;

/** 归档中的一个月及其文章。 */
public record ArchiveMonth(int month, List<PostBrief> posts) {
}
