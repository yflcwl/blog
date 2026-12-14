-- 点赞改为登录后才能操作：post_like 记录从浏览器标识改为读者账号
-- 旧数据（匿名点赞）直接清空，因为无法归属到任何读者账号
DELETE FROM post_like;
ALTER TABLE post_like DROP PRIMARY KEY;
ALTER TABLE post_like DROP COLUMN client_id;
ALTER TABLE post_like ADD COLUMN user_id BIGINT NOT NULL;
ALTER TABLE post_like ADD PRIMARY KEY (post_id, user_id);

-- 文章评论。游客只能看，登录后才能发表
CREATE TABLE comment (
    id         BIGINT       NOT NULL,
    post_id    BIGINT       NOT NULL,
    user_id    BIGINT       NOT NULL,
    content    TEXT         NOT NULL,
    created_at DATETIME     NOT NULL,
    PRIMARY KEY (id),
    KEY idx_comment_post (post_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
