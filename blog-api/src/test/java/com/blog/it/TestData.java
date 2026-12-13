package com.blog.it;

import com.blog.data.entity.Category;
import com.blog.data.entity.Post;
import com.blog.data.entity.PostTag;
import com.blog.data.entity.Tag;
import com.blog.data.mapper.CategoryMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import com.blog.data.mapper.TagMapper;

import java.time.LocalDateTime;
import java.util.concurrent.atomic.AtomicInteger;

/** 测试数据的便捷构造方法。 */
public final class TestData {

    private static final AtomicInteger POST_SEQUENCE = new AtomicInteger();
    private static final LocalDateTime BASE_TIME = LocalDateTime.of(2026, 1, 1, 10, 0);

    private TestData() {
    }

    static Category category(CategoryMapper mapper, String name, String slug, int sort) {
        Category category = new Category();
        category.setName(name);
        category.setSlug(slug);
        category.setSort(sort);
        mapper.insert(category);
        return category;
    }

    static Tag tag(TagMapper mapper, String name) {
        Tag tag = new Tag();
        tag.setName(name);
        mapper.insert(tag);
        return tag;
    }

    /** 已发布文章按创建先后依次晚一分钟，后创建的排在前面。 */
    static Post post(PostMapper postMapper, PostTagMapper postTagMapper, String slug, boolean published,
                     boolean featured, String contentMd, Tag... tags) {
        Post post = new Post();
        post.setSlug(slug);
        post.setTitle("标题 " + slug);
        post.setExcerpt("摘要 " + slug);
        post.setContentMd(contentMd);
        post.setContentHtml("<p>" + slug + "</p>");
        post.setFeatured(featured);
        post.setPublishedAt(published ? BASE_TIME.plusMinutes(POST_SEQUENCE.incrementAndGet()) : null);
        postMapper.insert(post);
        for (Tag tag : tags) {
            PostTag link = new PostTag();
            link.setPostId(post.getId());
            link.setTagId(tag.getId());
            postTagMapper.insert(link);
        }
        return post;
    }

    static Post post(PostMapper postMapper, PostTagMapper postTagMapper, String slug, boolean published) {
        return post(postMapper, postTagMapper, slug, published, false, "# " + slug, new Tag[0]);
    }
}
