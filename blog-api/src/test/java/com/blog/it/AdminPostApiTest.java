package com.blog.it;

import com.jayway.jsonpath.JsonPath;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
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
    void savingDraftRefreshesPostUpdatedAt() throws Exception {
        String id = createPost();
        jdbcTemplate.update("UPDATE post SET updated_at = ? WHERE id = ?",
                LocalDateTime.of(2020, 1, 1, 0, 0), Long.valueOf(id));

        saveDraft(id, draft("新标题", "new-title", "正文", ""));

        LocalDateTime updatedAt = jdbcTemplate.queryForObject(
                "SELECT updated_at FROM post WHERE id = ?", LocalDateTime.class, Long.valueOf(id));
        assertThat(updatedAt).isAfter(LocalDateTime.of(2020, 1, 1, 0, 0));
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

        expectStateFilter("PUBLISHED", 1, id);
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
        long userId = insertReader();
        mockMvc.perform(postLike(id, userId));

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
    void unpublishedDraftOnSecondPageIsFoundByStateFilter() throws Exception {
        String draft = createPost();
        setUpdatedAt(draft, LocalDateTime.of(2020, 1, 1, 0, 0));
        String published = createPost();
        saveDraft(published, draft("已发布", "second-page", "正文", ""));
        publish(published);
        setUpdatedAt(published, LocalDateTime.of(2021, 1, 1, 0, 0));

        // 无筛选时唯一的草稿排在第二页
        adminRequest(HttpMethod.GET, "/api/admin/posts?page=2&size=1", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(2))
                .andExpect(jsonPath("$.data.list.length()").value(1))
                .andExpect(jsonPath("$.data.list[0].id").value(draft));

        adminRequest(HttpMethod.GET, "/api/admin/posts?page=1&size=10&state=UNPUBLISHED", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.list.length()").value(1))
                .andExpect(jsonPath("$.data.list[0].id").value(draft));
    }

    @Test
    void stateFilterTracksTagOnlyChangesAndRestores() throws Exception {
        String id = createPost();
        saveDraft(id, draft("标签文章", "", "正文", "Java, Spring"));
        publish(id);
        // 空地址名发布后使用文章编号，工作副本仍为空，应视为已发布且一致
        expectStateFilter("PUBLISHED", 1, id);
        expectStateFilter("PUBLISHED_WITH_CHANGES", 0);

        // 只重排标签不算修改
        saveDraft(id, draft("标签文章", "", "正文", "Spring, Java"));
        expectStateFilter("PUBLISHED", 1, id);
        expectStateFilter("PUBLISHED_WITH_CHANGES", 0);

        // 只改标签，进入有未发布的修改
        saveDraft(id, draft("标签文章", "", "正文", "Java, Redis"));
        expectStateFilter("PUBLISHED", 0);
        expectStateFilter("PUBLISHED_WITH_CHANGES", 1, id);

        // 还原后回到已发布
        saveDraft(id, draft("标签文章", "", "正文", "Spring, Java"));
        expectStateFilter("PUBLISHED", 1, id);
        expectStateFilter("PUBLISHED_WITH_CHANGES", 0);
    }

    @Test
    void stateFilterReturnsZeroTotalWhenNothingMatches() throws Exception {
        createPost();

        expectStateFilter("PUBLISHED", 0);
        expectStateFilter("PUBLISHED_WITH_CHANGES", 0);
    }

    @Test
    void stateFilterPaginatesLastPageAndOutOfRangeWithAccurateTotal() throws Exception {
        List<String> changed = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            String id = createPost();
            saveDraft(id, draft("已发布" + i, "changed-" + i, "第一版" + i, ""));
            publish(id);
            saveDraft(id, draft("已发布" + i, "changed-" + i, "第二版" + i, ""));
            changed.add(id);
        }
        List<String> clean = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            String id = createPost();
            saveDraft(id, draft("已发布" + i, "clean-" + i, "正文" + i, ""));
            publish(id);
            clean.add(id);
        }
        setUpdatedAt(changed.get(0), LocalDateTime.of(2024, 3, 1, 0, 0));
        setUpdatedAt(changed.get(1), LocalDateTime.of(2024, 2, 1, 0, 0));
        setUpdatedAt(changed.get(2), LocalDateTime.of(2024, 1, 1, 0, 0));
        setUpdatedAt(clean.get(0), LocalDateTime.of(2024, 1, 2, 0, 0));
        setUpdatedAt(clean.get(1), LocalDateTime.of(2024, 1, 3, 0, 0));

        expectStateFilter("PUBLISHED", 2, clean.get(1), clean.get(0));
        expectStateFilter("PUBLISHED_WITH_CHANGES", 3, changed.get(0), changed.get(1), changed.get(2));

        adminRequest(HttpMethod.GET, "/api/admin/posts?page=1&size=2&state=PUBLISHED_WITH_CHANGES", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(3))
                .andExpect(jsonPath("$.data.list.length()").value(2))
                .andExpect(jsonPath("$.data.list[0].id").value(changed.get(0)))
                .andExpect(jsonPath("$.data.list[1].id").value(changed.get(1)));
        adminRequest(HttpMethod.GET, "/api/admin/posts?page=2&size=2&state=PUBLISHED_WITH_CHANGES", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(3))
                .andExpect(jsonPath("$.data.list.length()").value(1))
                .andExpect(jsonPath("$.data.list[0].id").value(changed.get(2)));
        adminRequest(HttpMethod.GET, "/api/admin/posts?page=3&size=2&state=PUBLISHED_WITH_CHANGES", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(3))
                .andExpect(jsonPath("$.data.list").isEmpty());
    }

    @Test
    void stateFilterValidatesStateAndKeepsLegacyListCalls() throws Exception {
        createPost();
        String published = createPost();
        saveDraft(published, draft("已发布", "legacy-state", "正文", ""));
        publish(published);

        for (String path : List.of(
                "/api/admin/posts",
                "/api/admin/posts?page=1&size=10",
                "/api/admin/posts?page=1&size=10&state=")) {
            adminRequest(HttpMethod.GET, path, null)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.total").value(2));
        }
        mockMvc.perform(get("/api/admin/posts")
                        .param("page", "1")
                        .param("size", "10")
                        .param("state", " ")
                        .header("Authorization", "Bearer " + adminToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(2));

        for (String state : List.of("PUBLISHD", "published", "UNKNOWN")) {
            adminRequest(HttpMethod.GET, "/api/admin/posts?state=" + state, null)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value(1000));
        }
        adminRequest(HttpMethod.GET, "/api/admin/posts?page=0&size=10&state=UNPUBLISHED", null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        adminRequest(HttpMethod.GET, "/api/admin/posts?page=1&size=101&state=UNPUBLISHED", null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
    }

    @Test
    void stateFilterSortsByUpdatedAtThenIdStably() throws Exception {
        String older = createPost();
        String sameTimeA = createPost();
        String sameTimeB = createPost();
        LocalDateTime sameTime = LocalDateTime.of(2022, 1, 1, 0, 0);
        setUpdatedAt(older, sameTime.minusDays(1));
        setUpdatedAt(sameTimeA, sameTime);
        setUpdatedAt(sameTimeB, sameTime);

        List<String> expectedUnpublished = new ArrayList<>(List.of(sameTimeA, sameTimeB));
        expectedUnpublished.sort(Comparator.comparingLong((String value) -> Long.parseLong(value)).reversed());
        expectedUnpublished.add(older);
        adminRequest(HttpMethod.GET, "/api/admin/posts?page=1&size=10&state=UNPUBLISHED", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.list[*].id").value(expectedUnpublished));

        String changedA = createPost();
        String changedB = createPost();
        for (String id : List.of(changedA, changedB)) {
            String slug = "sort-" + id;
            saveDraft(id, draft("排序", slug, "第一版", ""));
            publish(id);
            saveDraft(id, draft("排序", slug, "第二版", ""));
            setUpdatedAt(id, LocalDateTime.of(2023, 1, 1, 0, 0));
        }
        List<String> expectedChanged = new ArrayList<>(List.of(changedA, changedB));
        expectedChanged.sort(Comparator.comparingLong((String value) -> Long.parseLong(value)).reversed());
        adminRequest(HttpMethod.GET, "/api/admin/posts?page=1&size=10&state=PUBLISHED_WITH_CHANGES", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(2))
                .andExpect(jsonPath("$.data.list[*].id").value(expectedChanged));
    }

    @Test
    void stateMatchesExactContentAndRefreshesWhenPublishedTagIsRemoved() throws Exception {
        String id = createPost();
        saveDraft(id, draft("精确", "exact", "Abc", "Java"));
        publish(id);
        saveDraft(id, draft("精确", "exact", "ABC", "Java"));
        expectStateFilter("PUBLISHED_WITH_CHANGES", 1, id);
        saveDraft(id, draft("精确 ", "exact", "Abc", "Java"));
        expectStateFilter("PUBLISHED_WITH_CHANGES", 1, id);
        saveDraft(id, draft("精确", "exact", "Abc", ""));
        expectStateFilter("PUBLISHED_WITH_CHANGES", 1, id);
        Long tagId = jdbcTemplate.queryForObject("SELECT id FROM tag WHERE name = 'Java'", Long.class);
        adminRequest(HttpMethod.DELETE, "/api/admin/tags/" + tagId, null).andExpect(status().isOk());
        expectStateFilter("PUBLISHED", 1, id);
    }

    private void expectStateFilter(String state, long total, String... ids) throws Exception {
        ResultActions actions = adminRequest(HttpMethod.GET,
                "/api/admin/posts?page=1&size=10&state=" + state, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(total));
        if (ids.length == 0) {
            actions.andExpect(jsonPath("$.data.list").isEmpty());
            return;
        }
        actions.andExpect(jsonPath("$.data.list.length()").value(ids.length));
        for (int i = 0; i < ids.length; i++) {
            actions.andExpect(jsonPath("$.data.list[" + i + "].id").value(ids[i]));
        }
    }

    private void setUpdatedAt(String id, LocalDateTime updatedAt) {
        jdbcTemplate.update("UPDATE post SET updated_at = ? WHERE id = ?", updatedAt, Long.valueOf(id));
    }

    private void publish(String id) throws Exception {
        adminRequest(HttpMethod.POST, "/api/admin/posts/" + id + "/publish", null)
                .andExpect(status().isOk());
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

    private MockHttpServletRequestBuilder postLike(String id, long userId) {
        return post("/api/posts/" + id + "/like")
                .header("Authorization", "Bearer " + readerToken(userId));
    }
}
