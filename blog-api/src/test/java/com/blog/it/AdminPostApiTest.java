package com.blog.it;

import com.blog.data.entity.Category;
import com.jayway.jsonpath.JsonPath;
import com.blog.data.mapper.CategoryMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 后台的文章接口：新建、保存工作副本、发布、列表状态、删除。 */
class AdminPostApiTest extends IntegrationTestBase {

    @Autowired PostMapper postMapper;
    @Autowired PostTagMapper postTagMapper;
    @Autowired CategoryMapper categoryMapper;

    @Test
    void createSavePublishFlow() throws Exception {
        String id = data(adminRequest(HttpMethod.POST, "/api/admin/posts", Map.of("title", "未发布的新文章"))
                .andExpect(status().isOk()), "id");

        adminRequest(HttpMethod.GET, "/api/admin/posts/" + id + "/draft", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("未发布的新文章"));

        adminRequest(HttpMethod.PUT, "/api/admin/posts/" + id + "/draft", draft("第一篇", "first", "# 你好\n\n正文", "Java, Spring"))
                .andExpect(status().isOk());

        // 保存工作副本后读者还看不到这篇文章
        mockMvc.perform(get("/api/posts/first")).andExpect(status().isNotFound());

        adminRequest(HttpMethod.GET, "/api/admin/posts/" + id + "/draft", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("第一篇"))
                .andExpect(jsonPath("$.data.tags").value("Java, Spring"));

        adminRequest(HttpMethod.POST, "/api/admin/posts/" + id + "/publish", null)
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/posts/first"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("第一篇"))
                .andExpect(jsonPath("$.data.tags[0]").value("Java"))
                .andExpect(jsonPath("$.data.tags[1]").value("Spring"))
                .andExpect(jsonPath("$.data.contentHtml").value(containsString("<h1 id=\"h-1\">你好</h1>")));
    }

    @Test
    void listShowsThreeStates() throws Exception {
        String unpublished = createPost();
        String published = createPost();
        String changed = createPost();
        saveDraft(published, draft("已发布", "published", "正文", ""));
        adminRequest(HttpMethod.POST, "/api/admin/posts/" + published + "/publish", null).andExpect(status().isOk());
        saveDraft(changed, draft("待发布修改", "changed", "第一版", ""));
        adminRequest(HttpMethod.POST, "/api/admin/posts/" + changed + "/publish", null).andExpect(status().isOk());
        saveDraft(changed, draft("待发布修改", "changed", "第二版", ""));

        adminRequest(HttpMethod.GET, "/api/admin/posts", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(3))
                // 未发布的文章显示工作副本中的标题
                .andExpect(jsonPath("$.data.list[?(@.id == '" + unpublished + "')].state").value(org.hamcrest.Matchers.contains("UNPUBLISHED")))
                .andExpect(jsonPath("$.data.list[?(@.id == '" + unpublished + "')].title").value(org.hamcrest.Matchers.contains("未发布的新文章")))
                .andExpect(jsonPath("$.data.list[?(@.id == '" + published + "')].state").value(org.hamcrest.Matchers.contains("PUBLISHED")))
                .andExpect(jsonPath("$.data.list[?(@.id == '" + changed + "')].state").value(org.hamcrest.Matchers.contains("PUBLISHED_WITH_CHANGES")));
    }

