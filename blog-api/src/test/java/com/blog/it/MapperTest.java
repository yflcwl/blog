package com.blog.it;

import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.blog.data.entity.AdminUser;
import com.blog.data.entity.Category;
import com.blog.data.entity.Post;
import com.blog.data.entity.PostDraft;
import com.blog.data.entity.PostLike;
import com.blog.data.entity.PostTag;
import com.blog.data.entity.Tag;
import com.blog.data.mapper.AdminUserMapper;
import com.blog.data.mapper.CategoryMapper;
import com.blog.data.mapper.PostDraftMapper;
import com.blog.data.mapper.PostLikeMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import com.blog.data.mapper.TagMapper;
import com.blog.data.projection.TagCount;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** 数据层的测试：在临时 MySQL 上验证实体映射、自动填充、逻辑删除和手写的 SQL。 */
class MapperTest extends IntegrationTestBase {

    @Autowired PostMapper postMapper;
    @Autowired PostDraftMapper postDraftMapper;
    @Autowired CategoryMapper categoryMapper;
    @Autowired TagMapper tagMapper;
    @Autowired PostTagMapper postTagMapper;
    @Autowired PostLikeMapper postLikeMapper;
    @Autowired AdminUserMapper adminUserMapper;
    @Autowired JdbcTemplate jdbcTemplate;

    @Test
    void insertFillsCreatedAtAndUpdatedAt() {
        Post post = insertPost("fill-test", true, false);

        Post saved = postMapper.selectById(post.getId());
        assertThat(saved.getCreatedAt()).isNotNull();
        assertThat(saved.getUpdatedAt()).isNotNull();
    }

    @Test
    void updateRefreshesUpdatedAtButKeepsCreatedAt() {
        Post post = insertPost("update-test", true, false);
        LocalDateTime createdAt = postMapper.selectById(post.getId()).getCreatedAt();
        LocalDateTime beforeUpdate = LocalDateTime.now();

        post.setTitle("新标题");
        postMapper.updateById(post);

        Post saved = postMapper.selectById(post.getId());
        assertThat(saved.getTitle()).isEqualTo("新标题");
        assertThat(saved.getCreatedAt()).isEqualTo(createdAt);
        // 数据库的时间精确到秒，更新时刻可能被舍入到上一秒
        assertThat(saved.getUpdatedAt()).isAfterOrEqualTo(beforeUpdate.minusSeconds(1));
    }

    @Test
    void logicDeleteHidesPostButKeepsRow() {
        Post post = insertPost("delete-test", true, false);

        int deleted = postMapper.deleteById(post.getId());

        assertThat(deleted).isEqualTo(1);
        assertThat(postMapper.selectById(post.getId())).isNull();
        Integer deletedFlag = jdbcTemplate.queryForObject(
                "SELECT deleted FROM post WHERE id = ?", Integer.class, post.getId());
        assertThat(deletedFlag).isEqualTo(1);
    }

    @Test
    void publishedPagePutsFeaturedFirstThenNewest() {
        Post newest = insertPost("page-newest", true, false);
        Post featured = insertPost("page-featured", true, true);
        insertPost("page-unpublished", false, true);
        Post deleted = insertPost("page-deleted", true, true);
        postMapper.deleteById(deleted.getId());

        Page<Post> page = postMapper.selectPublishedPage(new Page<>(1, 2), null, null);

        assertThat(page.getTotal()).isEqualTo(2);
        assertThat(page.getRecords()).extracting(Post::getId).containsExactly(featured.getId(), newest.getId());
    }

    @Test
    void publishedPageFiltersByCategoryAndTag() {
        Category java = insertCategory("Java", "java");
        Tag spring = insertTag("Spring");
        Post inJava = insertPost("filter-java", true, false);
        inJava.setCategoryId(java.getId());
        postMapper.updateById(inJava);
        linkTag(inJava, spring);
        Post other = insertPost("filter-other", true, false);
        linkTag(other, insertTag("Other"));

        Page<Post> byCategory = postMapper.selectPublishedPage(new Page<>(1, 10), java.getId(), null);
        Page<Post> byTag = postMapper.selectPublishedPage(new Page<>(1, 10), null, spring.getId());

        assertThat(byCategory.getRecords()).extracting(Post::getId).containsExactly(inJava.getId());
        assertThat(byCategory.getTotal()).isEqualTo(1);
        assertThat(byTag.getRecords()).extracting(Post::getId).containsExactly(inJava.getId());
        assertThat(other.getId()).isNotIn(byCategory.getRecords().stream().map(Post::getId).toList());
    }

