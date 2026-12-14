package com.blog.api.support;

import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;

/** 公开接口和后台接口共用的分页参数规则。 */
public final class PageParams {

    private PageParams() {
    }

    public static void validate(int page, int size) {
        if (page < 1 || size < 1 || size > 100) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "页码需要从 1 开始，每页条数需要在 1 到 100 之间");
        }
    }
}
