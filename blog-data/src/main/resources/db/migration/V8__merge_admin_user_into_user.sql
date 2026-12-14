-- 合并后台账号和读者账号：user 表增加 role，后台账号使用 role=ADMIN。
-- 后台账号不需要邮箱，先允许 email 为空；唯一索引允许多个 NULL。
ALTER TABLE user MODIFY COLUMN email VARCHAR(255) NULL;

-- 存量读者全部是 READER
ALTER TABLE user ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'READER' AFTER username;

ALTER TABLE user ADD CONSTRAINT chk_user_role
    CHECK (role IN ('ADMIN', 'READER'));

-- 保留原后台账号的 id、用户名和密码哈希；不再有 nickname 字段
INSERT INTO user (id, username, email, password_hash, role, created_at)
SELECT id, username, NULL, password_hash, 'ADMIN', NOW()
FROM admin_user;

DROP TABLE admin_user;
