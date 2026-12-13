package com.blog.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.Category;
import com.blog.data.entity.Post;
import com.blog.data.entity.Tag;
import com.blog.data.mapper.CategoryMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.TagMapper;
import com.blog.data.projection.PostTagName;
import com.blog.service.model.PageResult;
import com.blog.service.model.PostBrief;
import com.blog.service.model.PostDetail;
import com.blog.service.model.PostSummary;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** 读者看到的文章查询：列表、详情，以及把文章转换成接口返回的形式。 */
@Service
public class PostQueryService {

    private final PostMapper postMapper;
    private final TagMapper tagMapper;
    private final CategoryMapper categoryMapper;

    public PostQueryService(PostMapper postMapper, TagMapper tagMapper, CategoryMapper categoryMapper) {
        this.postMapper = postMapper;
        this.tagMapper = tagMapper;
        this.categoryMapper = categoryMapper;
    }

    /** 已发布文章的一页。分类或标签不存在时返回空的一页。 */
    public PageResult<PostSummary> listPublished(int page, int size, String categorySlug, String tagName) {
        Long categoryId = categorySlug == null ? null : findCategoryId(categorySlug);
        Long tagId = tagName == null ? null : findTagId(tagName);
        Page<Post> result = postMapper.selectPublishedPage(new Page<>(page, size), categoryId, tagId);
        return new PageResult<>(toSummaries(result.getRecords()), page, size, result.getTotal());
    }

    /** 已发布文章的详情，附带发布时间相邻的上一篇和下一篇。地址名不存在或文章未发布时报不存在。 */
    public PostDetail getPublished(String slug) {
        Post post = postMapper.selectOne(new LambdaQueryWrapper<Post>()
                .eq(Post::getSlug, slug)
                .isNotNull(Post::getPublishedAt));
        if (post == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文章不存在");
        }
        List<PostSummary> summaries = toSummaries(List.of(post));
        return PostDetail.of(summaries.getFirst(), post.getContentHtml(),
                neighbour(post, false), neighbour(post, true));
    }

    /** 把一批文章转换成列表项，一次性补齐分类名称和标签名称。 */
    public List<PostSummary> toSummaries(List<Post> posts) {
        if (posts.isEmpty()) {
            return List.of();
        }
        List<Long> postIds = posts.stream().map(Post::getId).toList();
        Map<Long, String> categoryNames = new HashMap<>();
        for (Category category : categoryMapper.selectList(null)) {
            categoryNames.put(category.getId(), category.getName());
        }
        Map<Long, List<String>> tagsByPost = new HashMap<>();
        for (PostTagName tagName : tagMapper.selectNamesByPostIds(postIds)) {
            tagsByPost.computeIfAbsent(tagName.getPostId(), id -> new ArrayList<>()).add(tagName.getName());
        }
        return posts.stream()
                .map(post -> new PostSummary(
                        String.valueOf(post.getId()),
                        post.getSlug(),
                        post.getTitle(),
                        post.getExcerpt(),
                        post.getCategoryId() == null ? null : String.valueOf(post.getCategoryId()),
                        post.getCategoryId() == null ? null : categoryNames.get(post.getCategoryId()),
                        ReadingTime.minutes(post.getContentMd()),
                        post.getLikes(),
                        Boolean.TRUE.equals(post.getFeatured()),
                        post.getPublishedAt(),
                        tagsByPost.getOrDefault(post.getId(), List.of())))
                .toList();
    }

    /** 发布时间上紧邻的一篇已发布文章。after 为 false 时找更早的一篇，为 true 时找更晚的一篇。 */
    private PostBrief neighbour(Post post, boolean after) {
        LambdaQueryWrapper<Post> query = new LambdaQueryWrapper<Post>().isNotNull(Post::getPublishedAt);
        if (after) {
            // 发布时间相同时用编号区分先后，保证顺序唯一
            query.and(w -> w.gt(Post::getPublishedAt, post.getPublishedAt())
                            .or(x -> x.eq(Post::getPublishedAt, post.getPublishedAt()).gt(Post::getId, post.getId())))
                    .orderByAsc(Post::getPublishedAt).orderByAsc(Post::getId);
        } else {
            query.and(w -> w.lt(Post::getPublishedAt, post.getPublishedAt())
                            .or(x -> x.eq(Post::getPublishedAt, post.getPublishedAt()).lt(Post::getId, post.getId())))
                    .orderByDesc(Post::getPublishedAt).orderByDesc(Post::getId);
        }
        Post neighbour = postMapper.selectOne(query.last("LIMIT 1"));
        return neighbour == null ? null : toBrief(neighbour);
    }

    private Long findCategoryId(String slug) {
        Category category = categoryMapper.selectOne(new LambdaQueryWrapper<Category>().eq(Category::getSlug, slug));
        return category == null ? -1L : category.getId();
    }

    private Long findTagId(String name) {
        Tag tag = tagMapper.selectOne(new LambdaQueryWrapper<Tag>().eq(Tag::getName, name));
        return tag == null ? -1L : tag.getId();
    }

    private static PostBrief toBrief(Post post) {
        return new PostBrief(String.valueOf(post.getId()), post.getSlug(), post.getTitle(), post.getPublishedAt());
    }
}
