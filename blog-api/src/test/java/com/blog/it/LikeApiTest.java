package com.blog.it;

import com.blog.data.entity.Post;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 公开的点赞接口。 */
class LikeApiTest extends IntegrationTestBase {

    @Autowired MockMvc mockMvc;
    @Autowired PostMapper postMapper;
    @Autowired PostTagMapper postTagMapper;

    @Test
    void firstRequestLikesSecondRequestUnlikes() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "liked", true);

        like(post, "client-1")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.liked").value(true))
                .andExpect(jsonPath("$.data.likes").value(1));
        like(post, "client-1")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.liked").value(false))
                .andExpect(jsonPath("$.data.likes").value(0));
        like(post, "client-1")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.likes").value(1));
    }

    @Test
    void differentClientsAreCountedSeparately() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "liked", true);

        like(post, "client-1").andExpect(status().isOk());
        like(post, "client-2")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.likes").value(2));
    }

    @Test
    void missingClientIdReturns400() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "liked", true);

        mockMvc.perform(post("/api/posts/" + post.getId() + "/like")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
    }

    @Test
    void unknownOrUnpublishedPostReturns404() throws Exception {
        Post unpublished = TestData.post(postMapper, postTagMapper, "unpublished", false);

        like(unpublished, "client-1")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000));
        mockMvc.perform(post("/api/posts/123456/like")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clientId\":\"client-1\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000));
    }

    private org.springframework.test.web.servlet.ResultActions like(Post post, String clientId) throws Exception {
        return mockMvc.perform(post("/api/posts/" + post.getId() + "/like")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"clientId\":\"" + clientId + "\"}"));
    }
}
