package com.blog.service.support;

import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;

/** 把地址中的编号转换成数据库使用的长整数。不是数字时按“资源不存在”处理。 */
public final class Ids {

    private Ids() {
    }

    public static Long parse(String id) {
        try {
            return Long.valueOf(id);
        } catch (NumberFormatException e) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "资源不存在");
        }
    }
}
