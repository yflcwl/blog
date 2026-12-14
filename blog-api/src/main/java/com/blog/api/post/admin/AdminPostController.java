package com.blog.api.post.admin;

import com.blog.api.support.PageParams;
import com.blog.common.ApiResponse;
import com.blog.service.post.PostAdminService;
import com.blog.service.post.PublishService;
import com.blog.service.model.AdminPostItem;
import com.blog.service.model.DraftRequest;
import com.blog.service.model.DraftResponse;
import com.blog.service.model.IdResponse;
import com.blog.service.model.PageResult;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 后台的文章接口。需要登录。 */
@RestController
@RequestMapping("/api/admin/posts")
public class AdminPostController {

    private final PostAdminService postAdminService;
    private final PublishService publishService;

    public AdminPostController(PostAdminService postAdminService, PublishService publishService) {
        this.postAdminService = postAdminService;
        this.publishService = publishService;
    }

    /** 新建文章，返回文章编号。可以带上初始标题。 */
    @PostMapping
    public ApiResponse<IdResponse> create(@RequestBody(required = false) CreatePostRequest request) {
        String title = request == null ? null : request.title();
        return ApiResponse.ok(new IdResponse(postAdminService.create(title)));
    }

    @GetMapping
    public ApiResponse<PageResult<AdminPostItem>> list(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size) {
        PageParams.validate(page, size);
        return ApiResponse.ok(postAdminService.list(page, size));
    }

    @GetMapping("/{id}/draft")
    public ApiResponse<DraftResponse> getDraft(@PathVariable String id) {
        return ApiResponse.ok(postAdminService.getDraft(id));
    }

    /** 保存工作副本。手动保存和自动保存都使用这个接口。 */
    @PutMapping("/{id}/draft")
    public ApiResponse<DraftResponse> saveDraft(@PathVariable String id, @Valid @RequestBody DraftRequest request) {
        return ApiResponse.ok(postAdminService.saveDraft(id, request));
    }

    @PostMapping("/{id}/publish")
    public ApiResponse<Void> publish(@PathVariable String id) {
        publishService.publish(id);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable String id) {
        postAdminService.delete(id);
        return ApiResponse.ok(null);
    }

    public record CreatePostRequest(String title) {
    }
}
