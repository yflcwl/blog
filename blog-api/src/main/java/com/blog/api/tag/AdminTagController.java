package com.blog.api.tag;

import com.blog.common.ApiResponse;
import com.blog.service.model.IdResponse;
import com.blog.service.model.TagItem;
import com.blog.service.post.TagAdminService;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** 后台的标签管理接口。需要后台管理员权限。 */
@RestController
@RequestMapping("/api/admin/tags")
public class AdminTagController {

    private final TagAdminService tagAdminService;

    public AdminTagController(TagAdminService tagAdminService) {
        this.tagAdminService = tagAdminService;
    }

    @GetMapping
    public ApiResponse<List<TagItem>> list() {
        return ApiResponse.ok(tagAdminService.list());
    }

    @PostMapping
    public ApiResponse<IdResponse> create(@RequestBody TagRequest request) {
        return ApiResponse.ok(new IdResponse(tagAdminService.create(request.name())));
    }

    @PutMapping("/{id}")
    public ApiResponse<Void> rename(@PathVariable String id, @RequestBody TagRequest request) {
        tagAdminService.rename(id, request.name());
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable String id) {
        tagAdminService.delete(id);
        return ApiResponse.ok(null);
    }

    public record TagRequest(String name) {
    }
}
