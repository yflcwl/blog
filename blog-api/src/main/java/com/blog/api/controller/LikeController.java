package com.blog.api.controller;

import com.blog.common.ApiResponse;
import com.blog.service.LikeService;
import com.blog.service.model.LikeResult;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 公开的点赞接口。 */
@RestController
@RequestMapping("/api/posts")
public class LikeController {

    private final LikeService likeService;

    public LikeController(LikeService likeService) {
        this.likeService = likeService;
    }

    /** 点赞或取消点赞，取决于这个浏览器标识之前有没有点过赞。 */
    @PostMapping("/{id}/like")
    public ApiResponse<LikeResult> like(@PathVariable String id, @Valid @RequestBody LikeRequest request) {
        return ApiResponse.ok(likeService.toggle(id, request.clientId()));
    }

    /** clientId 是浏览器生成并保存在本地的随机标识。 */
    public record LikeRequest(
            @NotBlank(message = "缺少浏览器标识")
            @Size(max = 64, message = "浏览器标识过长") String clientId) {
    }
}
