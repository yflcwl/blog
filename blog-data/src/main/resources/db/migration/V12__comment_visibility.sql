-- 评论可见性：默认可见，历史评论升级后保持可见；隐藏只改标记，不删除记录。
ALTER TABLE comment
    ADD COLUMN visible TINYINT NOT NULL DEFAULT 1;
