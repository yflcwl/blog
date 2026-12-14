package com.blog.api.support;

import com.blog.common.ApiResponse;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

import static org.assertj.core.api.Assertions.assertThat;

/** 统一异常处理的直接用例。参数错误的情况由接口测试覆盖，例如 PostApiTest。 */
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

    @Test
    void maxUploadSizeExceededReturns400WithSizeMessage() {
        ResponseEntity<ApiResponse<Void>> response = handler.handleMaxUploadSizeExceeded(
                new MaxUploadSizeExceededException(5 * 1024 * 1024));

        assertThat(response.getStatusCode().value()).isEqualTo(400);
        assertThat(response.getBody().code()).isEqualTo(1000);
        assertThat(response.getBody().message()).isEqualTo("图片不能超过 5 MB");
    }

    @Test
    void missingFilePartReturns400WithChooseImageMessage() {
        ResponseEntity<ApiResponse<Void>> response = handler.handleMissingFilePart(
                new MissingServletRequestPartException("file"));

        assertThat(response.getStatusCode().value()).isEqualTo(400);
        assertThat(response.getBody().code()).isEqualTo(1000);
        assertThat(response.getBody().message()).isEqualTo("请选择图片");
    }
}
