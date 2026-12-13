package com.blog.api.controller;

import com.blog.api.config.SiteProperties;
import com.blog.common.ApiResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 公开的站点信息接口。 */
@RestController
@RequestMapping("/api/site")
public class SiteController {

    private final SiteProperties siteProperties;

    public SiteController(SiteProperties siteProperties) {
        this.siteProperties = siteProperties;
    }

    @GetMapping
    public ApiResponse<SiteProperties> site() {
        return ApiResponse.ok(siteProperties);
    }
}
