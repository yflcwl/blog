package com.blog.it;

import com.blog.data.entity.Comment;
import com.blog.data.mapper.CommentMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.instanceOf;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 后台评论管理：分页筛选、失效文章标记、隐藏恢复、权限和参数校验。 */
class AdminCommentApiTest extends IntegrationTestBase {

    @Autowired
    CommentMapper commentMapper;

    @Test
    void adminListPaginatesAndSortsByCreatedAtDescIdDesc() throws Exception {
        String postId = createPost("评论文章", "comment-post", true);
        long userId = insertReader();
        Long post = Long.valueOf(postId);
        insertComment(101L, post, userId, "评论一", LocalDateTime.of(2026, 2, 1, 9, 0), true);
        insertComment(102L, post, userId, "评论二", LocalDateTime.of(2026, 2, 1, 10, 0), true);
        insertComment(103L, post, userId, "评论三", LocalDateTime.of(2026, 2, 1, 10, 0), true);
        insertComment(104L, post, userId, "评论四", LocalDateTime.of(2026, 2, 1, 11, 0), true);
        insertComment(105L, post, userId, "评论五", LocalDateTime.of(2026, 2, 1, 11, 0), true);

        adminRequest(HttpMethod.GET, "/api/admin/comments?page=1&size=2", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.page").value(1))
                .andExpect(jsonPath("$.data.size").value(2))
                .andExpect(jsonPath("$.data.total").value(5))
                .andExpect(jsonPath("$.data.list.length()").value(2))
                .andExpect(jsonPath("$.data.list[0].id").value("105"))
                .andExpect(jsonPath("$.data.list[0].id").value(instanceOf(String.class)))
                .andExpect(jsonPath("$.data.list[0].postId").value(postId))
                .andExpect(jsonPath("$.data.list[0].postId").value(instanceOf(String.class)))
                .andExpect(jsonPath("$.data.list[0].postTitle").value("评论文章"))
                .andExpect(jsonPath("$.data.list[0].postSlug").value("comment-post"))
                .andExpect(jsonPath("$.data.list[0].nickname").value("测试读者"))
                .andExpect(jsonPath("$.data.list[0].content").value("评论五"))
                .andExpect(jsonPath("$.data.list[0].createdAt").exists())
                .andExpect(jsonPath("$.data.list[0].visible").value(true))
                .andExpect(jsonPath("$.data.list[0].postReadable").value(true))
                .andExpect(jsonPath("$.data.list[1].id").value("104"));

        adminRequest(HttpMethod.GET, "/api/admin/comments?page=2&size=2", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(5))
                .andExpect(jsonPath("$.data.list[0].id").value("103"))
                .andExpect(jsonPath("$.data.list[1].id").value("102"));

        adminRequest(HttpMethod.GET, "/api/admin/comments?page=3&size=2", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(5))
                .andExpect(jsonPath("$.data.list.length()").value(1))
                .andExpect(jsonPath("$.data.list[0].id").value("101"));
    }

    @Test
    void adminListFiltersBeforePagination() throws Exception {
        String postA = createPost("文章甲", "post-a", true);
        String postB = createPost("文章乙", "post-b", true);
        long userId = insertReader();
        Long idA = Long.valueOf(postA);
        Long idB = Long.valueOf(postB);
        insertComment(201L, idA, userId, "甲可见一", LocalDateTime.of(2026, 2, 1, 9, 0), true);
        insertComment(202L, idA, userId, "甲隐藏一", LocalDateTime.of(2026, 2, 1, 10, 0), false);
        insertComment(203L, idA, userId, "甲可见二", LocalDateTime.of(2026, 2, 1, 11, 0), true);
        insertComment(204L, idA, userId, "甲隐藏二", LocalDateTime.of(2026, 2, 1, 12, 0), false);
        insertComment(205L, idA, userId, "甲可见三", LocalDateTime.of(2026, 2, 1, 13, 0), true);
        insertComment(206L, idB, userId, "乙可见", LocalDateTime.of(2026, 2, 1, 14, 0), true);

        // 先按 visible 过滤再分页：total 只统计隐藏评论，而不是全部 6 条
        adminRequest(HttpMethod.GET, "/api/admin/comments?visible=false&page=1&size=1", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(2))
                .andExpect(jsonPath("$.data.list.length()").value(1))
                .andExpect(jsonPath("$.data.list[0].id").value("204"))
                .andExpect(jsonPath("$.data.list[0].visible").value(false));
        adminRequest(HttpMethod.GET, "/api/admin/comments?visible=false&page=2&size=1", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(2))
                .andExpect(jsonPath("$.data.list.length()").value(1))
                .andExpect(jsonPath("$.data.list[0].id").value("202"));

        adminRequest(HttpMethod.GET, "/api/admin/comments?postId=" + postA + "&visible=true&page=1&size=2", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(3))
                .andExpect(jsonPath("$.data.list.length()").value(2))
                .andExpect(jsonPath("$.data.list[0].id").value("205"))
                .andExpect(jsonPath("$.data.list[1].id").value("203"))
                .andExpect(jsonPath("$.data.list[0].visible").value(true));
        adminRequest(HttpMethod.GET, "/api/admin/comments?postId=" + postA + "&visible=true&page=2&size=2", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(3))
                .andExpect(jsonPath("$.data.list.length()").value(1))
                .andExpect(jsonPath("$.data.list[0].id").value("201"));

        adminRequest(HttpMethod.GET, "/api/admin/comments?postId=" + postB, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.list[0].id").value("206"))
                .andExpect(jsonPath("$.data.list[0].postTitle").value("文章乙"));
    }

    @Test
    void adminListHandlesUnpublishedDeletedAndMissingPostsWithoutPublicLinks() throws Exception {
        insertReader();
        String unpublished = createPost("初始标题", "draft-slug", false);
        saveDraft(unpublished, "草稿标题", "draft-slug", "# 草稿");
        Long unpublishedId = Long.valueOf(unpublished);
        insertComment(301L, unpublishedId, 8001L, "未发布文章评论", LocalDateTime.of(2026, 2, 1, 9, 0), true);

        String deleted = createPost("将删除文章", "deleted-slug", true);
        Long deletedId = Long.valueOf(deleted);
        insertComment(302L, deletedId, 8001L, "已删除文章评论", LocalDateTime.of(2026, 2, 1, 10, 0), true);
        adminRequest(HttpMethod.DELETE, "/api/admin/posts/" + deleted, null)
                .andExpect(status().isOk());

        String published = createPost("发布标题", "published-slug", true);
        saveDraft(published, "草稿修改标题", "published-draft-slug", "# 修改稿");
        Long publishedId = Long.valueOf(published);
        insertComment(303L, publishedId, 8001L, "已发布文章评论", LocalDateTime.of(2026, 2, 1, 11, 0), true);

        long missingId = 987654321012345L;
        insertComment(304L, missingId, 8001L, "缺失文章评论", LocalDateTime.of(2026, 2, 1, 12, 0), true);

        // 未发布：用草稿标题，postReadable=false，postSlug=null
        adminRequest(HttpMethod.GET, "/api/admin/comments?postId=" + unpublished, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.list[0].postTitle").value("草稿标题"))
                .andExpect(jsonPath("$.data.list[0].postSlug").value(nullValue()))
                .andExpect(jsonPath("$.data.list[0].postReadable").value(false));

        // 已发布后修改草稿：仍用发布标题和发布地址名
        adminRequest(HttpMethod.GET, "/api/admin/comments?postId=" + published, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.list[0].postTitle").value("发布标题"))
                .andExpect(jsonPath("$.data.list[0].postSlug").value("published-slug"))
                .andExpect(jsonPath("$.data.list[0].postReadable").value(true));

        // 逻辑删除：后台仍能列出，但不可公开、不返回失效地址
        adminRequest(HttpMethod.GET, "/api/admin/comments?postId=" + deleted, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.list[0].postTitle").value("文章已删除"))
                .andExpect(jsonPath("$.data.list[0].postSlug").value(nullValue()))
                .andExpect(jsonPath("$.data.list[0].postReadable").value(false));

        // 文章记录不存在：同样保留评论并可后台查看
        adminRequest(HttpMethod.GET, "/api/admin/comments?postId=" + missingId, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.list[0].postId").value(String.valueOf(missingId)))
                .andExpect(jsonPath("$.data.list[0].postTitle").value("文章不存在"))
                .andExpect(jsonPath("$.data.list[0].postSlug").value(nullValue()))
                .andExpect(jsonPath("$.data.list[0].postReadable").value(false));

        adminRequest(HttpMethod.GET, "/api/admin/comments?size=20", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(4))
                .andExpect(jsonPath("$.data.list.length()").value(4));

        // 未发布文章的评论可隐藏/恢复，但公开接口始终 404
        adminRequest(HttpMethod.PUT, "/api/admin/comments/301/visibility", Map.of("visible", false))
                .andExpect(status().isOk());
        adminRequest(HttpMethod.GET, "/api/admin/comments?postId=" + unpublished, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.list[0].visible").value(false))
                .andExpect(jsonPath("$.data.list[0].postReadable").value(false))
                .andExpect(jsonPath("$.data.list[0].postSlug").value(nullValue()));
        adminRequest(HttpMethod.PUT, "/api/admin/comments/301/visibility", Map.of("visible", true))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/posts/" + unpublished + "/comments"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("文章不存在"));

        // 已删除文章的评论可隐藏/恢复，但恢复不会让文章重新可读
        adminRequest(HttpMethod.PUT, "/api/admin/comments/302/visibility", Map.of("visible", false))
                .andExpect(status().isOk());
        adminRequest(HttpMethod.GET, "/api/admin/comments?postId=" + deleted, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.list[0].visible").value(false))
                .andExpect(jsonPath("$.data.list[0].postReadable").value(false))
                .andExpect(jsonPath("$.data.list[0].postSlug").value(nullValue()));
        adminRequest(HttpMethod.PUT, "/api/admin/comments/302/visibility", Map.of("visible", true))
                .andExpect(status().isOk());
        adminRequest(HttpMethod.GET, "/api/admin/comments?postId=" + deleted, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.list[0].visible").value(true))
                .andExpect(jsonPath("$.data.list[0].postReadable").value(false));
        mockMvc.perform(get("/api/posts/" + deleted + "/comments"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("文章不存在"));
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM comment WHERE post_id = ?", Integer.class, deletedId)).isEqualTo(1);

        // 文章记录不存在的评论也可隐藏/恢复
        adminRequest(HttpMethod.PUT, "/api/admin/comments/304/visibility", Map.of("visible", false))
                .andExpect(status().isOk());
        adminRequest(HttpMethod.GET, "/api/admin/comments?postId=" + missingId, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.list[0].visible").value(false))
                .andExpect(jsonPath("$.data.list[0].postReadable").value(false));
        adminRequest(HttpMethod.PUT, "/api/admin/comments/304/visibility", Map.of("visible", true))
                .andExpect(status().isOk());
    }

    @Test
    void visibilityUpdateIsIdempotentValidatesInputAndHandlesStringIds() throws Exception {
        String postId = createPost("评论文章", "comment-target", true);
        insertReader();
        long largeCommentId = 9007199254740993L;
        insertComment(largeCommentId, Long.valueOf(postId), 8001L, "目标评论",
                LocalDateTime.of(2026, 2, 1, 9, 0), true);

        adminRequest(HttpMethod.PUT, "/api/admin/comments/" + largeCommentId + "/visibility",
                Map.of("visible", false))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data").value(nullValue()));
        adminRequest(HttpMethod.PUT, "/api/admin/comments/" + largeCommentId + "/visibility",
                Map.of("visible", false))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data").value(nullValue()));
        assertThat(jdbcTemplate.queryForObject(
                "SELECT visible FROM comment WHERE id = ?", Integer.class, largeCommentId)).isZero();

        adminRequest(HttpMethod.GET, "/api/admin/comments?postId=" + postId, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.list[0].id").value(String.valueOf(largeCommentId)))
                .andExpect(jsonPath("$.data.list[0].id").value(instanceOf(String.class)))
                .andExpect(jsonPath("$.data.list[0].visible").value(false));

        adminRequest(HttpMethod.PUT, "/api/admin/comments/" + largeCommentId + "/visibility",
                Map.of("visible", true))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(nullValue()));
        adminRequest(HttpMethod.PUT, "/api/admin/comments/" + largeCommentId + "/visibility",
                Map.of("visible", true))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(nullValue()));
        assertThat(jdbcTemplate.queryForObject(
                "SELECT visible FROM comment WHERE id = ?", Integer.class, largeCommentId)).isEqualTo(1);
        adminRequest(HttpMethod.GET, "/api/admin/comments?postId=" + postId, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.list[0].visible").value(true));

        adminRequest(HttpMethod.PUT, "/api/admin/comments/999999999999/visibility",
                Map.of("visible", false))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("评论不存在"));
        adminRequest(HttpMethod.PUT, "/api/admin/comments/not-a-number/visibility",
                Map.of("visible", false))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("评论不存在"));
        adminRequest(HttpMethod.PUT, "/api/admin/comments/999999999999999999999999/visibility",
                Map.of("visible", false))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("评论不存在"));

        String path = "/api/admin/comments/" + largeCommentId + "/visibility";
        adminRequest(HttpMethod.PUT, path, Map.of())
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        Map<String, Object> nullVisible = new LinkedHashMap<>();
        nullVisible.put("visible", null);
        adminRequest(HttpMethod.PUT, path, nullVisible)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        mockMvc.perform(put(path)
                        .header("Authorization", "Bearer " + adminToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
    }

    @Test
    void visibilityChangesOnlyTargetCommentAndKeepsPostReadable() throws Exception {
        String postId = createPost("评论文章", "public-comment-post", true);
        long userId = insertReader();
        Long id = Long.valueOf(postId);
        insertComment(401L, id, userId, "保留评论", LocalDateTime.of(2026, 2, 1, 9, 0), true);
        insertComment(402L, id, userId, "将隐藏评论", LocalDateTime.of(2026, 2, 1, 10, 0), true);

        mockMvc.perform(get("/api/posts/" + postId + "/comments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].content").value("保留评论"))
                .andExpect(jsonPath("$.data[1].content").value("将隐藏评论"));

        adminRequest(HttpMethod.PUT, "/api/admin/comments/402/visibility", Map.of("visible", false))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/posts/" + postId + "/comments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value("401"))
                .andExpect(jsonPath("$.data[0].content").value("保留评论"));
        mockMvc.perform(get("/api/posts/public-comment-post"))
                .andExpect(status().isOk());
        adminRequest(HttpMethod.GET, "/api/admin/comments?postId=" + postId, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(2))
                .andExpect(jsonPath("$.data.list[0].id").value("402"))
                .andExpect(jsonPath("$.data.list[0].visible").value(false))
                .andExpect(jsonPath("$.data.list[0].postReadable").value(true))
                .andExpect(jsonPath("$.data.list[1].id").value("401"))
                .andExpect(jsonPath("$.data.list[1].visible").value(true));

        adminRequest(HttpMethod.PUT, "/api/admin/comments/402/visibility", Map.of("visible", true))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/posts/" + postId + "/comments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].content").value("保留评论"))
                .andExpect(jsonPath("$.data[1].content").value("将隐藏评论"));
        mockMvc.perform(get("/api/posts/public-comment-post"))
                .andExpect(status().isOk());
    }

    @Test
    void adminListUsesCurrentNicknameAndFallsBackToReader() throws Exception {
        String postId = createPost("评论文章", "nickname-post", true);
        long userId = insertReader();
        Long id = Long.valueOf(postId);
        insertComment(501L, id, userId, "读者评论", LocalDateTime.of(2026, 2, 1, 9, 0), true);
        insertComment(502L, id, 9999L, "缺失用户评论", LocalDateTime.of(2026, 2, 1, 10, 0), true);
        insertComment(503L, id, userId, "改名后评论", LocalDateTime.of(2026, 2, 1, 11, 0), true);

        jdbcTemplate.update("UPDATE user SET nickname = ? WHERE id = ?", "新昵称", userId);
        adminRequest(HttpMethod.GET, "/api/admin/comments?postId=" + postId, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(3))
                .andExpect(jsonPath("$.data.list[0].id").value("503"))
                .andExpect(jsonPath("$.data.list[0].nickname").value("新昵称"))
                .andExpect(jsonPath("$.data.list[1].id").value("502"))
                .andExpect(jsonPath("$.data.list[1].nickname").value("读者"))
                .andExpect(jsonPath("$.data.list[2].id").value("501"))
                .andExpect(jsonPath("$.data.list[2].nickname").value("新昵称"));

        jdbcTemplate.update("UPDATE user SET nickname = ? WHERE id = ?", "", userId);
        adminRequest(HttpMethod.GET, "/api/admin/comments?postId=" + postId, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.list[0].nickname").value("读者"));
    }

    @Test
    void adminCommentEndpointsRequireAdminTokenAndValidateParameters() throws Exception {
        mockMvc.perform(get("/api/admin/comments"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));
        mockMvc.perform(put("/api/admin/comments/1/visibility")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"visible\":false}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));

        long userId = insertReader();
        String readerToken = readerToken(userId);
        mockMvc.perform(get("/api/admin/comments").header("Authorization", "Bearer " + readerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(2003));
        mockMvc.perform(put("/api/admin/comments/1/visibility")
                        .header("Authorization", "Bearer " + readerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"visible\":false}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(2003));

        adminRequest(HttpMethod.GET, "/api/admin/comments", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.page").value(1))
                .andExpect(jsonPath("$.data.size").value(10))
                .andExpect(jsonPath("$.data.total").value(0))
                .andExpect(jsonPath("$.data.list").isEmpty());

        String token = adminToken();
        for (String path : new String[]{
                "/api/admin/comments?page=0&size=10",
                "/api/admin/comments?page=1&size=0",
                "/api/admin/comments?page=1&size=101",
                "/api/admin/comments?page=abc&size=10",
                "/api/admin/comments?postId=abc",
                "/api/admin/comments?visible=maybe"
        }) {
            mockMvc.perform(get(path).header("Authorization", "Bearer " + token))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value(1000));
        }
    }

    private Comment insertComment(long id, Long postId, long userId, String content,
                                  LocalDateTime createdAt, boolean visible) {
        Comment comment = new Comment();
        comment.setId(id);
        comment.setPostId(postId);
        comment.setUserId(userId);
        comment.setContent(content);
        comment.setCreatedAt(createdAt);
        comment.setVisible(visible);
        commentMapper.insert(comment);
        return comment;
    }

    private String createPost(String title, String slug, boolean publish) throws Exception {
        String id = data(adminRequest(HttpMethod.POST, "/api/admin/posts", Map.of("title", title))
                .andExpect(status().isOk()), "id");
        saveDraft(id, title, slug, "# " + title);
        if (publish) {
            adminRequest(HttpMethod.POST, "/api/admin/posts/" + id + "/publish", null)
                    .andExpect(status().isOk());
        }
        return id;
    }

    private void saveDraft(String postId, String title, String slug, String contentMd) throws Exception {
        Map<String, Object> draft = new LinkedHashMap<>();
        draft.put("title", title);
        draft.put("slug", slug);
        draft.put("excerpt", "摘要 " + title);
        draft.put("contentMd", contentMd);
        draft.put("tags", "");
        draft.put("featured", false);
        adminRequest(HttpMethod.PUT, "/api/admin/posts/" + postId + "/draft", draft)
                .andExpect(status().isOk());
    }
}
