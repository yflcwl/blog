package com.blog.data.entity;

import com.baomidou.mybatisplus.annotation.TableName;

import java.time.LocalDate;

/** 阅读日汇总：某篇文章在站点时区某个自然日的阅读次数。 */
@TableName("post_view_daily")
public class PostViewDaily {

    private LocalDate viewDate;
    private Long postId;
    private Integer viewCount;

    public LocalDate getViewDate() { return viewDate; }
    public void setViewDate(LocalDate viewDate) { this.viewDate = viewDate; }
    public Long getPostId() { return postId; }
    public void setPostId(Long postId) { this.postId = postId; }
    public Integer getViewCount() { return viewCount; }
    public void setViewCount(Integer viewCount) { this.viewCount = viewCount; }
}
