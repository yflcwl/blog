-- 博客的全部表。表名和字段名使用下划线风格，由 MyBatis-Plus 转换成驼峰命名。

-- 文章：读者看到的内容。published_at 为空表示从未发布
CREATE TABLE post (
    id           BIGINT       NOT NULL,
    slug         VARCHAR(120) NOT NULL,
    title        VARCHAR(200) NOT NULL,
    excerpt      VARCHAR(500) NOT NULL,
    content_md   LONGTEXT     NOT NULL,
    content_html LONGTEXT     NOT NULL,
    category_id  BIGINT       NULL,
    featured     TINYINT      NOT NULL DEFAULT 0,
    published_at DATETIME     NULL,
    likes        INT          NOT NULL DEFAULT 0,
    created_at   DATETIME     NOT NULL,
    updated_at   DATETIME     NOT NULL,
    deleted      TINYINT      NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    UNIQUE KEY uk_post_slug (slug),
    KEY idx_post_published_at (published_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- 文章的工作副本：后台正在编辑的内容，自动保存和手动保存都写这里
CREATE TABLE post_draft (
    post_id     BIGINT       NOT NULL,
    title       VARCHAR(200) NOT NULL,
    excerpt     VARCHAR(500) NOT NULL,
    content_md  LONGTEXT     NOT NULL,
    slug        VARCHAR(120) NOT NULL,
    category_id BIGINT       NULL,
    tags        VARCHAR(500) NOT NULL,
    featured    TINYINT      NOT NULL DEFAULT 0,
    updated_at  DATETIME     NOT NULL,
    PRIMARY KEY (post_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE category (
    id   BIGINT       NOT NULL,
    name VARCHAR(50)  NOT NULL,
    slug VARCHAR(120) NOT NULL,
    sort INT          NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    UNIQUE KEY uk_category_name (name),
    UNIQUE KEY uk_category_slug (slug)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE tag (
    id   BIGINT      NOT NULL,
    name VARCHAR(50) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_tag_name (name)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE post_tag (
    post_id BIGINT NOT NULL,
    tag_id  BIGINT NOT NULL,
    PRIMARY KEY (post_id, tag_id),
    KEY idx_post_tag_tag_id (tag_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- 点赞记录。client_id 是浏览器生成并保存在本地的随机标识
CREATE TABLE post_like (
    post_id   BIGINT      NOT NULL,
    client_id VARCHAR(64) NOT NULL,
    PRIMARY KEY (post_id, client_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE admin_user (
    id            BIGINT       NOT NULL,
    username      VARCHAR(50)  NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_admin_user_username (username)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
