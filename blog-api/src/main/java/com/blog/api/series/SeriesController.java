package com.blog.api.series;

import com.blog.common.ApiResponse;
import com.blog.service.model.SeriesDetail;
import com.blog.service.model.SeriesSummaryItem;
import com.blog.service.post.SeriesService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** 公开的专栏接口，无需登录。 */
@RestController
@RequestMapping("/api/series")
public class SeriesController {

    private final SeriesService seriesService;

    public SeriesController(SeriesService seriesService) {
        this.seriesService = seriesService;
    }

    @GetMapping
    public ApiResponse<List<SeriesSummaryItem>> list() {
        return ApiResponse.ok(seriesService.listVisible());
    }

    @GetMapping("/{slug}")
    public ApiResponse<SeriesDetail> detail(@PathVariable String slug) {
        return ApiResponse.ok(seriesService.getVisible(slug));
    }
}
