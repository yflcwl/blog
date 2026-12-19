package com.blog.service.model;

/** 看板中的一天：collected 为 false 表示这一天早于统计起始日，未采集数据。 */
public record DashboardDay(String date, long count, boolean collected) {
}
