package com.blog.service.model;

/** 一次阅读上报的结果：counted 表示是否新增了一次阅读次数。 */
public record ViewReportResult(boolean counted) {
}
