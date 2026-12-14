package com.blog.it;

import com.blog.data.entity.Post;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 评论接口：查询公开，发表需要登录。 */
class CommentApiTest extends IntegrationTestBase {

    @Autowired MockMvc mockMvc;
    @Autowired PostMapper postMapper;
    @Autowired PostTagMapper postTagMapper;

    @Test
    void guestCanListComments() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "commented", true);
        long userId = insertReader();
        addComment(post, userId, "第一条评论");

        mockMvc.perform(get("/api/posts/" + post.getId() + "/comments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].content").value("第一条评论"))
                .andExpect(jsonPath("$.data[0].username").value("test-reader"));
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
                .andExpect(jsonPath("$.data.username").value("test-reader"));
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

    private ResultActions addComment(Post post, long userId, String content) throws Exception {
        return mockMvc.perform(post("/api/posts/" + post.getId() + "/comments")
                .header("Authorization", "Bearer " + readerToken(userId))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"content\":\"" + content + "\"}"))
                .andExpect(status().isOk());
    }
}
