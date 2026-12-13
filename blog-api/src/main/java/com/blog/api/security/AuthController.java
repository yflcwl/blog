package com.blog.api.security;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blog.common.ApiResponse;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.AdminUser;
import com.blog.data.entity.RevokedToken;
import com.blog.data.mapper.AdminUserMapper;
import com.blog.data.mapper.RevokedTokenMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.time.ZoneId;

/** 后台的登录与退出。 */
@RestController
@RequestMapping("/api/admin/auth")
public class AuthController {

    private final AdminUserMapper adminUserMapper;
    private final PasswordEncoder passwordEncoder;
    private final LoginAttemptLimiter loginAttemptLimiter;
    private final TokenService tokenService;
    private final RevokedTokenMapper revokedTokenMapper;

    public AuthController(AdminUserMapper adminUserMapper, PasswordEncoder passwordEncoder,
                          LoginAttemptLimiter loginAttemptLimiter, TokenService tokenService,
                          RevokedTokenMapper revokedTokenMapper) {
        this.adminUserMapper = adminUserMapper;
        this.passwordEncoder = passwordEncoder;
        this.loginAttemptLimiter = loginAttemptLimiter;
        this.tokenService = tokenService;
        this.revokedTokenMapper = revokedTokenMapper;
    }

    /** 登录成功返回令牌。用户名或密码错误时返回同一种错误，不区分是哪一项错了。 */
    @PostMapping("/login")
    public ApiResponse<TokenResponse> login(@Valid @RequestBody LoginRequest request) {
        String username = request.username();
        if (loginAttemptLimiter.isLocked(username)) {
            throw new BusinessException(ErrorCode.TOO_MANY_ATTEMPTS, "登录失败次数过多，请 15 分钟后再试");
        }
        AdminUser admin = adminUserMapper.selectOne(
                new LambdaQueryWrapper<AdminUser>().eq(AdminUser::getUsername, username));
        if (admin == null || !passwordEncoder.matches(request.password(), admin.getPasswordHash())) {
            loginAttemptLimiter.recordFailure(username);
            throw new BusinessException(ErrorCode.UNAUTHENTICATED, "用户名或密码错误");
        }
        loginAttemptLimiter.reset(username);
        return ApiResponse.ok(new TokenResponse(tokenService.issue(username)));
    }

    /** 退出：把当前令牌的编号记入撤销表，之后这个令牌会被拒绝。 */
    @PostMapping("/logout")
    public ApiResponse<Void> logout(@AuthenticationPrincipal Jwt jwt) {
        // 顺带清理已经过期的记录，表不会一直变大
        revokedTokenMapper.delete(new LambdaQueryWrapper<RevokedToken>().lt(RevokedToken::getExpiresAt, LocalDateTime.now()));
        RevokedToken revoked = new RevokedToken();
        revoked.setJti(jwt.getId());
        revoked.setExpiresAt(LocalDateTime.ofInstant(jwt.getExpiresAt(), ZoneId.systemDefault()));
        revokedTokenMapper.insert(revoked);
        return ApiResponse.ok(null);
    }

    public record LoginRequest(@NotBlank(message = "请输入用户名") String username,
                               @NotBlank(message = "请输入密码") String password) {
    }

    public record TokenResponse(String token) {
    }
}
