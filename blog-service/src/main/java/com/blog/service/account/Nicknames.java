package com.blog.service.account;

import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;

/** 昵称规范化与校验：去除首尾 Unicode 空白后必须为 1～50 个字符。 */
final class Nicknames {

    static final int MAX_LENGTH = 50;

    private Nicknames() {
    }

    static String normalize(String raw) {
        String value = stripWhitespace(raw == null ? "" : raw);
        if (value.isEmpty()) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "请输入昵称");
        }
        if (value.codePointCount(0, value.length()) > MAX_LENGTH) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "昵称长度不能超过 50 个字符");
        }
        return value;
    }

    private static String stripWhitespace(String value) {
        int start = 0;
        int end = value.length();
        while (start < end) {
            int codePoint = value.codePointAt(start);
            if (!isWhitespace(codePoint)) {
                break;
            }
            start += Character.charCount(codePoint);
        }
        while (end > start) {
            int codePoint = value.codePointBefore(end);
            if (!isWhitespace(codePoint)) {
                break;
            }
            end -= Character.charCount(codePoint);
        }
        return value.substring(start, end);
    }

    private static boolean isWhitespace(int codePoint) {
        return Character.isWhitespace(codePoint) || Character.isSpaceChar(codePoint);
    }
}
