package com.blog.it;

import com.blog.data.entity.Post;
import com.blog.data.entity.PostDraft;
import com.blog.data.entity.Tag;
import com.blog.data.mapper.PostDraftMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import com.blog.data.mapper.TagMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;

import java.time.LocalDateTime;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 后台标签管理接口：列表统计、新建、改名、删除、草稿同步与权限。 */
class AdminTagApiTest extends IntegrationTestBase {

    @Autowired TagMapper tagMapper;
    @Autowired PostMapper postMapper;
    @Autowired PostTagMapper postTagMapper;
    @Autowired PostDraftMapper postDraftMapper;

    @Test
    void listIncludesUnusedTagsAndCountsOnlyPublishedPosts() throws Exception {
        Tag alpha = TestData.tag(tagMapper, "alpha");
        Tag beta = TestData.tag(tagMapper, "beta");
        Tag zeta = TestData.tag(tagMapper, "zeta");

        TestData.post(postMapper, postTagMapper, "published-beta", true, false, "# beta", beta);
        TestData.post(postMapper, postTagMapper, "unpublished-alpha", false, false, "# alpha", alpha);
        Post deleted = TestData.post(postMapper, postTagMapper, "deleted-alpha", true, false, "# deleted", alpha);
        postMapper.deleteById(deleted.getId());

        adminRequest(HttpMethod.GET, "/api/admin/tags", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(3))
                .andExpect(jsonPath("$.data[0].id").value(String.valueOf(zeta.getId())))
                .andExpect(jsonPath("$.data[0].name").value("zeta"))
                .andExpect(jsonPath("$.data[0].count").value(0))
                .andExpect(jsonPath("$.data[1].id").value(String.valueOf(beta.getId())))
                .andExpect(jsonPath("$.data[1].name").value("beta"))
                .andExpect(jsonPath("$.data[1].count").value(1))
                .andExpect(jsonPath("$.data[2].id").value(String.valueOf(alpha.getId())))
                .andExpect(jsonPath("$.data[2].name").value("alpha"))
                .andExpect(jsonPath("$.data[2].count").value(0));
    }

