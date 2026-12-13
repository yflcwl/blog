package com.blog.api.security;

import com.blog.data.mapper.RevokedTokenMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;

/**
 * 拒绝已经退出的令牌。令牌本身在 24 小时内一直有效，所以退出时只记录令牌的编号，
 * 每个后台请求到来后查一次这张表。
 */
@Component
public class RevokedTokenFilter extends OncePerRequestFilter {

    private final RevokedTokenMapper revokedTokenMapper;
    private final ObjectMapper objectMapper;

    public RevokedTokenFilter(RevokedTokenMapper revokedTokenMapper, ObjectMapper objectMapper) {
        this.revokedTokenMapper = revokedTokenMapper;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (SecurityContextHolder.getContext().getAuthentication() instanceof JwtAuthenticationToken authentication
                && revokedTokenMapper.selectById(authentication.getToken().getId()) != null) {
            SecurityContextHolder.clearContext();
            UnauthorizedResponse.write(response, objectMapper);
            return;
        }
        chain.doFilter(request, response);
    }
}
