package com.blog.api.auth;

import com.blog.common.ApiResponse;
import com.blog.data.entity.User;
import com.blog.service.account.AdminAuthService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Map;

/** 后台的登录与退出。 */
@RestController
@RequestMapping("/api/admin/auth")
public class AuthController {

    private final AdminAuthService adminAuthService;
    private final TokenService tokenService;

    public AuthController(AdminAuthService adminAuthService, TokenService tokenService) {
        this.adminAuthService = adminAuthService;
        this.tokenService = tokenService;
    }

    /** 登录成功返回令牌。用户名或密码错误时返回同一种错误，不区分是哪一项错了。 */
    @PostMapping("/login")
    public ApiResponse<TokenResponse> login(@Valid @RequestBody LoginRequest request) {
        User admin = adminAuthService.login(request.username(), request.password());
        String token = tokenService.issue(admin.getUsername(), Map.of(TokenService.CLAIM_TYPE, TokenService.TYPE_ADMIN));
        return ApiResponse.ok(new TokenResponse(token));
    }

    /** 退出：把当前令牌的编号记入撤销表，之后这个令牌会被拒绝。 */
    @PostMapping("/logout")
    public ApiResponse<Void> logout(@AuthenticationPrincipal Jwt jwt) {
        adminAuthService.revoke(jwt.getId(), LocalDateTime.ofInstant(jwt.getExpiresAt(), ZoneId.systemDefault()));
        return ApiResponse.ok(null);
    }

    public record LoginRequest(@NotBlank(message = "请输入用户名") String username,
                               @NotBlank(message = "请输入密码") String password) {
    }

    public record TokenResponse(String token) {
    }
}
