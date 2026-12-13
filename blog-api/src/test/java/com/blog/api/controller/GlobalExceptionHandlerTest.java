package com.blog.api.controller;

import com.blog.common.ApiResponse;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;

import static org.assertj.core.api.Assertions.assertThat;

/** 统一异常处理的两个直接用例。参数错误的情况由接口测试覆盖，例如 PostApiTest。 */
class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void businessExceptionUsesItsHttpStatusAndCode() {
        ResponseEntity<ApiResponse<Void>> response = handler.handleBusinessException(
                new BusinessException(ErrorCode.NOT_FOUND, "文章不存在"));

        assertThat(response.getStatusCode().value()).isEqualTo(404);
        assertThat(response.getBody().code()).isEqualTo(3000);
        assertThat(response.getBody().message()).isEqualTo("文章不存在");
    }

    @Test
    void unexpectedExceptionReturns500WithoutDetails() {
        ResponseEntity<ApiResponse<Void>> response =
                handler.handleUnexpectedException(new IllegalStateException("数据库密码是 secret"));

        assertThat(response.getStatusCode().value()).isEqualTo(500);
        assertThat(response.getBody().code()).isEqualTo(5000);
        assertThat(response.getBody().message()).doesNotContain("secret").isEqualTo("服务端错误");
    }
}
