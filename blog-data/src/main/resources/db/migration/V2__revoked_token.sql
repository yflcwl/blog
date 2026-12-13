-- 已退出的后台令牌。令牌编号（jti）是唯一键，过期后的记录由退出接口顺带清理。
CREATE TABLE revoked_token (
    jti        VARCHAR(36) NOT NULL,
    expires_at DATETIME    NOT NULL,
    PRIMARY KEY (jti)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
