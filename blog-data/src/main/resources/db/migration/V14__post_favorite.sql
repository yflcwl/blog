-- 读者收藏：只新增收藏表，不修改文章、评论、点赞等已有表和数据。
-- 不建外键：文章逻辑删除后保留历史收藏关系，由列表查询过滤当前不可读文章并允许读者主动清理。
CREATE TABLE post_favorite (
    user_id    BIGINT   NOT NULL,
    post_id    BIGINT   NOT NULL,
    created_at DATETIME NOT NULL,
    PRIMARY KEY (user_id, post_id),
    KEY idx_post_favorite_user_created (user_id, created_at, post_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
