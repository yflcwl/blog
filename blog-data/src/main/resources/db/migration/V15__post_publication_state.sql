ALTER TABLE post
    ADD COLUMN publication_state VARCHAR(32) NOT NULL DEFAULT 'UNPUBLISHED';

-- 旧草稿允许中英文逗号，忽略标签顺序和重复项，文本按字节比较。
UPDATE post p
LEFT JOIN post_draft d ON d.post_id = p.id
SET p.publication_state = CASE
    WHEN d.post_id IS NULL THEN 'PUBLISHED'
    WHEN p.featured = d.featured
     AND CAST(p.slug AS BINARY) = CAST(IF(TRIM(d.slug) = '', CAST(p.id AS CHAR), d.slug) AS BINARY)
     AND CAST(p.title AS BINARY) = CAST(d.title AS BINARY)
     AND CAST(p.excerpt AS BINARY) = CAST(d.excerpt AS BINARY)
     AND CAST(p.content_md AS BINARY) = CAST(d.content_md AS BINARY)
     AND (
         SELECT COUNT(DISTINCT CAST(TRIM(j.name) AS BINARY)) = COUNT(DISTINCT pt.tag_id)
            AND COUNT(DISTINCT pt.tag_id) = (SELECT COUNT(*) FROM post_tag links WHERE links.post_id = p.id)
         FROM JSON_TABLE(
             CONCAT('[', REPLACE(REPLACE(JSON_QUOTE(d.tags), '，', ','), ',', '","'), ']'),
             '$[*]' COLUMNS (name VARCHAR(500) PATH '$')
         ) j
         LEFT JOIN tag t ON CAST(t.name AS BINARY) = CAST(TRIM(j.name) AS BINARY)
         LEFT JOIN post_tag pt ON pt.post_id = p.id AND pt.tag_id = t.id
         WHERE TRIM(j.name) <> ''
     ) THEN 'PUBLISHED'
    ELSE 'PUBLISHED_WITH_CHANGES'
END
WHERE p.published_at IS NOT NULL;

CREATE INDEX idx_post_state_updated ON post (deleted, publication_state, updated_at DESC, id DESC);
