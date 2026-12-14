package com.blog.api.comment;

import com.blog.common.ApiResponse;
import com.blog.service.interaction.CommentService;
import com.blog.service.model.CommentItem;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** 文章评论。查询公开，发表需要读者登录。 */
@RestController
@RequestMapping("/api/posts")
public class CommentController {

    private final CommentService commentService;

    public CommentController(CommentService commentService) {
        this.commentService = commentService;
    }

    /** 一篇文章的全部评论。 */
    @GetMapping("/{id}/comments")
    public ApiResponse<List<CommentItem>> list(@PathVariable String id) {
        return ApiResponse.ok(commentService.list(id));
    }

    /** 发表评论。需要读者登录，由 Spring Security 统一验签并注入当前令牌。 */
    @PostMapping("/{id}/comments")
    public ApiResponse<CommentItem> add(@PathVariable String id,
                                        @AuthenticationPrincipal Jwt jwt,
                                        @Valid @RequestBody CommentRequest request) {
        return ApiResponse.ok(commentService.add(id, Long.valueOf(jwt.getSubject()), request.content()));
    }

    public record CommentRequest(
            @NotBlank(message = "评论内容不能为空")
            @Size(max = 2000, message = "评论内容过长") String content) {
    }
}
