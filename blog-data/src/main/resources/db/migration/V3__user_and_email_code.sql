-- 读者账号。密码只保存哈希值。
CREATE TABLE user (
    id            BIGINT       NOT NULL,
    email         VARCHAR(255) NOT NULL,
    nickname      VARCHAR(50)  NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    created_at    DATETIME     NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_user_email (email)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- 注册用的邮箱验证码。同一邮箱同一用途只保留最新一条。
CREATE TABLE email_code (
    email      VARCHAR(255) NOT NULL,
    purpose    VARCHAR(32)  NOT NULL,
    code       VARCHAR(16)  NOT NULL,
    expires_at DATETIME     NOT NULL,
    created_at DATETIME     NOT NULL,
    PRIMARY KEY (email, purpose)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
