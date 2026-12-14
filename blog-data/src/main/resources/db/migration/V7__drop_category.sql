-- 移除分类功能：删除文章和草稿上的分类外键，再删除分类表。
ALTER TABLE post DROP COLUMN category_id;
ALTER TABLE post_draft DROP COLUMN category_id;
DROP TABLE category;
