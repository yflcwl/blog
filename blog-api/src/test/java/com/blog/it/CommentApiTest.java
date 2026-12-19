package com.blog.it;

import com.blog.data.entity.Comment;
import com.blog.data.entity.Post;
import com.blog.data.mapper.CommentMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 评论接口：查询公开，发表需要登录。 */
class CommentApiTest extends IntegrationTestBase {

    @Autowired MockMvc mockMvc;
    @Autowired PostMapper postMapper;
    @Autowired PostTagMapper postTagMapper;
    @Autowired CommentMapper commentMapper;

    @Test
    void guestCanListComments() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "commented", true);
        long userId = insertReader();
        addComment(post, userId, "第一条评论");

        mockMvc.perform(get("/api/posts/" + post.getId() + "/comments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].content").value("第一条评论"))
                .andExpect(jsonPath("$.data[0].nickname").value("测试读者"));
    }

    @Test
    void publishedPostCommentsAreOrderedOldestFirst() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "commented", true);
        long userId = insertReader();
        Comment earlier = newComment(post.getId(), userId, "较早评论", LocalDateTime.of(2026, 1, 2, 9, 0));
        Comment later = newComment(post.getId(), userId, "较晚评论", LocalDateTime.of(2026, 1, 2, 10, 0));

        mockMvc.perform(get("/api/posts/" + post.getId() + "/comments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].id").value(String.valueOf(earlier.getId())))
                .andExpect(jsonPath("$.data[0].nickname").value("测试读者"))
                .andExpect(jsonPath("$.data[0].content").value("较早评论"))
                .andExpect(jsonPath("$.data[0].createdAt").exists())
                .andExpect(jsonPath("$.data[1].id").value(String.valueOf(later.getId())))
                .andExpect(jsonPath("$.data[1].content").value("较晚评论"));
    }

    @Test
    void deletedPostCommentsReturnNotFoundButRemainStored() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "deleted-commented", true);
        long userId = insertReader();
        addComment(post, userId, "删除前的评论");

        postMapper.deleteById(post.getId());

        mockMvc.perform(get("/api/posts/" + post.getId() + "/comments"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("文章不存在"));
        assertThat(commentCount(post.getId())).isEqualTo(1);
    }

    @Test
    void unpublishedOrMissingPostCommentsReturnNotFound() throws Exception {
        Post unpublished = TestData.post(postMapper, postTagMapper, "unpublished-commented", false);
        long userId = insertReader();
        newComment(unpublished.getId(), userId, "未发布文章的评论", LocalDateTime.of(2026, 1, 2, 9, 0));

        mockMvc.perform(get("/api/posts/" + unpublished.getId() + "/comments"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("文章不存在"));
        assertThat(commentCount(unpublished.getId())).isEqualTo(1);

        mockMvc.perform(get("/api/posts/999999999/comments"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("文章不存在"));
    }

    @Test
    void addCommentRequiresLogin() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "commented", true);

        mockMvc.perform(post("/api/posts/" + post.getId() + "/comments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"匿名评论\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));
    }

    @Test
    void loggedInReaderCanAddComment() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "commented", true);
        long userId = insertReader();

        mockMvc.perform(post("/api/posts/" + post.getId() + "/comments")
                        .header("Authorization", "Bearer " + readerToken(userId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"写得真好\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content").value("写得真好"))
                .andExpect(jsonPath("$.data.nickname").value("测试读者"));
    }

    @Test
    void emptyContentReturns400() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "commented", true);
        long userId = insertReader();

        mockMvc.perform(post("/api/posts/" + post.getId() + "/comments")
                        .header("Authorization", "Bearer " + readerToken(userId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
    }

    private Comment newComment(Long postId, long userId, String content, LocalDateTime createdAt) {
        Comment comment = new Comment();
        comment.setPostId(postId);
        comment.setUserId(userId);
        comment.setContent(content);
        comment.setCreatedAt(createdAt);
        commentMapper.insert(comment);
        return comment;
    }

    private Integer commentCount(Long postId) {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM comment WHERE post_id = ?", Integer.class, postId);
    }

    private ResultActions addComment(Post post, long userId, String content) throws Exception {
        return mockMvc.perform(post("/api/posts/" + post.getId() + "/comments")
                .header("Authorization", "Bearer " + readerToken(userId))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"content\":\"" + content + "\"}"))
                .andExpect(status().isOk());
    }
}
