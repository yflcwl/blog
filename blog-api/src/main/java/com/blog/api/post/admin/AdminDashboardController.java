package com.blog.api.post.admin;

import com.blog.common.ApiResponse;
import com.blog.service.model.DashboardResponse;
import com.blog.service.post.ReadingStatsService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 后台阅读看板接口，需要后台管理员令牌。 */
@RestController
@RequestMapping("/api/admin/dashboard")
public class AdminDashboardController {

    private final ReadingStatsService readingStatsService;

    public AdminDashboardController(ReadingStatsService readingStatsService) {
        this.readingStatsService = readingStatsService;
    }

    @GetMapping
    public ApiResponse<DashboardResponse> dashboard(HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        return ApiResponse.ok(readingStatsService.dashboard());
    }
}
