package com.blog.it;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.sql.Timestamp;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.instanceOf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 知识专栏：公开目录与详情、后台管理、章节状态、权限和 V11 迁移兼容性。 */
class SeriesApiTest extends IntegrationTestBase {

    @Test
    void createDefaultsToHiddenAndPublicRequiresReadableChapter() throws Exception {
        String published = createPost("第一章", "chapter-one", true);
        String unpublished = createPost("草稿章", "draft-only", false);

        // 省略 visible、sortOrder、postIds：默认隐藏、排序 0、空章节
        Map<String, Object> minimal = new LinkedHashMap<>();
        minimal.put("name", "空专栏");
        minimal.put("slug", "empty-series");
        String emptyId = createSeries(minimal);

        adminRequest(HttpMethod.GET, "/api/admin/series/" + emptyId, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.visible").value(false))
                .andExpect(jsonPath("$.data.sortOrder").value(0))
                .andExpect(jsonPath("$.data.postIds").isEmpty())
                .andExpect(jsonPath("$.data.chapters").isEmpty());
        adminRequest(HttpMethod.GET, "/api/admin/series", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.list[0].visible").value(false))
                .andExpect(jsonPath("$.data.list[0].chapterCount").value(0))
                .andExpect(jsonPath("$.data.list[0].readableCount").value(0));

        mockMvc.perform(get("/api/series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());
        mockMvc.perform(get("/api/series/empty-series"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("专栏不存在"));

        // 隐藏专栏即使有可读章节也不公开
        createSeries(request("隐藏专栏", "hidden-series", "简介", false, 5, List.of(published)));
        mockMvc.perform(get("/api/series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());
        mockMvc.perform(get("/api/series/hidden-series"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("专栏不存在"));

        // 公开但无可读章节拒绝：空章和仅未发布文章都拒绝
        adminRequest(HttpMethod.POST, "/api/admin/series",
                request("公开空专栏", "visible-empty", "", true, 0, List.of()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        adminRequest(HttpMethod.POST, "/api/admin/series",
                request("公开仅草稿", "visible-draft", "", true, 0, List.of(unpublished)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));

        adminRequest(HttpMethod.GET, "/api/admin/series", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(2));
    }

    @Test
    void publicListAndDetailReturnReadableChaptersInOrder() throws Exception {
        String p1 = createPost("第一章", "ch-1", true);
        String p2 = createPost("第二章", "ch-2", true);
        String p3 = createPost("第三章", "ch-3", true);
        String draft = createPost("未发布", "ch-draft", false);

        String high = createSeries(request("高阶专栏", "high-series", "高阶简介", true, 20, List.of(p2, p1)));
        String low = createSeries(request("基础专栏", "low-series", "基础简介", true, 5, List.of(p3, draft, p2)));
        String tie = createSeries(request("同序专栏", "tie-series", "", true, 20, List.of(p1)));

        mockMvc.perform(get("/api/series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.length()").value(3))
                .andExpect(jsonPath("$.data[0].id").value(low))
                .andExpect(jsonPath("$.data[0].id").value(instanceOf(String.class)))
                .andExpect(jsonPath("$.data[0].name").value("基础专栏"))
                .andExpect(jsonPath("$.data[0].slug").value("low-series"))
                .andExpect(jsonPath("$.data[0].intro").value("基础简介"))
                .andExpect(jsonPath("$.data[0].chapterCount").value(2))
                .andExpect(jsonPath("$.data[1].id").value(high))
                .andExpect(jsonPath("$.data[1].slug").value("high-series"))
                .andExpect(jsonPath("$.data[1].chapterCount").value(2))
                .andExpect(jsonPath("$.data[2].id").value(tie))
                .andExpect(jsonPath("$.data[2].slug").value("tie-series"));

        mockMvc.perform(get("/api/series/low-series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("基础专栏"))
                .andExpect(jsonPath("$.data.slug").value("low-series"))
                .andExpect(jsonPath("$.data.intro").value("基础简介"))
                .andExpect(jsonPath("$.data.chapterCount").value(2))
                .andExpect(jsonPath("$.data.chapters.length()").value(2))
                .andExpect(jsonPath("$.data.chapters[0].id").value(p3))
                .andExpect(jsonPath("$.data.chapters[0].id").value(instanceOf(String.class)))
                .andExpect(jsonPath("$.data.chapters[0].slug").value("ch-3"))
                .andExpect(jsonPath("$.data.chapters[0].title").value("第三章"))
                .andExpect(jsonPath("$.data.chapters[1].id").value(p2))
                .andExpect(jsonPath("$.data.chapters[1].slug").value("ch-2"))
                .andExpect(jsonPath("$.data.chapters[1].title").value("第二章"));

        // 后台分页：按 sortOrder、id 升序，批次统计总章数和可读章数
        adminRequest(HttpMethod.GET, "/api/admin/series?page=1&size=2", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.page").value(1))
                .andExpect(jsonPath("$.data.size").value(2))
                .andExpect(jsonPath("$.data.total").value(3))
                .andExpect(jsonPath("$.data.list.length()").value(2))
                .andExpect(jsonPath("$.data.list[0].id").value(low))
                .andExpect(jsonPath("$.data.list[0].visible").value(true))
                .andExpect(jsonPath("$.data.list[0].sortOrder").value(5))
                .andExpect(jsonPath("$.data.list[0].chapterCount").value(3))
                .andExpect(jsonPath("$.data.list[0].readableCount").value(2))
                .andExpect(jsonPath("$.data.list[1].id").value(high));
        adminRequest(HttpMethod.GET, "/api/admin/series?page=2&size=2", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(3))
                .andExpect(jsonPath("$.data.list.length()").value(1))
                .andExpect(jsonPath("$.data.list[0].id").value(tie));

        adminRequest(HttpMethod.GET, "/api/admin/series?page=0&size=10", null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        adminRequest(HttpMethod.GET, "/api/admin/series?page=1&size=101", null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
    }

    @Test
    void createValidatesInputAndDuplicateSlug() throws Exception {
        String p = createPost("文章", "input-post", true);

        String id = createSeries(request("  Java 并发  ", "  java-concurrency  ", "简介", false, null, List.of(p)));
        adminRequest(HttpMethod.GET, "/api/admin/series/" + id, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Java 并发"))
                .andExpect(jsonPath("$.data.slug").value("java-concurrency"))
                .andExpect(jsonPath("$.data.sortOrder").value(0));

        adminRequest(HttpMethod.POST, "/api/admin/series",
                request("另一个", " java-concurrency ", "", false, 0, List.of()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4000))
                .andExpect(jsonPath("$.message").value("专栏地址名已存在"));

        adminRequest(HttpMethod.POST, "/api/admin/series",
                request("   ", "blank-name", "", false, 0, List.of()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000))
                .andExpect(jsonPath("$.message").value("请输入专栏名称"));
        adminRequest(HttpMethod.POST, "/api/admin/series",
                request("名称", "   ", "", false, 0, List.of()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000))
                .andExpect(jsonPath("$.message").value("请输入专栏地址名"));
        adminRequest(HttpMethod.POST, "/api/admin/series",
                request("名".repeat(101), "too-long-name", "", false, 0, List.of()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        adminRequest(HttpMethod.POST, "/api/admin/series",
                request("名称", "a".repeat(121), "", false, 0, List.of()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        adminRequest(HttpMethod.POST, "/api/admin/series",
                request("名称", "too-long-intro", "介".repeat(501), false, 0, List.of()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));

        for (String badSlug : List.of(
                "Java-Concurrency", "java_concurrency", "java--concurrency",
                "-java", "java-", "java concurrency", "中文地址", "java.并发")) {
            adminRequest(HttpMethod.POST, "/api/admin/series",
                    request("名称", badSlug, "", false, 0, List.of()))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value(1000));
        }
    }

    @Test
    void createAndUpdateValidateChaptersAndPreserveOrderOnFailure() throws Exception {
        String p1 = createPost("一", "order-1", true);
        String p2 = createPost("二", "order-2", true);
        String p3 = createPost("三", "order-3", true);
        String deleted = createPost("四", "order-4", true);
        adminRequest(HttpMethod.DELETE, "/api/admin/posts/" + deleted, null).andExpect(status().isOk());

        adminRequest(HttpMethod.POST, "/api/admin/series",
                request("重复", "dup-create", "", false, 0, List.of(p1, p1)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        adminRequest(HttpMethod.POST, "/api/admin/series",
                request("不存在", "missing-create", "", false, 0, List.of("999999999999")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        adminRequest(HttpMethod.POST, "/api/admin/series",
                request("已删除", "deleted-create", "", false, 0, List.of(deleted)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        adminRequest(HttpMethod.POST, "/api/admin/series",
                request("非法编号", "invalid-id-create", "", false, 0, List.of("abc")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));

        String id = createSeries(request("顺序", "ordered", "", true, 1, List.of(p1, p2, p3)));
        adminRequest(HttpMethod.GET, "/api/admin/series/" + id, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.postIds.length()").value(3))
                .andExpect(jsonPath("$.data.postIds[0]").value(p1))
                .andExpect(jsonPath("$.data.postIds[0]").value(instanceOf(String.class)))
                .andExpect(jsonPath("$.data.postIds[1]").value(p2))
                .andExpect(jsonPath("$.data.postIds[2]").value(p3))
                .andExpect(jsonPath("$.data.chapters[0].id").value(p1))
                .andExpect(jsonPath("$.data.chapters[1].id").value(p2))
                .andExpect(jsonPath("$.data.chapters[2].id").value(p3));

        // 更新时重复、未加入的不存在/已删除文章都拒绝，且原顺序保持不变
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("顺序", "ordered", "", true, 1, List.of(p2, p2)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("顺序", "ordered", "", true, 1, List.of(p1, "999999999999")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("顺序", "ordered", "", true, 1, List.of(p1, deleted)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        adminRequest(HttpMethod.GET, "/api/admin/series/" + id, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.postIds[0]").value(p1))
                .andExpect(jsonPath("$.data.postIds[1]").value(p2))
                .andExpect(jsonPath("$.data.postIds[2]").value(p3));

        // 成功整体替换顺序
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("顺序", "ordered", "", true, 1, List.of(p3, p1, p2)))
                .andExpect(status().isOk());
        adminRequest(HttpMethod.GET, "/api/admin/series/" + id, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.postIds[0]").value(p3))
                .andExpect(jsonPath("$.data.postIds[1]").value(p1))
                .andExpect(jsonPath("$.data.postIds[2]").value(p2));
        mockMvc.perform(get("/api/series/ordered"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chapters[0].id").value(p3))
                .andExpect(jsonPath("$.data.chapters[1].id").value(p1))
                .andExpect(jsonPath("$.data.chapters[2].id").value(p2));

        // 省略 slug、postIds：slug 不变，章节保留，元数据更新
        Map<String, Object> partialMetadata = request("改名", null, "", true, 8, null);
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id, partialMetadata)
                .andExpect(status().isOk());
        adminRequest(HttpMethod.GET, "/api/admin/series/" + id, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("改名"))
                .andExpect(jsonPath("$.data.slug").value("ordered"))
                .andExpect(jsonPath("$.data.sortOrder").value(8))
                .andExpect(jsonPath("$.data.postIds[0]").value(p3))
                .andExpect(jsonPath("$.data.postIds[1]").value(p1))
                .andExpect(jsonPath("$.data.postIds[2]").value(p2));
    }

    @Test
    void updateSlugIsFixedAndHideKeepsChapters() throws Exception {
        String p1 = createPost("一", "fixed-1", true);
        String p2 = createPost("二", "fixed-2", true);

        String id = createSeries(request("固定", "fixed-series", "简介", true, 1, List.of(p1, p2)));

        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("固定", "other-series", "简介", true, 1, List.of(p1, p2)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        adminRequest(HttpMethod.GET, "/api/admin/series/" + id, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.slug").value("fixed-series"));
        mockMvc.perform(get("/api/series/fixed-series")).andExpect(status().isOk());
        mockMvc.perform(get("/api/series/other-series")).andExpect(status().isNotFound());

        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("固定改名", "fixed-series", "新简介", true, 2, List.of(p1, p2)))
                .andExpect(status().isOk());

        // 隐藏且 postIds 为 null：保留章节，公开列表和详情不可见
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("固定改名", "fixed-series", "新简介", false, 2, null))
                .andExpect(status().isOk());
        adminRequest(HttpMethod.GET, "/api/admin/series/" + id, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.visible").value(false))
                .andExpect(jsonPath("$.data.postIds[0]").value(p1))
                .andExpect(jsonPath("$.data.postIds[1]").value(p2));
        mockMvc.perform(get("/api/series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());
        mockMvc.perform(get("/api/series/fixed-series"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000));

        // 重新公开且 postIds 为 null：恢复原章节
        Map<String, Object> showWithoutSlug = request("固定改名", null, "新简介", true, 2, null);
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id, showWithoutSlug)
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].slug").value("fixed-series"));
        mockMvc.perform(get("/api/series/fixed-series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chapters[0].id").value(p1))
                .andExpect(jsonPath("$.data.chapters[1].id").value(p2));

        // 隐藏时提交完整数组也保留并更新顺序
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("固定改名", "fixed-series", "新简介", false, 2, List.of(p2, p1)))
                .andExpect(status().isOk());
        adminRequest(HttpMethod.GET, "/api/admin/series/" + id, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.postIds[0]").value(p2))
                .andExpect(jsonPath("$.data.postIds[1]").value(p1));
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("固定改名", "fixed-series", "新简介", true, 2, List.of(p2, p1)))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/series/fixed-series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chapters[0].id").value(p2))
                .andExpect(jsonPath("$.data.chapters[1].id").value(p1));

        // 隐藏可保存空章节，但公开必须至少一章可读
        String emptyId = createSeries(request("空章", "empty-save", "", false, 0, List.of(p1)));
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + emptyId,
                request("空章", "empty-save", "", false, 0, List.of()))
                .andExpect(status().isOk());
        adminRequest(HttpMethod.GET, "/api/admin/series/" + emptyId, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.postIds").isEmpty())
                .andExpect(jsonPath("$.data.chapters").isEmpty());
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + emptyId,
                request("空章", "empty-save", "", true, 0, List.of()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
    }

    @Test
    void publicReadsPublishedVersionAndDeletionUpdatesCatalog() throws Exception {
        String published = createPost("发布标题", "published-slug", true);
        // 发布后再改工作副本，不重新发布
        saveDraft(published, "草稿标题", "draft-slug", "改稿正文", "");
        String unpublished = createPost("未发布草稿标题", "unpublished-slug", false);

        String id = createSeries(request("版本专栏", "version-series", "简介", true, 1,
                List.of(published, unpublished)));

        mockMvc.perform(get("/api/series/version-series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chapterCount").value(1))
                .andExpect(jsonPath("$.data.chapters.length()").value(1))
                .andExpect(jsonPath("$.data.chapters[0].id").value(published))
                .andExpect(jsonPath("$.data.chapters[0].title").value("发布标题"))
                .andExpect(jsonPath("$.data.chapters[0].slug").value("published-slug"));
        adminRequest(HttpMethod.GET, "/api/admin/series/" + id, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chapters[0].state").value("PUBLISHED_WITH_CHANGES"))
                .andExpect(jsonPath("$.data.chapters[0].readable").value(true))
                .andExpect(jsonPath("$.data.chapters[0].title").value("发布标题"))
                .andExpect(jsonPath("$.data.chapters[0].slug").value("published-slug"))
                .andExpect(jsonPath("$.data.chapters[1].state").value("UNPUBLISHED"))
                .andExpect(jsonPath("$.data.chapters[1].readable").value(false))
                .andExpect(jsonPath("$.data.chapters[1].title").value("未发布草稿标题"));
        adminRequest(HttpMethod.GET, "/api/admin/series", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.list[0].chapterCount").value(2))
                .andExpect(jsonPath("$.data.list[0].readableCount").value(1));

        adminRequest(HttpMethod.DELETE, "/api/admin/posts/" + published, null).andExpect(status().isOk());

        mockMvc.perform(get("/api/series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());
        mockMvc.perform(get("/api/series/version-series"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("专栏不存在"));
        adminRequest(HttpMethod.GET, "/api/admin/series", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.list[0].chapterCount").value(2))
                .andExpect(jsonPath("$.data.list[0].readableCount").value(0));
        adminRequest(HttpMethod.GET, "/api/admin/series/" + id, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chapters[0].state").value("DELETED"))
                .andExpect(jsonPath("$.data.chapters[0].readable").value(false));

        // 后台仍可编辑并恢复公开
        String replacement = createPost("恢复章节", "recovered-slug", true);
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("版本专栏", "version-series", "简介", true, 1, List.of(replacement)))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].slug").value("version-series"))
                .andExpect(jsonPath("$.data[0].chapterCount").value(1));
        mockMvc.perform(get("/api/series/version-series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chapters.length()").value(1))
                .andExpect(jsonPath("$.data.chapters[0].id").value(replacement))
                .andExpect(jsonPath("$.data.chapters[0].title").value("恢复章节"));
    }

    @Test
    void deletingPostImmediatelyRemovesItFromPublicDirectoryAndCounts() throws Exception {
        String p1 = createPost("一", "delete-1", true);
        String p2 = createPost("二", "delete-2", true);
        String p3 = createPost("三", "delete-3", true);
        String id = createSeries(request("删除测试", "delete-series", "", true, 1, List.of(p1, p2, p3)));

        mockMvc.perform(get("/api/series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].chapterCount").value(3));
        mockMvc.perform(get("/api/series/delete-series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chapters.length()").value(3));

        adminRequest(HttpMethod.DELETE, "/api/admin/posts/" + p2, null).andExpect(status().isOk());

        mockMvc.perform(get("/api/series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].chapterCount").value(2));
        mockMvc.perform(get("/api/series/delete-series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chapterCount").value(2))
                .andExpect(jsonPath("$.data.chapters.length()").value(2))
                .andExpect(jsonPath("$.data.chapters[0].id").value(p1))
                .andExpect(jsonPath("$.data.chapters[1].id").value(p3));
        mockMvc.perform(get("/api/posts/delete-2")).andExpect(status().isNotFound());
        adminRequest(HttpMethod.GET, "/api/admin/series", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.list[0].chapterCount").value(3))
                .andExpect(jsonPath("$.data.list[0].readableCount").value(2));
        adminRequest(HttpMethod.GET, "/api/admin/series/" + id, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.postIds.length()").value(3))
                .andExpect(jsonPath("$.data.postIds[1]").value(p2))
                .andExpect(jsonPath("$.data.chapters[1].state").value("DELETED"))
                .andExpect(jsonPath("$.data.chapters[1].readable").value(false));

        adminRequest(HttpMethod.DELETE, "/api/admin/posts/" + p1, null).andExpect(status().isOk());
        adminRequest(HttpMethod.DELETE, "/api/admin/posts/" + p3, null).andExpect(status().isOk());

        mockMvc.perform(get("/api/series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());
        mockMvc.perform(get("/api/series/delete-series"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000));
        adminRequest(HttpMethod.GET, "/api/admin/series", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.list[0].chapterCount").value(3))
                .andExpect(jsonPath("$.data.list[0].readableCount").value(0));
    }

    @Test
    void adminDetailReportsAllStatesAndAllowsHistoricalInvalidLinksAcrossSeries() throws Exception {
        String published = createPost("已发布", "state-published", true);
        String changed = createPost("待修改", "state-changed", true);
        saveDraft(changed, "待修改新稿", "state-changed-draft", "新正文", "");
        String unpublished = createPost("未发布", "state-draft", false);
        String toDelete = createPost("将删除", "state-delete", true);
        String id = createSeries(request("状态专栏", "state-series", "", true, 1,
                List.of(published, changed, unpublished, toDelete)));

        adminRequest(HttpMethod.DELETE, "/api/admin/posts/" + toDelete, null).andExpect(status().isOk());

        // 直接插入一条指向不存在文章的历史关联，模拟历史失效数据
        long missingId = 987654321012345L;
        jdbcTemplate.update("INSERT INTO series_post (series_id, post_id, position) VALUES (?, ?, ?)",
                Long.valueOf(id), missingId, 4);

        adminRequest(HttpMethod.GET, "/api/admin/series/" + id, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.postIds.length()").value(5))
                .andExpect(jsonPath("$.data.chapters[0].state").value("PUBLISHED"))
                .andExpect(jsonPath("$.data.chapters[0].readable").value(true))
                .andExpect(jsonPath("$.data.chapters[1].state").value("PUBLISHED_WITH_CHANGES"))
                .andExpect(jsonPath("$.data.chapters[1].readable").value(true))
                .andExpect(jsonPath("$.data.chapters[1].title").value("待修改"))
                .andExpect(jsonPath("$.data.chapters[2].state").value("UNPUBLISHED"))
                .andExpect(jsonPath("$.data.chapters[2].readable").value(false))
                .andExpect(jsonPath("$.data.chapters[3].state").value("DELETED"))
                .andExpect(jsonPath("$.data.chapters[3].readable").value(false))
                .andExpect(jsonPath("$.data.chapters[4].id").value(String.valueOf(missingId)))
                .andExpect(jsonPath("$.data.chapters[4].state").value("MISSING"))
                .andExpect(jsonPath("$.data.chapters[4].readable").value(false));
        adminRequest(HttpMethod.GET, "/api/admin/series", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.list[0].chapterCount").value(5))
                .andExpect(jsonPath("$.data.list[0].readableCount").value(2));

        // 隐藏时保留历史失效关联允许
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("状态专栏", "state-series", "", false, 1,
                        List.of(published, changed, unpublished, toDelete, String.valueOf(missingId))))
                .andExpect(status().isOk());

        // 仅含不可读章节时公开拒绝，失败后原顺序与隐藏状态保持
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("状态专栏", "state-series", "", true, 1,
                        List.of(unpublished, toDelete, String.valueOf(missingId))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        adminRequest(HttpMethod.GET, "/api/admin/series/" + id, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.visible").value(false))
                .andExpect(jsonPath("$.data.postIds.length()").value(5))
                .andExpect(jsonPath("$.data.postIds[0]").value(published));

        // 含历史失效关联也能公开（只要至少一章可读），公开目录只输出可读章节
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("状态专栏", "state-series", "", true, 1,
                        List.of(published, changed, unpublished, toDelete, String.valueOf(missingId))))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/series/state-series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chapterCount").value(2))
                .andExpect(jsonPath("$.data.chapters.length()").value(2))
                .andExpect(jsonPath("$.data.chapters[0].id").value(published))
                .andExpect(jsonPath("$.data.chapters[1].id").value(changed));

        // 隐藏时 postIds=null 保留含失效关联的现有章节；只剩不可读时不能公开
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("状态专栏", "state-series", "", false, 1, null))
                .andExpect(status().isOk());
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("状态专栏", "state-series", "", false, 1,
                        List.of(unpublished, toDelete, String.valueOf(missingId))))
                .andExpect(status().isOk());
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("状态专栏", "state-series", "", false, 1, null))
                .andExpect(status().isOk());
        adminRequest(HttpMethod.GET, "/api/admin/series/" + id, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.postIds.length()").value(3))
                .andExpect(jsonPath("$.data.postIds[0]").value(unpublished));
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("状态专栏", "state-series", "", true, 1, null))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));

        // 历史失效关联可移出，并恢复公开
        adminRequest(HttpMethod.PUT, "/api/admin/series/" + id,
                request("状态专栏", "state-series", "", true, 1, List.of(published)))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/series/state-series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chapters.length()").value(1))
                .andExpect(jsonPath("$.data.chapters[0].id").value(published));

        // 同一文章可属于多个专栏，互不影响
        createSeries(request("第二专栏", "second-series", "", true, 2, List.of(published)));
        mockMvc.perform(get("/api/series/state-series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chapters[0].id").value(published));
        mockMvc.perform(get("/api/series/second-series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chapters.length()").value(1))
                .andExpect(jsonPath("$.data.chapters[0].id").value(published));
    }

    @Test
    void seriesAdminEndpointsRequireAdminToken() throws Exception {
        mockMvc.perform(get("/api/admin/series"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));
        mockMvc.perform(post("/api/admin/series")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"专栏\",\"slug\":\"guest-series\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));
        mockMvc.perform(put("/api/admin/series/123")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"专栏\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));
        mockMvc.perform(get("/api/admin/series/123"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));

        long userId = insertReader();
        String token = readerToken(userId);
        mockMvc.perform(get("/api/admin/series").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(2003));
        mockMvc.perform(post("/api/admin/series")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"专栏\",\"slug\":\"reader-series\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(2003));
        mockMvc.perform(put("/api/admin/series/123")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"专栏\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(2003));

        // 公开接口无需登录
        mockMvc.perform(get("/api/series"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0));
        mockMvc.perform(get("/api/series/no-such-series"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("专栏不存在"));

        adminRequest(HttpMethod.GET, "/api/admin/series/not-a-number", null)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("专栏不存在"));
        adminRequest(HttpMethod.PUT, "/api/admin/series/not-a-number",
                request("专栏", "any-slug", "", false, 0, null))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("专栏不存在"));
        adminRequest(HttpMethod.GET, "/api/admin/series/999999999999", null)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("专栏不存在"));
    }

    @Test
    void v11MigrationPreservesLegacyPostsAndTags() throws Exception {
        String schema = "blog_flyway_v10_series_upgrade";
        String jdbcUrl = MYSQL.getJdbcUrl();
        int queryIndex = jdbcUrl.indexOf('?');
        String baseUrl = queryIndex >= 0 ? jdbcUrl.substring(0, queryIndex) : jdbcUrl;
        String query = queryIndex >= 0 ? jdbcUrl.substring(queryIndex) : "";
        String schemaUrl = baseUrl.substring(0, baseUrl.lastIndexOf('/')) + "/" + schema + query;
        String rootUrl = MYSQL.getJdbcUrl();
        String rootPassword = MYSQL.getPassword();

        try (Connection root = DriverManager.getConnection(rootUrl, "root", rootPassword);
             Statement statement = root.createStatement()) {
            statement.execute("DROP DATABASE IF EXISTS " + schema);
            statement.execute("CREATE DATABASE " + schema + " CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
        }

        try {
            Flyway.configure()
                    .dataSource(schemaUrl, "root", rootPassword)
                    .locations("classpath:db/migration")
                    .target("10")
                    .load()
                    .migrate();

            Timestamp createdAt = Timestamp.valueOf("2026-12-18 10:00:00");
            try (Connection connection = DriverManager.getConnection(schemaUrl, "root", rootPassword);
                 PreparedStatement post = connection.prepareStatement("""
                         INSERT INTO post (id, slug, title, excerpt, content_md, content_html,
                                           featured, published_at, likes, created_at, updated_at, deleted)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                         """);
                 PreparedStatement draft = connection.prepareStatement("""
                         INSERT INTO post_draft (post_id, title, excerpt, content_md, slug, tags, featured, updated_at)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                         """);
                 PreparedStatement tag = connection.prepareStatement("INSERT INTO tag (id, name) VALUES (?, ?)");
                 PreparedStatement link = connection.prepareStatement(
                         "INSERT INTO post_tag (post_id, tag_id) VALUES (?, ?)")) {
                post.setLong(1, 7001L);
                post.setString(2, "legacy-slug");
                post.setString(3, "旧文章标题");
                post.setString(4, "旧摘要");
                post.setString(5, "# 旧正文");
                post.setString(6, "<h1>旧正文</h1>");
                post.setBoolean(7, true);
                post.setTimestamp(8, createdAt);
                post.setInt(9, 7);
                post.setTimestamp(10, createdAt);
                post.setTimestamp(11, createdAt);
                post.setBoolean(12, false);
                post.executeUpdate();

                draft.setLong(1, 7001L);
                draft.setString(2, "旧文章标题");
                draft.setString(3, "旧摘要");
                draft.setString(4, "# 旧正文");
                draft.setString(5, "legacy-slug");
                draft.setString(6, "Java, Spring");
                draft.setBoolean(7, true);
                draft.setTimestamp(8, createdAt);
                draft.executeUpdate();

                tag.setLong(1, 7101L);
                tag.setString(2, "旧标签");
                tag.executeUpdate();

                link.setLong(1, 7001L);
                link.setLong(2, 7101L);
                link.executeUpdate();
            }

            Flyway.configure()
                    .dataSource(schemaUrl, "root", rootPassword)
                    .locations("classpath:db/migration")
                    .load()
                    .migrate();

            try (Connection connection = DriverManager.getConnection(schemaUrl, "root", rootPassword);
                 Statement statement = connection.createStatement()) {
                try (ResultSet rs = statement.executeQuery("""
                        SELECT slug, title, excerpt, content_md, content_html, featured, likes, deleted
                        FROM post WHERE id = 7001
                        """)) {
                    assertThat(rs.next()).isTrue();
                    assertThat(rs.getString("slug")).isEqualTo("legacy-slug");
                    assertThat(rs.getString("title")).isEqualTo("旧文章标题");
                    assertThat(rs.getString("excerpt")).isEqualTo("旧摘要");
                    assertThat(rs.getString("content_md")).isEqualTo("# 旧正文");
                    assertThat(rs.getString("content_html")).isEqualTo("<h1>旧正文</h1>");
                    assertThat(rs.getBoolean("featured")).isTrue();
                    assertThat(rs.getInt("likes")).isEqualTo(7);
                    assertThat(rs.getBoolean("deleted")).isFalse();
                }
                try (ResultSet rs = statement.executeQuery(
                        "SELECT title, slug, tags FROM post_draft WHERE post_id = 7001")) {
                    assertThat(rs.next()).isTrue();
                    assertThat(rs.getString("title")).isEqualTo("旧文章标题");
                    assertThat(rs.getString("slug")).isEqualTo("legacy-slug");
                    assertThat(rs.getString("tags")).isEqualTo("Java, Spring");
                }
                try (ResultSet rs = statement.executeQuery("SELECT name FROM tag WHERE id = 7101")) {
                    assertThat(rs.next()).isTrue();
                    assertThat(rs.getString("name")).isEqualTo("旧标签");
                }
                try (ResultSet rs = statement.executeQuery(
                        "SELECT COUNT(*) FROM post_tag WHERE post_id = 7001 AND tag_id = 7101")) {
                    assertThat(rs.next()).isTrue();
                    assertThat(rs.getInt(1)).isEqualTo(1);
                }
                try (ResultSet rs = statement.executeQuery("""
                        SELECT COUNT(*) FROM information_schema.tables
                        WHERE table_schema = '%s' AND table_name IN ('series', 'series_post')
                        """.formatted(schema))) {
                    assertThat(rs.next()).isTrue();
                    assertThat(rs.getInt(1)).isEqualTo(2);
                }
            }
        } finally {
            try (Connection root = DriverManager.getConnection(rootUrl, "root", rootPassword);
                 Statement statement = root.createStatement()) {
                statement.execute("DROP DATABASE IF EXISTS " + schema);
            }
        }
    }

    private String createPost(String title, String slug, boolean publish) throws Exception {
        String id = data(adminRequest(HttpMethod.POST, "/api/admin/posts", Map.of("title", title))
                .andExpect(status().isOk()), "id");
        saveDraft(id, title, slug, "# " + title, "");
        if (publish) {
            adminRequest(HttpMethod.POST, "/api/admin/posts/" + id + "/publish", null)
                    .andExpect(status().isOk());
        }
        return id;
    }

    private void saveDraft(String postId, String title, String slug, String contentMd, String tags) throws Exception {
        Map<String, Object> draft = new HashMap<>();
        draft.put("title", title);
        draft.put("slug", slug);
        draft.put("excerpt", "摘要 " + title);
        draft.put("contentMd", contentMd);
        draft.put("tags", tags);
        draft.put("featured", false);
        adminRequest(HttpMethod.PUT, "/api/admin/posts/" + postId + "/draft", draft)
                .andExpect(status().isOk());
    }

    private String createSeries(Map<String, Object> body) throws Exception {
        return data(adminRequest(HttpMethod.POST, "/api/admin/series", body)
                .andExpect(status().isOk()), "id");
    }

    private static Map<String, Object> request(String name, String slug, String intro, Boolean visible,
                                               Integer sortOrder, List<String> postIds) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", name);
        body.put("slug", slug);
        body.put("intro", intro);
        body.put("visible", visible);
        body.put("sortOrder", sortOrder);
        body.put("postIds", postIds);
        return body;
    }
}
