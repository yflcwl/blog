package com.blog.it;

import com.blog.data.entity.Post;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 需要登录的点赞接口。 */
class LikeApiTest extends IntegrationTestBase {

    @Autowired MockMvc mockMvc;
    @Autowired PostMapper postMapper;
    @Autowired PostTagMapper postTagMapper;

    @Test
    void firstRequestLikesSecondRequestUnlikes() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "liked", true);
        long userId = insertReader();

        like(post, userId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.liked").value(true))
                .andExpect(jsonPath("$.data.likes").value(1));
        like(post, userId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.liked").value(false))
                .andExpect(jsonPath("$.data.likes").value(0));
        like(post, userId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.likes").value(1));
    }

    @Test
    void differentReadersAreCountedSeparately() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "liked", true);
        long first = insertReader();
        long second = insertSecondReader();

        like(post, first).andExpect(status().isOk());
        like(post, second)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.likes").value(2));
    }

    @Test
    void getStatusRequiresReaderToken() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "liked", true);

        mockMvc.perform(get("/api/posts/" + post.getId() + "/like"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));

        mockMvc.perform(get("/api/posts/" + post.getId() + "/like")
                        .header("Authorization", "Bearer " + adminToken()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(2003));
    }

    @Test
    void getStatusReturnsReaderSpecificStateAndDisablesSharedCaching() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "liked", true);
        long first = insertReader();
        long second = insertSecondReader();
        String firstToken = readerToken(first);

        getStatus(post, firstToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.liked").value(false))
                .andExpect(jsonPath("$.data.likes").value(0))
                .andExpect(header().string("Cache-Control",
                        allOf(containsString("private"), containsString("no-store"))))
                .andExpect(header().string("Vary", containsString("Authorization")));

        like(post, first)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.liked").value(true))
                .andExpect(jsonPath("$.data.likes").value(1));

        getStatus(post, firstToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.liked").value(true))
                .andExpect(jsonPath("$.data.likes").value(1));

        getStatus(post, readerToken(second))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.liked").value(false))
                .andExpect(jsonPath("$.data.likes").value(1));

        String otherDeviceToken = readerToken(first);
        assertThat(otherDeviceToken).isNotEqualTo(firstToken);
        getStatus(post, otherDeviceToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.liked").value(true))
                .andExpect(jsonPath("$.data.likes").value(1));

        like(post, first)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.liked").value(false))
                .andExpect(jsonPath("$.data.likes").value(0));
        getStatus(post, firstToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.liked").value(false))
                .andExpect(jsonPath("$.data.likes").value(0));
    }

    @Test
    void getStatusUnknownUnpublishedOrDeletedPostReturns404() throws Exception {
        Post unpublished = TestData.post(postMapper, postTagMapper, "unpublished", false);
        Post deleted = TestData.post(postMapper, postTagMapper, "deleted", true);
        postMapper.deleteById(deleted.getId());
        String token = readerToken(insertReader());

        for (String postId : new String[]{String.valueOf(unpublished.getId()), "123456",
                String.valueOf(deleted.getId())}) {
            getStatus(postId, token)
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.code").value(3000))
                    .andExpect(jsonPath("$.message").value("文章不存在"));
        }
    }

    @Test
    void missingTokenReturnsUnauthorized() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "liked", true);

        mockMvc.perform(post("/api/posts/" + post.getId() + "/like"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));
    }

    @Test
    void unknownOrUnpublishedPostReturns404() throws Exception {
        Post unpublished = TestData.post(postMapper, postTagMapper, "unpublished", false);
        long userId = insertReader();

        like(unpublished, userId)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000));
        like("123456", userId)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000));
    }

    private ResultActions getStatus(Post post, String token) throws Exception {
        return getStatus(String.valueOf(post.getId()), token);
    }

    private ResultActions getStatus(String postId, String token) throws Exception {
        return mockMvc.perform(get("/api/posts/" + postId + "/like")
                .header("Authorization", "Bearer " + token));
    }

    private ResultActions like(Post post, long userId) throws Exception {
        return like(String.valueOf(post.getId()), userId);
    }

    private ResultActions like(String postId, long userId) throws Exception {
        return mockMvc.perform(post("/api/posts/" + postId + "/like")
                .header("Authorization", "Bearer " + readerToken(userId)));
    }

    private long insertSecondReader() {
        long second = 8002L;
        jdbcTemplate.update("INSERT INTO user (id, username, nickname, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                second, "test-reader-2", "测试读者二", "reader2@test.com", passwordEncoder.encode("reader-password"), java.time.LocalDateTime.now());
        return second;
    }
}
