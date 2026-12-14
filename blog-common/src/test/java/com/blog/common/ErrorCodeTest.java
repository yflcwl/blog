package com.blog.common;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class ErrorCodeTest {

    @Test
    void eachErrorBelongsToItsSegmentWithMatchingHttpStatus() {
        assertError(ErrorCode.PARAM_INVALID, 1000, 400);
        assertError(ErrorCode.METHOD_NOT_ALLOWED, 1001, 405);
        assertError(ErrorCode.UNSUPPORTED_MEDIA_TYPE, 1002, 415);
        assertError(ErrorCode.UNAUTHENTICATED, 2000, 401);
        assertError(ErrorCode.TOO_MANY_ATTEMPTS, 2001, 429);
        assertError(ErrorCode.FORBIDDEN, 2003, 403);
        assertError(ErrorCode.NOT_FOUND, 3000, 404);
        assertError(ErrorCode.CONFLICT, 4000, 409);
        assertError(ErrorCode.INTERNAL_ERROR, 5000, 500);
    }

    @Test
    void segmentsDoNotOverlap() {
        for (ErrorCode errorCode : ErrorCode.values()) {
            int segment = errorCode.code() / 1000 * 1000;
            switch (segment) {
                case 1000, 2000, 3000, 4000, 5000 -> { }
                default -> throw new AssertionError("错误码 " + errorCode.code() + " 不属于任何分段");
            }
        }
    }

    @Test
    void businessExceptionKeepsErrorCodeAndMessage() {
        BusinessException exception = new BusinessException(ErrorCode.NOT_FOUND, "文章不存在");

        assertEquals(ErrorCode.NOT_FOUND, exception.errorCode());
        assertEquals("文章不存在", exception.getMessage());
    }

    @Test
    void businessExceptionWithoutMessageUsesErrorCodeDefault() {
        BusinessException exception = new BusinessException(ErrorCode.CONFLICT);

        assertEquals("冲突", exception.getMessage());
    }

    private static void assertError(ErrorCode errorCode, int code, int httpStatus) {
        assertEquals(code, errorCode.code());
        assertEquals(httpStatus, errorCode.httpStatus());
    }
}
