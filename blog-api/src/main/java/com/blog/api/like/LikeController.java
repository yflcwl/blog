package com.blog.api.like;

import com.blog.common.ApiResponse;
import com.blog.service.interaction.LikeService;
import com.blog.service.model.LikeResult;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 点赞接口。需要读者登录，由 Spring Security 统一验签并注入当前令牌。 */
@RestController
@RequestMapping("/api/posts")
public class LikeController {

    private final LikeService likeService;

    public LikeController(LikeService likeService) {
        this.likeService = likeService;
    }

    /** 读取当前读者对这篇文章的点赞状态，个人响应禁止共享缓存。 */
    @GetMapping("/{id}/like")
    public ApiResponse<LikeResult> status(@PathVariable String id, @AuthenticationPrincipal Jwt jwt,
                                          HttpServletResponse response) {
        disableSharedCaching(response);
        return ApiResponse.ok(likeService.status(id, Long.valueOf(jwt.getSubject())));
    }

    /** 点赞或取消点赞，取决于这个读者之前有没有点过赞。 */
    @PostMapping("/{id}/like")
    public ApiResponse<LikeResult> like(@PathVariable String id, @AuthenticationPrincipal Jwt jwt,
                                        HttpServletResponse response) {
        disableSharedCaching(response);
        return ApiResponse.ok(likeService.toggle(id, Long.valueOf(jwt.getSubject())));
    }

    private static void disableSharedCaching(HttpServletResponse response) {
        response.setHeader("Cache-Control", "private, no-store");
        response.setHeader("Vary", "Authorization");
    }
}