    @Test
    void tagOrderDoesNotMakePublishedPostLookChanged() throws Exception {
        String id = createPost();
        // 保存顺序是 zeta 在前，查询标签时按名称排序是 alpha 在前
        saveDraft(id, draft("多标签", "tag-order", "正文", "zeta, alpha"));
        adminRequest(HttpMethod.POST, "/api/admin/posts/" + id + "/publish", null).andExpect(status().isOk());

        adminRequest(HttpMethod.GET, "/api/admin/posts", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.list[0].state").value("PUBLISHED"));
    }

    @Test
    void draftCanMarkPostAsFeatured() throws Exception {
        String id = createPost();
        Map<String, Object> draft = draft("置顶文章", "featured-post", "正文", "");
        draft.put("featured", true);
        saveDraft(id, draft);

        adminRequest(HttpMethod.GET, "/api/admin/posts/" + id + "/draft", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.featured").value(true));

        adminRequest(HttpMethod.POST, "/api/admin/posts/" + id + "/publish", null).andExpect(status().isOk());

        mockMvc.perform(get("/api/posts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.list[0].featured").value(true));
    }

    @Test
    void savingDraftDoesNotChangePublishedContent() throws Exception {
        String id = createPost();
        saveDraft(id, draft("原标题", "slug-draft", "原正文", ""));
        adminRequest(HttpMethod.POST, "/api/admin/posts/" + id + "/publish", null).andExpect(status().isOk());

        saveDraft(id, draft("改到一半的标题", "slug-draft", "改到一半的正文", ""));

        mockMvc.perform(get("/api/posts/slug-draft"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("原标题"));
    }

    @Test
    void republishReplacesContentKeepsPublishTimeAndDropsRemovedTags() throws Exception {
        String id = createPost();
        saveDraft(id, draft("标题", "republish", "第一版", "Java, Spring"));
        adminRequest(HttpMethod.POST, "/api/admin/posts/" + id + "/publish", null).andExpect(status().isOk());
        String publishedAt = mockMvc.perform(get("/api/posts/republish")).andReturn().getResponse().getContentAsString();

        saveDraft(id, draft("标题", "republish", "第二版", "Java"));
        adminRequest(HttpMethod.POST, "/api/admin/posts/" + id + "/publish", null).andExpect(status().isOk());

        String after = mockMvc.perform(get("/api/posts/republish"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.contentHtml").value(containsString("<p>第二版</p>")))
                .andExpect(jsonPath("$.data.tags.length()").value(1))
                .andExpect(jsonPath("$.data.tags[0]").value("Java"))
                .andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<String>read(after, "$.data.publishedAt"))
                .isEqualTo(JsonPath.read(publishedAt, "$.data.publishedAt"));
    }

    @Test
    void blankSlugFallsBackToPostId() throws Exception {
        String id = createPost();
        saveDraft(id, draft("没有地址名", "", "正文", ""));

        adminRequest(HttpMethod.POST, "/api/admin/posts/" + id + "/publish", null).andExpect(status().isOk());

        mockMvc.perform(get("/api/posts/" + id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("没有地址名"));
    }

    @Test
    void duplicateSlugIsRejected() throws Exception {
        String first = createPost();
        String second = createPost();
        saveDraft(first, draft("甲", "same-slug", "正文", ""));
        saveDraft(second, draft("乙", "same-slug", "正文", ""));
        adminRequest(HttpMethod.POST, "/api/admin/posts/" + first + "/publish", null).andExpect(status().isOk());

        adminRequest(HttpMethod.POST, "/api/admin/posts/" + second + "/publish", null)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4000));
    }

    @Test
    void invalidDraftAndUnknownPostAreRejected() throws Exception {
        String id = createPost();

        adminRequest(HttpMethod.PUT, "/api/admin/posts/" + id + "/draft", draft("字".repeat(201), "", "正文", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        adminRequest(HttpMethod.PUT, "/api/admin/posts/" + id + "/draft", draft("标题", "Bad Slug", "正文", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        adminRequest(HttpMethod.GET, "/api/admin/posts/123456/draft", null)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000));
        adminRequest(HttpMethod.POST, "/api/admin/posts/123456/publish", null)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000));
        adminRequest(HttpMethod.DELETE, "/api/admin/posts/123456", null)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000));
    }

    @Test
    void deleteRemovesPostFromPublicPagesAndAdminList() throws Exception {
        String id = createPost();
        saveDraft(id, draft("要删除", "to-delete", "正文", "Java"));
        adminRequest(HttpMethod.POST, "/api/admin/posts/" + id + "/publish", null).andExpect(status().isOk());
        mockMvc.perform(postLike(id));

        adminRequest(HttpMethod.DELETE, "/api/admin/posts/" + id, null).andExpect(status().isOk());

        mockMvc.perform(get("/api/posts/to-delete")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/archive"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());
        mockMvc.perform(get("/api/tags"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());
        adminRequest(HttpMethod.GET, "/api/admin/posts", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(0));
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM post_draft", Integer.class)).isZero();
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM post_like", Integer.class)).isZero();
    }

    @Test
    void draftWithCategoryPublishesCategory() throws Exception {
        Category category = TestData.category(categoryMapper, "Java", "java", 0);
        String id = createPost();
        Map<String, Object> draft = draft("带分类", "with-category", "正文", "");
        draft.put("categoryId", String.valueOf(category.getId()));

        saveDraft(id, draft);
        adminRequest(HttpMethod.POST, "/api/admin/posts/" + id + "/publish", null).andExpect(status().isOk());

        mockMvc.perform(get("/api/posts/with-category"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.categoryName").value("Java"));
    }

    private String createPost() throws Exception {
        return data(adminRequest(HttpMethod.POST, "/api/admin/posts", Map.of("title", "未发布的新文章"))
                .andExpect(status().isOk()), "id");
    }

    private void saveDraft(String id, Object draft) throws Exception {
        adminRequest(HttpMethod.PUT, "/api/admin/posts/" + id + "/draft", draft).andExpect(status().isOk());
    }

    private static Map<String, Object> draft(String title, String slug, String contentMd, String tags) {
        Map<String, Object> draft = new HashMap<>();
        draft.put("title", title);
        draft.put("slug", slug);
        draft.put("excerpt", "摘要");
        draft.put("contentMd", contentMd);
        draft.put("tags", tags);
        return draft;
    }

    private MockHttpServletRequestBuilder postLike(String id) {
        return post("/api/posts/" + id + "/like")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"clientId\":\"client-1\"}");
    }
}
