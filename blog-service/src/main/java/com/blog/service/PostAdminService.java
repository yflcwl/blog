package com.blog.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.IdWorker;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.Category;
import com.blog.data.entity.Post;
import com.blog.data.entity.PostDraft;
import com.blog.data.entity.PostLike;
import com.blog.data.entity.PostTag;
import com.blog.data.mapper.CategoryMapper;
import com.blog.data.mapper.PostDraftMapper;
import com.blog.data.mapper.PostLikeMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import com.blog.data.mapper.TagMapper;
import com.blog.data.projection.PostTagName;
import com.blog.service.model.AdminPostItem;
import com.blog.service.model.DraftRequest;
import com.blog.service.model.DraftResponse;
import com.blog.service.model.PageResult;
import com.blog.service.model.PostState;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

/** 后台对文章的管理：新建、列表、保存工作副本、删除。发布见 PublishService。 */
@Service
public class PostAdminService {

    private final PostMapper postMapper;
    private final PostDraftMapper postDraftMapper;
    private final PostTagMapper postTagMapper;
    private final PostLikeMapper postLikeMapper;
    private final CategoryMapper categoryMapper;
    private final TagMapper tagMapper;

    public PostAdminService(PostMapper postMapper, PostDraftMapper postDraftMapper, PostTagMapper postTagMapper,
                            PostLikeMapper postLikeMapper, CategoryMapper categoryMapper, TagMapper tagMapper) {
        this.postMapper = postMapper;
        this.postDraftMapper = postDraftMapper;
        this.postTagMapper = postTagMapper;
        this.postLikeMapper = postLikeMapper;
        this.categoryMapper = categoryMapper;
        this.tagMapper = tagMapper;
    }

    /** 新建一篇文章和它的工作副本，返回文章编号。此时地址名暂时使用文章编号。 */
    @Transactional
    public String create(String title) {
        Post post = new Post();
        post.setId(IdWorker.getId());
        post.setSlug(String.valueOf(post.getId()));
        postMapper.insert(post);

        PostDraft draft = new PostDraft();
        draft.setPostId(post.getId());
        draft.setTitle(title == null ? "" : title);
        draft.setUpdatedAt(LocalDateTime.now());
        postDraftMapper.insert(draft);
        return String.valueOf(post.getId());
    }

    /** 后台的文章列表，按最近修改时间倒序。未发布的文章显示工作副本中的标题。 */
    public PageResult<AdminPostItem> list(int page, int size) {
        Page<Post> result = postMapper.selectPage(new Page<>(page, size),
                new LambdaQueryWrapper<Post>().orderByDesc(Post::getUpdatedAt));
        List<Long> ids = result.getRecords().stream().map(Post::getId).toList();
        Map<Long, PostDraft> drafts = ids.isEmpty() ? Map.of()
                : postDraftMapper.selectByIds(ids).stream()
                        .collect(Collectors.toMap(PostDraft::getPostId, Function.identity()));
        List<AdminPostItem> items = result.getRecords().stream()
                .map(post -> toAdminItem(post, drafts.get(post.getId())))
                .toList();
        return new PageResult<>(items, page, size, result.getTotal());
    }

    public DraftResponse getDraft(String postId) {
        findPost(postId);
        return toResponse(findDraft(postId));
    }

    /** 保存工作副本。只写入 post_draft，不影响读者看到的内容。 */
    public DraftResponse saveDraft(String postId, DraftRequest request) {
        findPost(postId);
        PostDraft draft = findDraft(postId);
        draft.setTitle(request.title());
        draft.setSlug(request.slug());
        draft.setExcerpt(request.excerpt());
        draft.setContentMd(request.contentMd());
        draft.setCategoryId(findCategoryId(request.categoryId()));
        draft.setTags(String.join(", ", request.tagNames()));
        draft.setFeatured(request.featured());
        draft.setUpdatedAt(LocalDateTime.now());
        postDraftMapper.updateById(draft);
        return toResponse(draft);
    }

