package com.blog.api.post;

import com.blog.api.support.PageParams;
import com.blog.common.ApiResponse;
import com.blog.service.post.PostQueryService;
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

    private final PostQueryService postQueryService;

    public PostController(PostQueryService postQueryService) {
        this.postQueryService = postQueryService;
    }

    /** 文章分页，可按标签名称（tag）筛选。 */
    @GetMapping
    public ApiResponse<PageResult<PostSummary>> list(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String tag) {
        PageParams.validate(page, size);
        return ApiResponse.ok(postQueryService.listPublished(page, size, tag));
    }

    @GetMapping("/{slug}")
    public ApiResponse<PostDetail> detail(@PathVariable String slug) {
        return ApiResponse.ok(postQueryService.getPublished(slug));
    }
}