    @Test
    void tagCountsOnlyCountPublishedPosts() {
        Tag shared = insertTag("shared");
        Tag onlyUnpublished = insertTag("only-unpublished");
        Post first = insertPost("count-first", true, false);
        Post second = insertPost("count-second", true, false);
        Post unpublished = insertPost("count-unpublished", false, false);
        linkTag(first, shared);
        linkTag(second, shared);
        linkTag(unpublished, shared);
        linkTag(unpublished, onlyUnpublished);

        List<TagCount> counts = tagMapper.selectTagCounts().stream()
                .filter(count -> count.getId().equals(shared.getId()) || count.getId().equals(onlyUnpublished.getId()))
                .toList();

        assertThat(counts).hasSize(1);
        assertThat(counts.getFirst().getId()).isEqualTo(shared.getId());
        assertThat(counts.getFirst().getName()).isEqualTo("shared");
        assertThat(counts.getFirst().getCount()).isEqualTo(2);
    }

    @Test
    void everyEntityRoundTrips() {
        Category category = insertCategory("round-category", "round-category");
        Tag tag = insertTag("round-tag");
        Post post = insertPost("round-post", true, false);

        PostDraft draft = new PostDraft();
        draft.setPostId(post.getId());
        draft.setTitle("草稿标题");
        draft.setExcerpt("草稿摘要");
        draft.setContentMd("# 草稿");
        draft.setSlug("round-post");
        draft.setCategoryId(category.getId());
        draft.setTags("round-tag");
        draft.setUpdatedAt(LocalDateTime.of(2026, 12, 12, 10, 0));
        postDraftMapper.insert(draft);

        linkTag(post, tag);
        PostLike like = new PostLike();
        like.setPostId(post.getId());
        like.setClientId("client-1");
        postLikeMapper.insert(like);

        AdminUser admin = new AdminUser();
        admin.setUsername("round-admin");
        admin.setPasswordHash("hash");
        adminUserMapper.insert(admin);

        PostDraft savedDraft = postDraftMapper.selectById(post.getId());
        assertThat(savedDraft.getTitle()).isEqualTo("草稿标题");
        assertThat(savedDraft.getCategoryId()).isEqualTo(category.getId());
        assertThat(savedDraft.getTags()).isEqualTo("round-tag");

        assertThat(categoryMapper.selectById(category.getId()).getName()).isEqualTo("round-category");
        assertThat(tagMapper.selectById(tag.getId()).getName()).isEqualTo("round-tag");
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM post_tag WHERE post_id = ? AND tag_id = ?",
                Integer.class, post.getId(), tag.getId())).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM post_like WHERE post_id = ? AND client_id = ?",
                Integer.class, post.getId(), "client-1")).isEqualTo(1);
        assertThat(adminUserMapper.selectById(admin.getId()).getUsername()).isEqualTo("round-admin");
    }

    private Post insertPost(String slug, boolean published, boolean featured) {
        Post post = new Post();
        post.setSlug(slug);
        post.setTitle("标题 " + slug);
        post.setExcerpt("摘要");
        post.setContentMd("正文");
        post.setContentHtml("<p>正文</p>");
        post.setFeatured(featured);
        post.setPublishedAt(published ? LocalDateTime.of(2026, 12, 12, 10, 0) : null);
        postMapper.insert(post);
        return post;
    }

    private Category insertCategory(String name, String slug) {
        Category category = new Category();
        category.setName(name);
        category.setSlug(slug);
        category.setSort(0);
        categoryMapper.insert(category);
        return category;
    }

    private Tag insertTag(String name) {
        Tag tag = new Tag();
        tag.setName(name);
        tagMapper.insert(tag);
        return tag;
    }

    private void linkTag(Post post, Tag tag) {
        PostTag link = new PostTag();
        link.setPostId(post.getId());
        link.setTagId(tag.getId());
        postTagMapper.insert(link);
    }
}
