-- 知识专栏：只新增专栏与专栏文章关联表，不修改文章、草稿、标签等已有表和数据。
CREATE TABLE series (
    id         BIGINT       NOT NULL,
    name       VARCHAR(100) NOT NULL,
    slug       VARCHAR(120) NOT NULL,
    intro      VARCHAR(500) NOT NULL DEFAULT '',
    visible    TINYINT      NOT NULL DEFAULT 0,
    sort_order INT          NOT NULL DEFAULT 0,
    created_at DATETIME     NOT NULL,
    updated_at DATETIME     NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_series_slug (slug),
    KEY idx_series_order (sort_order, id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- 专栏文章关联：同一专栏不重复收录同一篇文章，同一文章可属于多个专栏。
-- 不建外键：文章逻辑删除后保留历史关联，由查询与后台标记识别失效章节。
CREATE TABLE series_post (
    series_id BIGINT NOT NULL,
    post_id   BIGINT NOT NULL,
    position  INT    NOT NULL DEFAULT 0,
    PRIMARY KEY (series_id, post_id),
    KEY idx_series_post_order (series_id, position, post_id),
    KEY idx_series_post_post (post_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
