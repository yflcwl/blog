package com.blog.api.security;

import com.blog.common.ApiResponse;
import com.blog.common.ErrorCode;
import jakarta.servlet.http.HttpServletResponse;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** 未登录时返回的统一响应：HTTP 401，带业务错误码。安全框架的多个位置共用这一种写法。 */
final class UnauthorizedResponse {

    private UnauthorizedResponse() {
    }

    static void write(HttpServletResponse response, ObjectMapper objectMapper) throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType("application/json");
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write(objectMapper.writeValueAsString(ApiResponse.fail(ErrorCode.UNAUTHENTICATED)));
    }
}
