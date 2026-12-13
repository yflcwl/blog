package com.blog.data.projection;

/** 某篇文章的一个标签名称。 */
public class PostTagName {

    private Long postId;
    private String name;

    public Long getPostId() { return postId; }
    public void setPostId(Long postId) { this.postId = postId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
}
