-- 读者账号增加用户名：注册时填写，可用于登录。
-- 用邮箱前缀作为存量数据的临时用户名回填，避免非空约束失败；旧账号仍可用邮箱登录。
ALTER TABLE user ADD COLUMN username VARCHAR(50) NULL AFTER id;

UPDATE user SET username = SUBSTRING_INDEX(email, '@', 1) WHERE username IS NULL OR username = '';

ALTER TABLE user MODIFY COLUMN username VARCHAR(50) NOT NULL;
ALTER TABLE user ADD UNIQUE KEY uk_user_username (username);
