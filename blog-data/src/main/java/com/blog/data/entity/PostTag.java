package com.blog.data.entity;

import com.baomidou.mybatisplus.annotation.TableName;

/** 文章与标签的关联，两个字段组成联合主键。 */
@TableName("post_tag")
public class PostTag {

    private Long postId;
    private Long tagId;

    public Long getPostId() { return postId; }
    public void setPostId(Long postId) { this.postId = postId; }
    public Long getTagId() { return tagId; }
    public void setTagId(Long tagId) { this.tagId = tagId; }
}