    /** 删除文章：文章本身逻辑删除，工作副本、标签关联和点赞记录直接删除。 */
    @Transactional
    public void delete(String postId) {
        Long id = Ids.parse(postId);
        if (postMapper.deleteById(id) == 0) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文章不存在");
        }
        postDraftMapper.deleteById(id);
        postTagMapper.delete(new QueryWrapper<PostTag>().eq("post_id", id));
        postLikeMapper.delete(new QueryWrapper<PostLike>().eq("post_id", id));
    }

    private AdminPostItem toAdminItem(Post post, PostDraft draft) {
        if (draft == null) {
            // 正常不会发生：工作副本和文章总是一起创建、一起删除
            throw new IllegalStateException("文章 " + post.getId() + " 没有工作副本");
        }
        return new AdminPostItem(
                String.valueOf(post.getId()),
                post.getPublishedAt() == null ? draft.getTitle() : post.getTitle(),
                post.getSlug(),
                stateOf(post, draft),
                Boolean.TRUE.equals(post.getFeatured()),
                post.getPublishedAt(),
                post.getUpdatedAt());
    }

    /** 比较工作副本和已发布内容，判断发布之后有没有新的修改。 */
    PostState stateOf(Post post, PostDraft draft) {
        if (post.getPublishedAt() == null) {
            return PostState.UNPUBLISHED;
        }
        List<String> publishedTags = tagMapper.selectNamesByPostIds(List.of(post.getId())).stream()
                .map(PostTagName::getName).toList();
        boolean unchanged = Objects.equals(post.getTitle(), draft.getTitle())
                && Objects.equals(post.getExcerpt(), draft.getExcerpt())
                && Objects.equals(post.getContentMd(), draft.getContentMd())
                && Objects.equals(post.getCategoryId(), draft.getCategoryId())
                && Objects.equals(post.getFeatured(), draft.getFeatured())
                && Objects.equals(post.getSlug(), effectiveSlug(post, draft))
                && sameTags(publishedTags, draftTagNames(draft));
        return unchanged ? PostState.PUBLISHED : PostState.PUBLISHED_WITH_CHANGES;
    }

    /** 两组标签是否相同，不看顺序。查询已发布文章的标签时按名称排序，与保存时的顺序不同。 */
    static boolean sameTags(List<String> first, List<String> second) {
        return first.size() == second.size() && first.containsAll(second);
    }

    /** 工作副本中的地址名为空时，发布后的地址名是文章编号。 */
    static String effectiveSlug(Post post, PostDraft draft) {
        return draft.getSlug().isBlank() ? String.valueOf(post.getId()) : draft.getSlug();
    }

    static List<String> draftTagNames(PostDraft draft) {
        return DraftRequest.splitTagNames(draft.getTags());
    }

    private Post findPost(String postId) {
        Post post = postMapper.selectById(Ids.parse(postId));
        if (post == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文章不存在");
        }
        return post;
    }

    private PostDraft findDraft(String postId) {
        PostDraft draft = postDraftMapper.selectById(Ids.parse(postId));
        if (draft == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文章不存在");
        }
        return draft;
    }

    private Long findCategoryId(String categoryId) {
        if (categoryId == null || categoryId.isBlank()) {
            return null;
        }
        Long id = Ids.parse(categoryId);
        if (categoryMapper.selectById(id) == null) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "分类不存在");
        }
        return id;
    }

    private static DraftResponse toResponse(PostDraft draft) {
        return new DraftResponse(
                String.valueOf(draft.getPostId()),
                draft.getTitle(),
                draft.getSlug(),
                draft.getExcerpt(),
                draft.getContentMd(),
                draft.getCategoryId() == null ? null : String.valueOf(draft.getCategoryId()),
                draft.getTags(),
                Boolean.TRUE.equals(draft.getFeatured()),
                draft.getUpdatedAt());
    }
}
