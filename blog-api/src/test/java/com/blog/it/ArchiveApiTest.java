package com.blog.it;

import com.blog.data.entity.Category;
import com.blog.data.entity.Post;
import com.blog.data.mapper.CategoryMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 公开的归档接口：按年、月分组。 */
class ArchiveApiTest extends IntegrationTestBase {

    @Autowired MockMvc mockMvc;
    @Autowired PostMapper postMapper;
    @Autowired PostTagMapper postTagMapper;
    @Autowired CategoryMapper categoryMapper;

    @Test
    void groupsPostsByYearThenMonthNewestFirst() throws Exception {
        Post old = publishAt("old", LocalDateTime.of(2025, 11, 3, 10, 0));
        Post early = publishAt("early", LocalDateTime.of(2026, 5, 2, 10, 0));
        Post late = publishAt("late", LocalDateTime.of(2026, 5, 20, 10, 0));
        Post newest = publishAt("newest", LocalDateTime.of(2026, 12, 1, 10, 0));
        TestData.post(postMapper, postTagMapper, "unpublished", false);

        mockMvc.perform(get("/api/archive"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data[0].year").value(2026))
                .andExpect(jsonPath("$.data[0].months[0].month").value(12))
                .andExpect(jsonPath("$.data[0].months[0].posts[0].slug").value("newest"))
                .andExpect(jsonPath("$.data[0].months[1].month").value(5))
                .andExpect(jsonPath("$.data[0].months[1].posts[0].slug").value(late.getSlug()))
                .andExpect(jsonPath("$.data[0].months[1].posts[0].id").value(late.getId().toString()))
                .andExpect(jsonPath("$.data[0].months[1].posts[0].publishedAt").value(org.hamcrest.Matchers.startsWith("2026-05-20T")))
                .andExpect(jsonPath("$.data[0].months[1].posts[1].slug").value("early"))
                .andExpect(jsonPath("$.data[1].year").value(2025))
                .andExpect(jsonPath("$.data[1].months[0].posts[0].slug").value(old.getSlug()));
    }

    @Test
    void postsIncludeCategoryNameAndPublishDate() throws Exception {
        Category category = TestData.category(categoryMapper, "Java", "java", 0);
        Post post = publishAt("with-category", LocalDateTime.of(2026, 3, 8, 10, 0));
        post.setCategoryId(category.getId());
        postMapper.updateById(post);

        mockMvc.perform(get("/api/archive"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].months[0].posts[0].categoryName").value("Java"))
                .andExpect(jsonPath("$.data[0].months[0].posts[0].publishedAt").value(org.hamcrest.Matchers.startsWith("2026-03-08T")));
    }

    @Test
    void returnsEmptyListWhenNoPostIsPublished() throws Exception {
        mockMvc.perform(get("/api/archive"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());
    }

    private Post publishAt(String slug, LocalDateTime publishedAt) {
        Post post = TestData.post(postMapper, postTagMapper, slug, true);
        post.setPublishedAt(publishedAt);
        postMapper.updateById(post);
        return post;
    }
}
