-- 用户展示昵称：注册时必填，已有账号使用用户名回填
ALTER TABLE user ADD COLUMN nickname VARCHAR(50) NULL AFTER username;

UPDATE user SET nickname = username WHERE nickname IS NULL OR nickname = '';

ALTER TABLE user MODIFY COLUMN nickname VARCHAR(50) NOT NULL;
