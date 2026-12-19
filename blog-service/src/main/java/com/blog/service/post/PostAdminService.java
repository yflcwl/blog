package com.blog.service.post;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.core.toolkit.IdWorker;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.Post;
import com.blog.data.entity.PostDraft;
import com.blog.data.entity.PostLike;
import com.blog.data.entity.PostTag;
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
import com.blog.service.support.Ids;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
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
    private final TagMapper tagMapper;

    public PostAdminService(PostMapper postMapper, PostDraftMapper postDraftMapper, PostTagMapper postTagMapper,
                            PostLikeMapper postLikeMapper, TagMapper tagMapper) {
        this.postMapper = postMapper;
        this.postDraftMapper = postDraftMapper;
        this.postTagMapper = postTagMapper;
        this.postLikeMapper = postLikeMapper;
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

    private static final int STATE_FILTER_BATCH_SIZE = 50;

    /** 后台的文章列表，按最近修改时间倒序。未发布的文章显示工作副本中的标题。 */
    public PageResult<AdminPostItem> list(int page, int size) {
        return list(page, size, null);
    }

    /** 后台的文章列表，可按状态先筛选再分页；state 为空表示不筛选。 */
    public PageResult<AdminPostItem> list(int page, int size, PostState state) {
        if (state == null) {
            return listUnfiltered(page, size);
        }
        if (state == PostState.UNPUBLISHED) {
            return listUnpublished(page, size);
        }
        return listPublishedByState(page, size, state);
    }

    private PageResult<AdminPostItem> listUnfiltered(int page, int size) {
        Page<Post> result = postMapper.selectPage(new Page<>(page, size),
                summaryQuery()
                        .orderByDesc(Post::getUpdatedAt)
                        .orderByDesc(Post::getId));
        return new PageResult<>(toItems(result.getRecords()), page, size, result.getTotal());
    }

    private PageResult<AdminPostItem> listUnpublished(int page, int size) {
        Page<Post> result = postMapper.selectPage(new Page<>(page, size),
                summaryQuery()
                        .isNull(Post::getPublishedAt)
                        .orderByDesc(Post::getUpdatedAt)
                        .orderByDesc(Post::getId));
        return new PageResult<>(toItems(result.getRecords()), page, size, result.getTotal());
    }

    /**
     * 已发布文章的状态筛选需要比较工作副本和发布内容，因此分批读取候选文章并批量加载草稿、标签。
     * 只保留当前页的结果，同时扫描完所有候选以得到准确总数。
     */
    private PageResult<AdminPostItem> listPublishedByState(int page, int size, PostState state) {
        long pageStart = (long) (page - 1) * size;
        long pageEnd = pageStart + size;
        long total = 0;
        List<AdminPostItem> items = new ArrayList<>();
        for (int batchNumber = 1; ; batchNumber++) {
            Page<Post> batch = postMapper.selectPage(new Page<>(batchNumber, STATE_FILTER_BATCH_SIZE, false),
                    summaryQuery()
                            .isNotNull(Post::getPublishedAt)
                            .orderByDesc(Post::getUpdatedAt)
                            .orderByDesc(Post::getId));
            List<Post> records = batch.getRecords();
            if (records.isEmpty()) {
                break;
            }
            List<Long> ids = records.stream().map(Post::getId).toList();
            Map<Long, PostDraft> drafts = postDraftMapper.selectByIds(ids).stream()
                    .collect(Collectors.toMap(PostDraft::getPostId, Function.identity()));
            Map<Long, List<String>> tagsByPost = loadTags(ids);
            for (Post post : records) {
                PostDraft draft = drafts.get(post.getId());
                if (draft == null) {
                    throw new IllegalStateException("文章 " + post.getId() + " 没有工作副本");
                }
                List<String> tags = tagsByPost.getOrDefault(post.getId(), List.of());
                if (stateOf(post, draft, tags) != state) {
                    continue;
                }
                if (total >= pageStart && total < pageEnd) {
                    items.add(toAdminItem(post, draft, tags));
                }
                total++;
            }
            if (records.size() < STATE_FILTER_BATCH_SIZE) {
                break;
            }
        }
        return new PageResult<>(items, page, size, total);
    }

    private static LambdaQueryWrapper<Post> summaryQuery() {
        return new LambdaQueryWrapper<Post>()
                .select(Post::getId, Post::getSlug, Post::getTitle, Post::getExcerpt,
                        Post::getContentMd, Post::getFeatured, Post::getPublishedAt, Post::getUpdatedAt);
    }

    private List<AdminPostItem> toItems(List<Post> records) {
        if (records.isEmpty()) {
            return List.of();
        }
        List<Long> ids = records.stream().map(Post::getId).toList();
        Map<Long, PostDraft> drafts = postDraftMapper.selectByIds(ids).stream()
                .collect(Collectors.toMap(PostDraft::getPostId, Function.identity()));
        List<Long> publishedIds = records.stream()
                .filter(post -> post.getPublishedAt() != null)
                .map(Post::getId)
                .toList();
        Map<Long, List<String>> tagsByPost = loadTags(publishedIds);
        return records.stream()
                .map(post -> toAdminItem(post, drafts.get(post.getId()),
                        tagsByPost.getOrDefault(post.getId(), List.of())))
                .toList();
    }

    private Map<Long, List<String>> loadTags(List<Long> postIds) {
        Map<Long, List<String>> tagsByPost = new HashMap<>();
        if (postIds.isEmpty()) {
            return tagsByPost;
        }
        for (PostTagName tagName : tagMapper.selectNamesByPostIds(postIds)) {
            tagsByPost.computeIfAbsent(tagName.getPostId(), k -> new ArrayList<>()).add(tagName.getName());
        }
        return tagsByPost;
    }

    public DraftResponse getDraft(String postId) {
        return toResponse(findDraft(postId));
    }

    /**
     * 保存工作副本，并刷新文章的修改时间供后台列表排序。
     * 只写入 post_draft 和 post.updated_at，不改变读者看到的正文。
     */
    public DraftResponse saveDraft(String postId, DraftRequest request) {
        PostDraft draft = findDraft(postId);
        draft.setTitle(request.title());
        draft.setSlug(request.slug());
        draft.setExcerpt(request.excerpt());
        draft.setContentMd(request.contentMd());
        draft.setTags(String.join(", ", request.tagNames()));
        draft.setFeatured(request.featured());
        LocalDateTime now = LocalDateTime.now();
        draft.setUpdatedAt(now);
        postDraftMapper.updateById(draft);
        postMapper.update(null, new LambdaUpdateWrapper<Post>()
                .eq(Post::getId, draft.getPostId())
                .set(Post::getUpdatedAt, now));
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

    private AdminPostItem toAdminItem(Post post, PostDraft draft, List<String> publishedTags) {
        if (draft == null) {
            // 正常不会发生：工作副本和文章总是一起创建、一起删除
            throw new IllegalStateException("文章 " + post.getId() + " 没有工作副本");
        }
        return new AdminPostItem(
                String.valueOf(post.getId()),
                post.getPublishedAt() == null ? draft.getTitle() : post.getTitle(),
                post.getSlug(),
                stateOf(post, draft, publishedTags),
                Boolean.TRUE.equals(post.getFeatured()),
                post.getPublishedAt(),
                post.getUpdatedAt());
    }

    /** 比较工作副本和已发布内容，判断发布之后有没有新的修改。 */
    PostState stateOf(Post post, PostDraft draft, List<String> publishedTags) {
        if (post.getPublishedAt() == null) {
            return PostState.UNPUBLISHED;
        }
        boolean unchanged = Objects.equals(post.getTitle(), draft.getTitle())
                && Objects.equals(post.getExcerpt(), draft.getExcerpt())
                && Objects.equals(post.getContentMd(), draft.getContentMd())
                && Objects.equals(post.getFeatured(), draft.getFeatured())
                && Objects.equals(post.getSlug(), effectiveSlug(post, draft))
                && sameTags(publishedTags, DraftRequest.splitTagNames(draft.getTags()));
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

    private PostDraft findDraft(String postId) {
        PostDraft draft = postDraftMapper.selectById(Ids.parse(postId));
        if (draft == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文章不存在");
        }
        return draft;
    }

    private static DraftResponse toResponse(PostDraft draft) {
        return new DraftResponse(
                String.valueOf(draft.getPostId()),
                draft.getTitle(),
                draft.getSlug(),
                draft.getExcerpt(),
                draft.getContentMd(),
                draft.getTags(),
                Boolean.TRUE.equals(draft.getFeatured()),
                draft.getUpdatedAt());
    }
}
