package com.blog.data.entity;

import com.baomidou.mybatisplus.annotation.TableName;

/** 专栏与文章的关联，专栏编号和文章编号组成联合主键，position 决定章节顺序。 */
@TableName("series_post")
public class SeriesPost {

    private Long seriesId;
    private Long postId;
    private Integer position;

    public Long getSeriesId() { return seriesId; }
    public void setSeriesId(Long seriesId) { this.seriesId = seriesId; }
    public Long getPostId() { return postId; }
    public void setPostId(Long postId) { this.postId = postId; }
    public Integer getPosition() { return position; }
    public void setPosition(Integer position) { this.position = position; }
}
