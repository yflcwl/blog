-- 为高频列表、归档、相邻文章、评论排序与撤销令牌清理补充联合索引，消除 filesort 与全表扫描。

ALTER TABLE post
    DROP INDEX idx_post_published_at,
    ADD KEY idx_post_pub_list (deleted, featured DESC, published_at DESC, id DESC),
    ADD KEY idx_post_deleted_pub_id (deleted, published_at, id),
    ADD KEY idx_post_deleted_updated (deleted, updated_at DESC);

ALTER TABLE comment
    DROP INDEX idx_comment_post,
    ADD KEY idx_comment_post_created (post_id, created_at);

ALTER TABLE revoked_token
    ADD KEY idx_revoked_token_expires_at (expires_at);
