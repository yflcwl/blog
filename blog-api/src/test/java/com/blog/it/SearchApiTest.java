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
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 公开的搜索接口：匹配标题、摘要、正文、标签名。 */
class SearchApiTest extends IntegrationTestBase {

    @Autowired MockMvc mockMvc;
    @Autowired PostMapper postMapper;
    @Autowired PostTagMapper postTagMapper;
    @Autowired TagMapper tagMapper;
    @Autowired PostDraftMapper postDraftMapper;

    @Test
    void ngramPreservesSubstringAndShortQueries() throws Exception {
        TestData.post(postMapper, postTagMapper, "exact", true, false, "深海星云协议Java");
        TestData.post(postMapper, postTagMapper, "split", true, false, "星云和协议");
        for (String term : List.of("星云协议", "海星", "深", "Java", "协议Java")) {
            mockMvc.perform(get("/api/search").param("q", term))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data[*].slug", contains("exact")));
        }
    }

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
    void matchesContentMarkdownBodyWithoutReturningFullContent() throws Exception {
        Post byContent = TestData.post(postMapper, postTagMapper, "content-post", true, false,
                "# 正文标题\n\n这里藏着一个只在正文出现的词：星云协议", new Tag[0]);

        mockMvc.perform(get("/api/search").param("q", "星云协议"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data[*].slug", contains(byContent.getSlug())))
                .andExpect(jsonPath("$.data[0].contentMd").doesNotExist())
                .andExpect(jsonPath("$.data[0].contentHtml").doesNotExist());
    }

    @Test
    void doesNotMatchDraftOnlyContent() throws Exception {
        Post published = TestData.post(postMapper, postTagMapper, "published-draft-only", true, false,
                "# 已发布正文没有目标词", new Tag[0]);
        insertDraft(published.getId(), "草稿里的正文 草稿副本专属词");

        Post unpublished = TestData.post(postMapper, postTagMapper, "unpublished-post", false, false,
                "# 未发布正文 未发布正文专属词", new Tag[0]);
        insertDraft(unpublished.getId(), "未发布草稿正文 未发布草稿专属词");

        for (String keyword : new String[]{"草稿副本专属词", "未发布正文专属词", "未发布草稿专属词"}) {
            mockMvc.perform(get("/api/search").param("q", keyword))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data").isEmpty());
        }
    }

    @Test
    void doesNotReturnLogicallyDeletedPost() throws Exception {
        Post deleted = TestData.post(postMapper, postTagMapper, "deleted-post", true, false,
                "# 正文 已删除专属词", new Tag[0]);
        postMapper.deleteById(deleted.getId());

        mockMvc.perform(get("/api/search").param("q", "已删除专属词"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());
        mockMvc.perform(get("/api/search").param("q", "deleted-post"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());
    }

    @Test
    void returnsPostOnceWhenMultipleFieldsMatch() throws Exception {
        Post match = TestData.post(postMapper, postTagMapper, "multi-match", true, false,
                "# 多重命中 正文", TestData.tag(tagMapper, "多重命中"));
        match.setTitle("多重命中 标题");
        match.setExcerpt("多重命中 摘要");
        postMapper.updateById(match);

        mockMvc.perform(get("/api/search").param("q", "多重命中"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[*].slug", contains(match.getSlug())));
    }

    @Test
    void ordersByPublishedAtDescAndLimitsToTwenty() throws Exception {
        for (int i = 1; i <= 22; i++) {
            TestData.post(postMapper, postTagMapper, String.format("order-%02d", i), true, false,
                    "# 正文 排序专属词", new Tag[0]);
        }
        List<String> expected = new ArrayList<>();
        for (int i = 22; i >= 3; i--) {
            expected.add(String.format("order-%02d", i));
        }

        mockMvc.perform(get("/api/search").param("q", "排序专属词"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(20)))
                .andExpect(jsonPath("$.data[*].slug", contains(expected.toArray(String[]::new))));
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

    private void insertDraft(Long postId, String contentMd) {
        PostDraft draft = new PostDraft();
        draft.setPostId(postId);
        draft.setTitle("草稿标题");
        draft.setExcerpt("草稿摘要");
        draft.setContentMd(contentMd);
        draft.setSlug("draft-" + postId);
        draft.setTags("");
        draft.setFeatured(false);
        draft.setUpdatedAt(LocalDateTime.now());
        postDraftMapper.insert(draft);
    }
}
