package com.blog.it;

import com.blog.data.entity.Category;
import com.blog.data.entity.Post;
import com.blog.data.entity.Tag;
import com.blog.data.mapper.CategoryMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import com.blog.data.mapper.TagMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 公开的文章接口：分页、筛选、详情。 */
class PostApiTest extends IntegrationTestBase {

    @Autowired MockMvc mockMvc;
    @Autowired PostMapper postMapper;
    @Autowired PostTagMapper postTagMapper;
    @Autowired CategoryMapper categoryMapper;
    @Autowired TagMapper tagMapper;

    @Test
    void listsOnlyPublishedPostsWithFeaturedFirst() throws Exception {
        Post newest = TestData.post(postMapper, postTagMapper, "newest", true);
        Post featured = TestData.post(postMapper, postTagMapper, "featured", true, true, "# 置顶", new Tag[0]);
        TestData.post(postMapper, postTagMapper, "unpublished", false);
        Post deleted = TestData.post(postMapper, postTagMapper, "deleted", true);
        postMapper.deleteById(deleted.getId());

        mockMvc.perform(get("/api/posts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.total").value(2))
                .andExpect(jsonPath("$.data.page").value(1))
                .andExpect(jsonPath("$.data.size").value(10))
                .andExpect(jsonPath("$.data.list[0].slug").value("featured"))
                .andExpect(jsonPath("$.data.list[0].featured").value(true))
                .andExpect(jsonPath("$.data.list[1].slug").value("newest"))
                .andExpect(jsonPath("$.data.list[0].title").value("标题 featured"))
                .andExpect(jsonPath("$.data.list[0].publishedAt").value(org.hamcrest.Matchers.startsWith("2026-01-01T10:")));
    }

    @Test
    void returnsEmptyListWhenPageIsOutOfRange() throws Exception {
        TestData.post(postMapper, postTagMapper, "only-post", true);

        mockMvc.perform(get("/api/posts").param("page", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.list").isEmpty())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.page").value(5));
    }

    @Test
    void filtersByCategorySlugAndByTagName() throws Exception {
        Category java = TestData.category(categoryMapper, "Java", "java", 0);
        Tag spring = TestData.tag(tagMapper, "Spring");
        Post javaPost = TestData.post(postMapper, postTagMapper, "java-post", true);
        javaPost.setCategoryId(java.getId());
        postMapper.updateById(javaPost);
        TestData.post(postMapper, postTagMapper, "spring-post", true, false, "# x", spring);
        TestData.post(postMapper, postTagMapper, "other-post", true);

        mockMvc.perform(get("/api/posts").param("category", "java"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.list[0].slug").value("java-post"))
                .andExpect(jsonPath("$.data.list[0].categoryName").value("Java"));

        mockMvc.perform(get("/api/posts").param("tag", "Spring"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.list[0].slug").value("spring-post"))
                .andExpect(jsonPath("$.data.list[0].tags[0]").value("Spring"));
    }

    @Test
    void rejectsInvalidPagingParameters() throws Exception {
        mockMvc.perform(get("/api/posts").param("page", "0")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        mockMvc.perform(get("/api/posts").param("page", "abc")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        mockMvc.perform(get("/api/posts").param("size", "101")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
    }

    @Test
    void returnsDetailWithPrevAndNextAndReadingTime() throws Exception {
        TestData.post(postMapper, postTagMapper, "oldest", true);
        Post middle = TestData.post(postMapper, postTagMapper, "middle", true, false,
                "# 标题\n\n" + "字".repeat(450), new Tag[0]);
        TestData.post(postMapper, postTagMapper, "newest", true);

        mockMvc.perform(get("/api/posts/middle"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.slug").value("middle"))
                .andExpect(jsonPath("$.data.contentHtml").value("<p>middle</p>"))
                .andExpect(jsonPath("$.data.readMinutes").value(2))
                .andExpect(jsonPath("$.data.prev.slug").value("oldest"))
                .andExpect(jsonPath("$.data.next.slug").value("newest"));
    }

    @Test
    void firstPostHasNoPrevAndLastPostHasNoNext() throws Exception {
        TestData.post(postMapper, postTagMapper, "oldest", true);
        TestData.post(postMapper, postTagMapper, "newest", true);

        mockMvc.perform(get("/api/posts/oldest"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.prev").isEmpty())
                .andExpect(jsonPath("$.data.next.slug").value("newest"));
        mockMvc.perform(get("/api/posts/newest"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.prev.slug").value("oldest"))
                .andExpect(jsonPath("$.data.next").isEmpty());
    }

    @Test
    void unknownOrUnpublishedSlugReturns404() throws Exception {
        TestData.post(postMapper, postTagMapper, "unpublished", false);

        mockMvc.perform(get("/api/posts/no-such-post"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000));
        mockMvc.perform(get("/api/posts/unpublished"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000));
    }

    @Test
    void serializesIdsAsString() throws Exception {
        TestData.post(postMapper, postTagMapper, "id-check", true);

        mockMvc.perform(get("/api/posts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.list[0].id").value(org.hamcrest.Matchers.instanceOf(String.class)));
    }
}
