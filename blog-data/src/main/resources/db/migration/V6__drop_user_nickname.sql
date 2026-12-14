-- 读者账号用用户名取代昵称：注册时只填用户名，评论和登录返回都用用户名展示。
ALTER TABLE user DROP COLUMN nickname;
