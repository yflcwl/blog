package com.blog.api.controller;

import com.blog.common.ApiResponse;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.service.PostQueryService;
import com.blog.service.model.PageResult;
import com.blog.service.model.PostDetail;
import com.blog.service.model.PostSummary;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 公开的文章接口。 */
@RestController
@RequestMapping("/api/posts")
public class PostController {

    static final int DEFAULT_PAGE_SIZE = 10;
    static final int MAX_PAGE_SIZE = 100;

    private final PostQueryService postQueryService;

    public PostController(PostQueryService postQueryService) {
        this.postQueryService = postQueryService;
    }

    /** 文章分页，可按分类地址名（category）和标签名称（tag）筛选。 */
    @GetMapping
    public ApiResponse<PageResult<PostSummary>> list(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String tag) {
        if (page < 1 || size < 1 || size > MAX_PAGE_SIZE) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "页码需要从 1 开始，每页条数需要在 1 到 100 之间");
        }
        return ApiResponse.ok(postQueryService.listPublished(page, size, category, tag));
    }

    @GetMapping("/{slug}")
    public ApiResponse<PostDetail> detail(@PathVariable String slug) {
        return ApiResponse.ok(postQueryService.getPublished(slug));
    }
}
