package com.blog.service.model;

import java.util.List;

/** 后台阅读看板数据：统计起始日、今日与近七日合计、连续七天序列和同期前五篇。 */
public record DashboardResponse(
        String startDate,
        long todayCount,
        long sevenDayCount,
        List<DashboardDay> days,
        List<DashboardTopPost> topPosts) {
}
