package com.blog.common;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class ApiResponseTest {

    @Test
    void okCarriesCodeZeroAndMessageOk() {
        ApiResponse<String> response = ApiResponse.ok("文章");

        assertEquals(0, response.code());
        assertEquals("ok", response.message());
        assertEquals("文章", response.data());
    }

    @Test
    void okAllowsNullData() {
        ApiResponse<Void> response = ApiResponse.ok(null);

        assertNull(response.data());
    }

    @Test
    void failCarriesErrorCodeAndCustomMessage() {
        ApiResponse<Void> response = ApiResponse.fail(ErrorCode.NOT_FOUND, "文章不存在");

        assertEquals(3000, response.code());
        assertEquals("文章不存在", response.message());
        assertNull(response.data());
    }

    @Test
    void failUsesDefaultMessageWhenNoneGiven() {
        ApiResponse<Void> response = ApiResponse.fail(ErrorCode.CONFLICT);

        assertEquals(4000, response.code());
        assertEquals("冲突", response.message());
    }
}
