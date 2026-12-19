package com.blog.api.favorite;

import com.blog.api.support.PageParams;
import com.blog.common.ApiResponse;
import com.blog.service.interaction.FavoriteService;
import com.blog.service.model.FavoriteState;
import com.blog.service.model.PageResult;
import com.blog.service.model.PostSummary;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 读者个人收藏接口。只接受读者令牌，当前用户编号始终取自令牌。 */
@RestController
@RequestMapping("/api/me/favorites")
public class FavoriteController {

    private final FavoriteService favoriteService;

    public FavoriteController(FavoriteService favoriteService) {
        this.favoriteService = favoriteService;
    }

    /** 读取当前读者对这篇文章的收藏状态，个人响应禁止共享缓存。 */
    @GetMapping("/{postId}")
    public ApiResponse<FavoriteState> status(@PathVariable String postId,
                                             @AuthenticationPrincipal Jwt jwt,
                                             HttpServletResponse response) {
        disableSharedCaching(response);
        return ApiResponse.ok(favoriteService.status(postId, currentUserId(jwt)));
    }

    /** 确保当前读者已收藏这篇文章。 */
    @PutMapping("/{postId}")
    public ApiResponse<FavoriteState> add(@PathVariable String postId,
                                          @AuthenticationPrincipal Jwt jwt,
                                          HttpServletResponse response) {
        disableSharedCaching(response);
        return ApiResponse.ok(favoriteService.add(postId, currentUserId(jwt)));
    }

    /** 确保当前读者取消收藏这篇文章，可清理失效文章的历史收藏。 */
    @DeleteMapping("/{postId}")
    public ApiResponse<FavoriteState> remove(@PathVariable String postId,
                                             @AuthenticationPrincipal Jwt jwt,
                                             HttpServletResponse response) {
        disableSharedCaching(response);
        return ApiResponse.ok(favoriteService.remove(postId, currentUserId(jwt)));
    }

    /** 当前读者的收藏分页列表，只返回当前公开可读的文章。 */
    @GetMapping
    public ApiResponse<PageResult<PostSummary>> list(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size,
            @AuthenticationPrincipal Jwt jwt,
            HttpServletResponse response) {
        disableSharedCaching(response);
        PageParams.validate(page, size);
        return ApiResponse.ok(favoriteService.list(page, size, currentUserId(jwt)));
    }

    private static Long currentUserId(Jwt jwt) {
        return Long.valueOf(jwt.getSubject());
    }

    private static void disableSharedCaching(HttpServletResponse response) {
        response.setHeader("Cache-Control", "private, no-store");
        response.setHeader("Vary", "Authorization");
    }
}
