package com.blog.api.series;

import com.blog.api.support.PageParams;
import com.blog.common.ApiResponse;
import com.blog.service.model.AdminSeriesDetail;
import com.blog.service.model.AdminSeriesItem;
import com.blog.service.model.IdResponse;
import com.blog.service.model.PageResult;
import com.blog.service.model.SeriesRequest;
import com.blog.service.post.SeriesAdminService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 后台专栏管理接口，需要后台管理员令牌。 */
@RestController
@RequestMapping("/api/admin/series")
public class AdminSeriesController {

    private final SeriesAdminService seriesAdminService;

    public AdminSeriesController(SeriesAdminService seriesAdminService) {
        this.seriesAdminService = seriesAdminService;
    }

    @GetMapping
    public ApiResponse<PageResult<AdminSeriesItem>> list(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size) {
        PageParams.validate(page, size);
        return ApiResponse.ok(seriesAdminService.list(page, size));
    }

    @GetMapping("/{id}")
    public ApiResponse<AdminSeriesDetail> detail(@PathVariable String id) {
        return ApiResponse.ok(seriesAdminService.getDetail(id));
    }

    @PostMapping
    public ApiResponse<IdResponse> create(@RequestBody SeriesRequest request) {
        return ApiResponse.ok(new IdResponse(seriesAdminService.create(request)));
    }

    @PutMapping("/{id}")
    public ApiResponse<Void> update(@PathVariable String id, @RequestBody SeriesRequest request) {
        seriesAdminService.update(id, request);
        return ApiResponse.ok(null);
    }
}
