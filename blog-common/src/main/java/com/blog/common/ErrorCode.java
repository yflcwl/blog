package com.blog.common;

/** 业务错误码。千位表示分段：1000 参数错误，2000 未登录或登录失败，3000 资源不存在，4000 冲突，5000 服务端错误。 */
public enum ErrorCode {

    PARAM_INVALID(1000, 400, "参数不合法"),
    METHOD_NOT_ALLOWED(1001, 405, "请求方法不支持"),
    UNSUPPORTED_MEDIA_TYPE(1002, 415, "不支持的请求内容类型"),
    UNAUTHENTICATED(2000, 401, "未登录"),
    TOO_MANY_ATTEMPTS(2001, 429, "尝试次数过多"),
    FORBIDDEN(2003, 403, "没有权限"),
    NOT_FOUND(3000, 404, "资源不存在"),
    CONFLICT(4000, 409, "冲突"),
    INTERNAL_ERROR(5000, 500, "服务端错误");

    private final int code;
    private final int httpStatus;
    private final String message;

    ErrorCode(int code, int httpStatus, String message) {
        this.code = code;
        this.httpStatus = httpStatus;
        this.message = message;
    }

    public int code() {
        return code;
    }

    public int httpStatus() {
        return httpStatus;
    }

    public String message() {
        return message;
    }
}
