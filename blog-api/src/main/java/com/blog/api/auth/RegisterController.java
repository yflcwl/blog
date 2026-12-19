package com.blog.api.auth;

import com.blog.common.ApiResponse;
import com.blog.data.entity.User;
import com.blog.service.account.AdminAuthService;
import com.blog.service.account.ProfileService;
import com.blog.service.account.RegisterService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/** 读者注册与登录接口。验证码通过邮件发送，注册时校验。 */
@RestController
@RequestMapping("/api/auth")
public class RegisterController {

    private final RegisterService registerService;
    private final AdminAuthService authService;
    private final ProfileService profileService;
    private final TokenService tokenService;

    public RegisterController(RegisterService registerService, AdminAuthService authService,
                              ProfileService profileService, TokenService tokenService) {
        this.registerService = registerService;
        this.authService = authService;
        this.profileService = profileService;
        this.tokenService = tokenService;
    }

    /** 发送注册验证码到指定邮箱。 */
    @PostMapping("/register/send-code")
    public ApiResponse<Void> sendCode(@Valid @RequestBody SendCodeRequest request) {
        registerService.sendCode(request.email());
        return ApiResponse.ok(null);
    }

    /** 校验验证码并完成注册。 */
    @PostMapping("/register")
    public ApiResponse<Void> register(@Valid @RequestBody RegisterRequest request) {
        registerService.register(request.username(), request.nickname(), request.email(), request.code(), request.password());
        return ApiResponse.ok(null);
    }

    /** 读者登录：用户名或邮箱加密码，成功返回令牌和昵称。 */
    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        User user = authService.loginReader(request.account(), request.password());
        String token = tokenService.issue(String.valueOf(user.getId()),
                Map.of(TokenService.CLAIM_TYPE, TokenService.TYPE_READER));
        return ApiResponse.ok(new LoginResponse(token, user.getUsername(), user.getEmail(), user.getNickname()));
    }

    /** 修改当前读者昵称。 */
    @PutMapping("/nickname")
    public ApiResponse<NicknameResponse> updateNickname(@AuthenticationPrincipal Jwt jwt,
                                                       @Valid @RequestBody NicknameRequest request) {
        String nickname = profileService.updateNickname(Long.valueOf(jwt.getSubject()), request.nickname());
        return ApiResponse.ok(new NicknameResponse(nickname));
    }

    public record SendCodeRequest(
            @NotBlank(message = "请输入邮箱") @Email(message = "邮箱格式不正确") String email) {
    }

    public record RegisterRequest(
            @NotBlank(message = "请输入用户名") @Size(min = 2, max = 50, message = "用户名长度需在 2 到 50 位之间") String username,
            @NotBlank(message = "请输入昵称") @Size(max = 50, message = "昵称长度不能超过 50 个字符") String nickname,
            @NotBlank(message = "请输入邮箱") @Email(message = "邮箱格式不正确") String email,
            @NotBlank(message = "请输入验证码") String code,
            @NotBlank(message = "请输入密码") @Size(min = 6, max = 72, message = "密码长度需在 6 到 72 位之间") String password) {
    }

    public record LoginRequest(
            @NotBlank(message = "请输入用户名或邮箱") String account,
            @NotBlank(message = "请输入密码") String password) {
    }

    public record LoginResponse(String token, String username, String email, String nickname) {
    }

    public record NicknameRequest(
            @NotBlank(message = "请输入昵称")
            @Size(max = 50, message = "昵称长度不能超过 50 个字符") String nickname) {
    }

    public record NicknameResponse(String nickname) {
    }
}
