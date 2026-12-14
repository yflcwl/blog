package com.blog.api.auth;

import com.blog.common.ApiResponse;
import com.blog.common.ErrorCode;
import jakarta.servlet.http.HttpServletResponse;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** 安全框架的未登录与无权限响应，两种状态共用同一种响应格式。 */
final class SecurityErrorResponse {

    private SecurityErrorResponse() {
    }

    static void unauthorized(HttpServletResponse response, ObjectMapper objectMapper) throws IOException {
        write(response, objectMapper, HttpServletResponse.SC_UNAUTHORIZED, ErrorCode.UNAUTHENTICATED);
    }

    static void forbidden(HttpServletResponse response, ObjectMapper objectMapper) throws IOException {
        write(response, objectMapper, HttpServletResponse.SC_FORBIDDEN, ErrorCode.FORBIDDEN);
    }

    private static void write(HttpServletResponse response, ObjectMapper objectMapper,
                              int status, ErrorCode errorCode) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write(objectMapper.writeValueAsString(ApiResponse.fail(errorCode)));
    }
}
