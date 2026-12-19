package com.blog.api.comment;

import com.blog.api.support.PageParams;
import com.blog.common.ApiResponse;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.service.interaction.AdminCommentService;
import com.blog.service.model.AdminCommentItem;
import com.blog.service.model.PageResult;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 后台评论管理接口，需要后台管理员令牌。 */
@RestController
@RequestMapping("/api/admin/comments")
public class AdminCommentController {

    private final AdminCommentService adminCommentService;

    public AdminCommentController(AdminCommentService adminCommentService) {
        this.adminCommentService = adminCommentService;
    }

    @GetMapping
    public ApiResponse<PageResult<AdminCommentItem>> list(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String postId,
            @RequestParam(required = false) Boolean visible) {
        PageParams.validate(page, size);
        return ApiResponse.ok(adminCommentService.list(page, size, parsePostId(postId), visible));
    }

    @PutMapping("/{id}/visibility")
    public ApiResponse<Void> updateVisibility(@PathVariable String id,
                                              @Valid @RequestBody CommentVisibilityRequest request) {
        adminCommentService.updateVisibility(id, request == null ? null : request.visible());
        return ApiResponse.ok(null);
    }

    private static Long parsePostId(String postId) {
        if (postId == null || postId.isBlank()) {
            return null;
        }
        try {
            return Long.valueOf(postId.strip());
        } catch (NumberFormatException e) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "参数不合法");
        }
    }

    public record CommentVisibilityRequest(
            @NotNull(message = "可见状态不能为空") Boolean visible) {
    }
}
