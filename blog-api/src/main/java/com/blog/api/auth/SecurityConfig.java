package com.blog.api.auth;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;
import org.springframework.security.web.SecurityFilterChain;
import tools.jackson.databind.ObjectMapper;

import java.util.List;

/** 访问规则：后台接口需要后台账号令牌，其余请求不需要。 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private static final String ADMIN_AUTHORITY = "TYPE_" + TokenService.TYPE_ADMIN;
    private static final String READER_AUTHORITY = "TYPE_" + TokenService.TYPE_READER;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, TokenService tokenService,
                                                   RevokedTokenFilter revokedTokenFilter,
                                                   ObjectMapper objectMapper) throws Exception {
        http
                // 接口不依赖 Cookie，而是每次请求携带令牌，所以不需要跨站请求伪造防护
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // 登录接口本身就是用来获取令牌的，不能要求先登录
                        .requestMatchers("/api/admin/auth/login").permitAll()
                        // 后台接口只接受 type=admin 的令牌，读者令牌不能访问
                        .requestMatchers("/api/admin/**").hasAuthority(ADMIN_AUTHORITY)
                        // 点赞、发表评论和修改昵称只接受 type=reader 的令牌，由 Spring Security 统一验签
                        .requestMatchers(HttpMethod.POST, "/api/posts/*/like", "/api/posts/*/comments")
                        .hasAuthority(READER_AUTHORITY)
                        // 读取当前读者对某篇文章的点赞状态，同样只接受读者令牌
                        .requestMatchers(HttpMethod.GET, "/api/posts/*/like")
                        .hasAuthority(READER_AUTHORITY)
                        .requestMatchers(HttpMethod.PUT, "/api/auth/nickname")
                        .hasAuthority(READER_AUTHORITY)
                        // 个人中心与收藏接口只接受读者令牌
                        .requestMatchers("/api/me/**")
                        .hasAuthority(READER_AUTHORITY)
                        .anyRequest().permitAll())
                .oauth2ResourceServer(resourceServer -> resourceServer
                        .jwt(jwt -> jwt.decoder(tokenService.decoder())
                                .jwtAuthenticationConverter(jwtAuthenticationConverter()))
                        .authenticationEntryPoint((request, response, exception) ->
                                SecurityErrorResponse.unauthorized(response, objectMapper))
                        .accessDeniedHandler((request, response, exception) ->
                                SecurityErrorResponse.forbidden(response, objectMapper)))
                .addFilterAfter(revokedTokenFilter, BearerTokenAuthenticationFilter.class);
        return http.build();
    }

    /** 把令牌中的 type 声明转成权限，区分后台账号（admin）与读者（reader）。 */
    private static JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(jwt -> {
            String type = jwt.getClaimAsString(TokenService.CLAIM_TYPE);
            return type == null ? List.of() : List.of(new SimpleGrantedAuthority("TYPE_" + type));
        });
        return converter;
    }
}
