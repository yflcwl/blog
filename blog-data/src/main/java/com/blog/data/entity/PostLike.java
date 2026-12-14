package com.blog.data.entity;

import com.baomidou.mybatisplus.annotation.TableName;

/** 点赞记录。user_id 是点过赞的读者账号。 */
@TableName("post_like")
public class PostLike {

    private Long postId;
    private Long userId;

    public Long getPostId() { return postId; }
    public void setPostId(Long postId) { this.postId = postId; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
}