    @Test
    void createTagValidatesNameAndDuplicates() throws Exception {
        String id = data(adminRequest(HttpMethod.POST, "/api/admin/tags", Map.of("name", "Java"))
                .andExpect(status().isOk()), "id");
        assertThat(id).isNotBlank();

        adminRequest(HttpMethod.GET, "/api/admin/tags", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value(id))
                .andExpect(jsonPath("$.data[0].name").value("Java"))
                .andExpect(jsonPath("$.data[0].count").value(0));

        adminRequest(HttpMethod.POST, "/api/admin/tags", Map.of("name", " Java "))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4000))
                .andExpect(jsonPath("$.message").value("标签已存在"));

        adminRequest(HttpMethod.POST, "/api/admin/tags", Map.of("name", "   "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000))
                .andExpect(jsonPath("$.message").value("请输入标签名称"));

        adminRequest(HttpMethod.POST, "/api/admin/tags", Map.of("name", "a".repeat(51)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000))
                .andExpect(jsonPath("$.message").value("标签名称不能超过 50 字"));

        adminRequest(HttpMethod.POST, "/api/admin/tags", Map.of("name", "b".repeat(50)))
                .andExpect(status().isOk());

        adminRequest(HttpMethod.GET, "/api/admin/tags", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].name").value("b".repeat(50)));
    }

    @Test
    void renameTagUpdatesNameAndDraftTags() throws Exception {
        Tag java = TestData.tag(tagMapper, "Java");
        Tag existing = TestData.tag(tagMapper, "Existing");
        TestData.post(postMapper, postTagMapper, "java-post", true, false, "# java", java);

        Post draftPost1 = TestData.post(postMapper, postTagMapper, "draft-1", false);
        Post draftPost2 = TestData.post(postMapper, postTagMapper, "draft-2", false);
        Post draftPost3 = TestData.post(postMapper, postTagMapper, "draft-3", false);
        Post draftPost4 = TestData.post(postMapper, postTagMapper, "draft-4", false);
        LocalDateTime baseTime = LocalDateTime.of(2026, 1, 1, 10, 0);
        PostDraft draft1 = insertDraft(draftPost1.getId(), "草稿一", "# 草稿一", "Java, Spring", baseTime);
        PostDraft draft2 = insertDraft(draftPost2.getId(), "草稿二", "# 草稿二", "java，Vue", baseTime.plusMinutes(1));
        PostDraft draft3 = insertDraft(draftPost3.getId(), "草稿三", "# 草稿三", "Other", baseTime.plusMinutes(2));
        PostDraft draft4 = insertDraft(draftPost4.getId(), "草稿四", "# 草稿四", "Java, java, Spring", baseTime.plusMinutes(3));

        adminRequest(HttpMethod.PUT, "/api/admin/tags/" + java.getId(), Map.of("name", "Java开发"))
                .andExpect(status().isOk());

        adminRequest(HttpMethod.GET, "/api/admin/tags", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].id").value(String.valueOf(existing.getId())))
                .andExpect(jsonPath("$.data[1].id").value(String.valueOf(java.getId())))
                .andExpect(jsonPath("$.data[1].name").value("Java开发"))
                .andExpect(jsonPath("$.data[1].count").value(1));

        mockMvc.perform(get("/api/posts/java-post"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tags.length()").value(1))
                .andExpect(jsonPath("$.data.tags[0]").value("Java开发"));

        assertDraftSynced(draft1, "Java开发, Spring");
        assertDraftSynced(draft2, "Java开发, Vue");
        assertDraftSynced(draft3, "Other");
        assertDraftSynced(draft4, "Java开发, Spring");

        adminRequest(HttpMethod.PUT, "/api/admin/tags/" + java.getId(), Map.of("name", "Existing"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4000))
                .andExpect(jsonPath("$.message").value("标签已存在"));
        assertThat(tagMapper.selectById(java.getId()).getName()).isEqualTo("Java开发");

        adminRequest(HttpMethod.PUT, "/api/admin/tags/" + java.getId(), Map.of("name", "Java开发"))
                .andExpect(status().isOk());
        adminRequest(HttpMethod.PUT, "/api/admin/tags/" + java.getId(), Map.of("name", "java开发"))
                .andExpect(status().isOk());
        assertThat(tagMapper.selectById(java.getId()).getName()).isEqualTo("java开发");

        adminRequest(HttpMethod.PUT, "/api/admin/tags/123456", Map.of("name", "任意名称"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("标签不存在"));
        adminRequest(HttpMethod.PUT, "/api/admin/tags/not-a-number", Map.of("name", "任意名称"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("标签不存在"));
    }

    @Test
    void deleteTagRemovesLinksAndDraftTagButKeepsPosts() throws Exception {
        Tag java = TestData.tag(tagMapper, "Java");
        Tag spring = TestData.tag(tagMapper, "Spring");
        Post publishedPost = TestData.post(postMapper, postTagMapper, "keep-post", true, false, "# 正文", java, spring);
        LocalDateTime updatedAt = LocalDateTime.of(2026, 1, 2, 10, 0);
        PostDraft draft = insertDraft(publishedPost.getId(), "待发布草稿", "# 草稿正文", "Java, Spring", updatedAt);

        adminRequest(HttpMethod.DELETE, "/api/admin/tags/" + java.getId(), null)
                .andExpect(status().isOk());

        assertThat(tagMapper.selectById(java.getId())).isNull();
        assertThat(tagMapper.selectById(spring.getId())).isNotNull();
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM post_tag WHERE tag_id = ?", Integer.class, java.getId())).isZero();
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM post_tag WHERE post_id = ? AND tag_id = ?",
                Integer.class, publishedPost.getId(), spring.getId())).isEqualTo(1);
        assertThat(postMapper.selectById(publishedPost.getId())).isNotNull();
        assertDraftSynced(draft, "Spring");

        mockMvc.perform(get("/api/posts/keep-post"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tags.length()").value(1))
                .andExpect(jsonPath("$.data.tags[0]").value("Spring"));

        adminRequest(HttpMethod.GET, "/api/admin/tags", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].name").value("Spring"))
                .andExpect(jsonPath("$.data[0].count").value(1));

        adminRequest(HttpMethod.DELETE, "/api/admin/tags/" + java.getId(), null)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("标签不存在"));
        adminRequest(HttpMethod.DELETE, "/api/admin/tags/oops", null)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("标签不存在"));
    }

    @Test
    void tagAdminEndpointsRequireAdminToken() throws Exception {
        mockMvc.perform(get("/api/admin/tags"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));
        mockMvc.perform(post("/api/admin/tags")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Java\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));

        long userId = insertReader();
        String token = readerToken(userId);
        mockMvc.perform(get("/api/admin/tags").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(2003));
        mockMvc.perform(post("/api/admin/tags")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Java\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(2003));
    }

    private PostDraft insertDraft(Long postId, String title, String contentMd, String tags, LocalDateTime updatedAt) {
        PostDraft draft = new PostDraft();
        draft.setPostId(postId);
        draft.setTitle(title);
        draft.setExcerpt("摘要 " + title);
        draft.setContentMd(contentMd);
        draft.setSlug("slug-" + postId);
        draft.setTags(tags);
        draft.setFeatured(false);
        draft.setUpdatedAt(updatedAt);
        postDraftMapper.insert(draft);
        return draft;
    }

    private void assertDraftSynced(PostDraft original, String expectedTags) {
        PostDraft saved = postDraftMapper.selectById(original.getPostId());
        assertThat(saved.getTags()).isEqualTo(expectedTags);
        assertThat(saved.getTitle()).isEqualTo(original.getTitle());
        assertThat(saved.getExcerpt()).isEqualTo(original.getExcerpt());
        assertThat(saved.getContentMd()).isEqualTo(original.getContentMd());
        assertThat(saved.getSlug()).isEqualTo(original.getSlug());
        assertThat(saved.getFeatured()).isEqualTo(original.getFeatured());
        assertThat(saved.getUpdatedAt()).isEqualTo(original.getUpdatedAt());
    }
}
