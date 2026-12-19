package com.blog.service.account;

import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;

/** 昵称规范化与校验：去除首尾空白后必须为 1～50 个字符。 */
final class Nicknames {

    static final int MAX_LENGTH = 50;

    private Nicknames() {
    }

    static String normalize(String raw) {
        String value = raw == null ? "" : raw.trim();
        if (value.isEmpty()) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "请输入昵称");
        }
        if (value.length() > MAX_LENGTH) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "昵称长度不能超过 50 个字符");
        }
        return value;
    }
}
