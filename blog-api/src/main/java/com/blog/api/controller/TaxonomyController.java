package com.blog.api.controller;

import com.blog.common.ApiResponse;
import com.blog.service.TaxonomyService;
import com.blog.service.model.CategoryItem;
import com.blog.service.model.TagItem;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** 公开的分类与标签接口。 */
@RestController
public class TaxonomyController {

    private final TaxonomyService taxonomyService;

    public TaxonomyController(TaxonomyService taxonomyService) {
        this.taxonomyService = taxonomyService;
    }

    @GetMapping("/api/categories")
    public ApiResponse<List<CategoryItem>> categories() {
        return ApiResponse.ok(taxonomyService.listCategories());
    }

    @GetMapping("/api/tags")
    public ApiResponse<List<TagItem>> tags() {
        return ApiResponse.ok(taxonomyService.listTags());
    }
}
