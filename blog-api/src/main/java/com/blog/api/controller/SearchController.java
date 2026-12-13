package com.blog.api.controller;

import com.blog.common.ApiResponse;
import com.blog.service.SearchService;
import com.blog.service.model.PostSummary;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** 公开的搜索接口。 */
@RestController
@RequestMapping("/api/search")
public class SearchController {

    private final SearchService searchService;

    public SearchController(SearchService searchService) {
        this.searchService = searchService;
    }

    @GetMapping
    public ApiResponse<List<PostSummary>> search(@RequestParam(required = false) String q) {
        return ApiResponse.ok(searchService.search(q));
    }
}
