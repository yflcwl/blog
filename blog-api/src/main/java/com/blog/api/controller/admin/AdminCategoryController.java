package com.blog.api.controller.admin;

import com.blog.common.ApiResponse;
import com.blog.service.CategoryAdminService;
import com.blog.service.model.CategoryItem;
import com.blog.service.model.CategoryRequest;
import com.blog.service.model.IdResponse;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** 后台的分类管理接口。需要登录。 */
@RestController
@RequestMapping("/api/admin/categories")
public class AdminCategoryController {

    private final CategoryAdminService categoryAdminService;

    public AdminCategoryController(CategoryAdminService categoryAdminService) {
        this.categoryAdminService = categoryAdminService;
    }

    @GetMapping
    public ApiResponse<List<CategoryItem>> list() {
        return ApiResponse.ok(categoryAdminService.list());
    }

    @PostMapping
    public ApiResponse<IdResponse> create(@Valid @RequestBody CategoryRequest request) {
        return ApiResponse.ok(new IdResponse(categoryAdminService.create(request)));
    }

    @PutMapping("/{id}")
    public ApiResponse<Void> update(@PathVariable String id, @Valid @RequestBody CategoryRequest request) {
        categoryAdminService.update(id, request);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable String id) {
        categoryAdminService.delete(id);
        return ApiResponse.ok(null);
    }
}
