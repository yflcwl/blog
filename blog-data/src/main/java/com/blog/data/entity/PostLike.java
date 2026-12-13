package com.blog.data.entity;

import com.baomidou.mybatisplus.annotation.TableName;

/** 点赞记录。clientId 是浏览器生成并保存在本地的随机标识。 */
@TableName("post_like")
public class PostLike {

    private Long postId;
    private String clientId;

    public Long getPostId() { return postId; }
    public void setPostId(Long postId) { this.postId = postId; }
    public String getClientId() { return clientId; }
    public void setClientId(String clientId) { this.clientId = clientId; }
}
