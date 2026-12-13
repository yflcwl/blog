package com.blog.service.model;

import java.util.List;

/** 归档中的一个年份及其月份。 */
public record ArchiveYear(int year, List<ArchiveMonth> months) {
}
