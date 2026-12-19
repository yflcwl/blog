package com.blog.api.post;

import com.blog.common.ApiResponse;
import com.blog.service.model.ViewReportResult;
import com.blog.service.post.ReadingStatsService;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

/** 公开的阅读上报接口，不需要登录。 */
@RestController
@RequestMapping("/api/posts")
public class PostViewController {

    private final ReadingStatsService readingStatsService;

    public PostViewController(ReadingStatsService readingStatsService) {
        this.readingStatsService = readingStatsService;
    }

    @PostMapping("/{id}/views")
    public ApiResponse<ViewReportResult> report(@PathVariable String id, @RequestBody ViewReportRequest request) {
        boolean counted = readingStatsService.record(id, request == null ? null : request.visitorId(), Instant.now());
        return ApiResponse.ok(new ViewReportResult(counted));
    }

    public record ViewReportRequest(String visitorId) {
    }
}
