package com.blog.data.entity;

import com.baomidou.mybatisplus.annotation.TableName;

import java.time.LocalDateTime;

/** 阅读去重记录：同一文章与浏览器标识只保留最近一次成功计数的时间（UTC）。 */
@TableName("post_view_dedupe")
public class PostViewDedupe {

    private Long postId;
    private String visitorId;
    private LocalDateTime lastCountedAt;

    public Long getPostId() { return postId; }
    public void setPostId(Long postId) { this.postId = postId; }
    public String getVisitorId() { return visitorId; }
    public void setVisitorId(String visitorId) { this.visitorId = visitorId; }
    public LocalDateTime getLastCountedAt() { return lastCountedAt; }
    public void setLastCountedAt(LocalDateTime lastCountedAt) { this.lastCountedAt = lastCountedAt; }
}
