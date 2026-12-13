package com.blog.it;

import com.blog.data.entity.Post;
import com.blog.data.entity.Tag;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import com.blog.data.mapper.TagMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 公开的搜索接口：匹配标题、摘要、标签名。 */
class SearchApiTest extends IntegrationTestBase {

    @Autowired MockMvc mockMvc;
    @Autowired PostMapper postMapper;
    @Autowired PostTagMapper postTagMapper;
    @Autowired TagMapper tagMapper;

    @Test
    void matchesTitleExcerptAndTagName() throws Exception {
        Post byTitle = TestData.post(postMapper, postTagMapper, "title-post", true);
        byTitle.setTitle("并发编程入门");
        postMapper.updateById(byTitle);
        Post byExcerpt = TestData.post(postMapper, postTagMapper, "excerpt-post", true, false, "# x", new Tag[0]);
        byExcerpt.setExcerpt("谈谈并发编程的坑");
        postMapper.updateById(byExcerpt);
        Post byTag = TestData.post(postMapper, postTagMapper, "tag-post", true, false, "# y",
                TestData.tag(tagMapper, "并发编程"));

        mockMvc.perform(get("/api/search").param("q", "并发编程"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data[*].slug", contains(byTag.getSlug(), byExcerpt.getSlug(), byTitle.getSlug())));
    }

    @Test
    void blankOrTooLongKeywordReturnsEmptyList() throws Exception {
        TestData.post(postMapper, postTagMapper, "post", true);

        mockMvc.perform(get("/api/search").param("q", "   "))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());
        mockMvc.perform(get("/api/search"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());
        mockMvc.perform(get("/api/search").param("q", "字".repeat(51)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());
    }

    @Test
    void doesNotReturnUnpublishedPosts() throws Exception {
        TestData.post(postMapper, postTagMapper, "published", true);
        TestData.post(postMapper, postTagMapper, "unpublished", false);

        mockMvc.perform(get("/api/search").param("q", "post"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].slug", not(contains("unpublished"))));
    }
}
