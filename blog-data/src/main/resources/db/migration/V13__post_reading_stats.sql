-- 阅读统计：只新增去重记录和按日汇总表，不修改文章、评论、标签等已有表和数据。
-- 去重记录按 (文章, 浏览器标识) 唯一保存最近一次成功计数时间，可按时间清理而不影响日汇总。
CREATE TABLE post_view_dedupe (
    post_id         BIGINT      NOT NULL,
    visitor_id      VARCHAR(64) NOT NULL,
    last_counted_at DATETIME    NOT NULL,
    PRIMARY KEY (post_id, visitor_id),
    KEY idx_post_view_dedupe_last_counted (last_counted_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- 日汇总按 (日期, 文章) 唯一保存阅读次数；日期使用站点时区的自然日。
-- 不建外键：文章逻辑删除后保留历史次数，热门列表查询时再过滤当前公开文章。
CREATE TABLE post_view_daily (
    view_date  DATE NOT NULL,
    post_id    BIGINT NOT NULL,
    view_count INT NOT NULL DEFAULT 0,
    PRIMARY KEY (view_date, post_id),
    KEY idx_post_view_daily_post (post_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
