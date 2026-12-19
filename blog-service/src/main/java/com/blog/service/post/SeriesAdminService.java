package com.blog.service.post;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.IdWorker;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.Post;
import com.blog.data.entity.PostDraft;
import com.blog.data.entity.Series;
import com.blog.data.entity.SeriesPost;
import com.blog.data.mapper.PostDraftMapper;
import com.blog.data.mapper.SeriesMapper;
import com.blog.data.mapper.SeriesPostMapper;
import com.blog.data.mapper.TagMapper;
import com.blog.data.projection.PostTagName;
import com.blog.data.projection.SeriesCount;
import com.blog.service.model.AdminSeriesChapter;
import com.blog.service.model.AdminSeriesDetail;
import com.blog.service.model.AdminSeriesItem;
import com.blog.service.model.PageResult;
import com.blog.service.model.PostState;
import com.blog.service.model.SeriesRequest;
import com.blog.service.support.Ids;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/** 后台专栏管理：列表、编辑回填、新建、全量更新。章节顺序整体替换，slug 创建后固定。 */
@Service
public class SeriesAdminService {

    private static final int MAX_NAME_LENGTH = 100;
    private static final int MAX_SLUG_LENGTH = 120;
    private static final int MAX_INTRO_LENGTH = 500;
    private static final Pattern SLUG_PATTERN = Pattern.compile("^[a-z0-9]+(?:-[a-z0-9]+)*$");

    private static final String SERIES_NOT_FOUND = "专栏不存在";
    private static final String SLUG_EXISTS = "专栏地址名已存在";
    private static final String SLUG_FIXED = "专栏地址名创建后不可修改";
    private static final String POST_MISSING = "文章不存在或已删除";
    private static final String DUPLICATE_CHAPTER = "章节文章不能重复";
    private static final String VISIBLE_NEEDS_READABLE = "公开专栏至少需要一篇已发布文章";

    private final SeriesMapper seriesMapper;
    private final SeriesPostMapper seriesPostMapper;
    private final PostDraftMapper postDraftMapper;
    private final TagMapper tagMapper;
    private final PostAdminService postAdminService;

    public SeriesAdminService(SeriesMapper seriesMapper, SeriesPostMapper seriesPostMapper,
                              PostDraftMapper postDraftMapper, TagMapper tagMapper,
                              PostAdminService postAdminService) {
        this.seriesMapper = seriesMapper;
        this.seriesPostMapper = seriesPostMapper;
        this.postDraftMapper = postDraftMapper;
        this.tagMapper = tagMapper;
        this.postAdminService = postAdminService;
    }

    /** 后台专栏分页列表：全部专栏，按 sortOrder、id 升序；批量统计总章数和可读章数。 */
    public PageResult<AdminSeriesItem> list(int page, int size) {
        Page<Series> result = seriesMapper.selectPage(new Page<>(page, size),
                new LambdaQueryWrapper<Series>()
                        .orderByAsc(Series::getSortOrder)
                        .orderByAsc(Series::getId));
        List<Series> records = result.getRecords();
        if (records.isEmpty()) {
            return new PageResult<>(List.of(), page, size, result.getTotal());
        }
        List<Long> seriesIds = records.stream().map(Series::getId).toList();
        Map<Long, Long> totalCounts = toCountMap(seriesPostMapper.countBySeriesIds(seriesIds));
        Map<Long, Long> readableCounts = toCountMap(seriesPostMapper.countReadableBySeriesIds(seriesIds));
        List<AdminSeriesItem> items = records.stream()
                .map(series -> new AdminSeriesItem(
                        String.valueOf(series.getId()),
                        series.getName(),
                        series.getSlug(),
                        introOf(series),
                        Boolean.TRUE.equals(series.getVisible()),
                        sortOrderOf(series),
                        totalCounts.getOrDefault(series.getId(), 0L),
                        readableCounts.getOrDefault(series.getId(), 0L)))
                .toList();
        return new PageResult<>(items, page, size, result.getTotal());
    }

    /** 后台编辑回填：包含有序 postIds 和章节状态。 */
    public AdminSeriesDetail getDetail(String id) {
        Long seriesId = parseSeriesId(id);
        Series series = seriesMapper.selectById(seriesId);
        if (series == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, SERIES_NOT_FOUND);
        }
        List<SeriesPost> links = listLinks(seriesId);
        List<Long> postIds = links.stream().map(SeriesPost::getPostId).toList();
        Map<Long, Post> posts = loadPostsIncludingDeleted(postIds);
        Map<Long, PostDraft> drafts = loadDrafts(postIds);
        Map<Long, List<String>> tagsByPost = loadPublishedTags(posts);

        List<AdminSeriesChapter> chapters = links.stream()
                .map(link -> toAdminChapter(link.getPostId(), posts.get(link.getPostId()),
                        drafts.get(link.getPostId()), tagsByPost))
                .toList();
        return new AdminSeriesDetail(
                String.valueOf(series.getId()),
                series.getName(),
                series.getSlug(),
                introOf(series),
                Boolean.TRUE.equals(series.getVisible()),
                sortOrderOf(series),
                postIds.stream().map(String::valueOf).toList(),
                chapters);
    }

    /** 新建专栏，默认隐藏；visible=true 时至少需要一篇可读章节。 */
    @Transactional
    public String create(SeriesRequest request) {
        String name = normalizeName(request == null ? null : request.name());
        String slug = normalizeRequiredSlug(request == null ? null : request.slug());
        String intro = normalizeIntro(request == null ? null : request.intro());
        boolean visible = request != null && Boolean.TRUE.equals(request.visible());
        int sortOrder = request == null || request.sortOrder() == null ? 0 : request.sortOrder();
        List<Long> postIds = parsePostIds(request == null ? null : request.postIds());

        Map<Long, Post> posts = loadPostsIncludingDeleted(postIds);
        validateNewPosts(postIds, Set.of(), posts);
        if (visible && countReadable(postIds, posts) == 0) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, VISIBLE_NEEDS_READABLE);
        }

        Series series = new Series();
        series.setId(IdWorker.getId());
        series.setName(name);
        series.setSlug(slug);
        series.setIntro(intro);
        series.setVisible(visible);
        series.setSortOrder(sortOrder);
        try {
            seriesMapper.insert(series);
            saveLinks(series.getId(), postIds);
        } catch (DuplicateKeyException e) {
            throw new BusinessException(ErrorCode.CONFLICT, SLUG_EXISTS);
        }
        return String.valueOf(series.getId());
    }

    /**
     * 全量更新专栏元数据和有序 postIds。
     * postIds 为 null 时保留现有章节；slug 省略或与原值相同可接受，传不同值拒绝。
     */
    @Transactional
    public void update(String id, SeriesRequest request) {
        Long seriesId = parseSeriesId(id);
        Series series = seriesMapper.selectById(seriesId);
        if (series == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, SERIES_NOT_FOUND);
        }
        String name = normalizeName(request == null ? null : request.name());
        validateSlugForUpdate(request == null ? null : request.slug(), series.getSlug());
        String intro = normalizeIntro(request == null ? null : request.intro());
        boolean visible = request != null && Boolean.TRUE.equals(request.visible());
        int sortOrder = request == null || request.sortOrder() == null ? 0 : request.sortOrder();

        List<SeriesPost> existingLinks = listLinks(seriesId);
        List<Long> existingPostIds = existingLinks.stream().map(SeriesPost::getPostId).toList();
        boolean replaceLinks = request != null && request.postIds() != null;
        List<Long> resultingPostIds;
        if (replaceLinks) {
            resultingPostIds = parsePostIds(request.postIds());
            Map<Long, Post> posts = loadPostsIncludingDeleted(resultingPostIds);
            validateNewPosts(resultingPostIds, new HashSet<>(existingPostIds), posts);
            if (visible && countReadable(resultingPostIds, posts) == 0) {
                throw new BusinessException(ErrorCode.PARAM_INVALID, VISIBLE_NEEDS_READABLE);
            }
        } else {
            resultingPostIds = existingPostIds;
            if (visible) {
                Map<Long, Post> posts = loadPostsIncludingDeleted(resultingPostIds);
                if (countReadable(resultingPostIds, posts) == 0) {
                    throw new BusinessException(ErrorCode.PARAM_INVALID, VISIBLE_NEEDS_READABLE);
                }
            }
        }

        series.setName(name);
        series.setIntro(intro);
        series.setVisible(visible);
        series.setSortOrder(sortOrder);
        series.setUpdatedAt(LocalDateTime.now());
        try {
            seriesMapper.updateById(series);
            if (replaceLinks) {
                seriesPostMapper.delete(new QueryWrapper<SeriesPost>().eq("series_id", seriesId));
                saveLinks(seriesId, resultingPostIds);
            }
        } catch (DuplicateKeyException e) {
            throw new BusinessException(ErrorCode.CONFLICT, SLUG_EXISTS);
        }
    }

    private Long parseSeriesId(String id) {
        try {
            return Ids.parse(id);
        } catch (BusinessException e) {
            throw new BusinessException(ErrorCode.NOT_FOUND, SERIES_NOT_FOUND);
        }
    }

    private List<SeriesPost> listLinks(Long seriesId) {
        return seriesPostMapper.selectList(new LambdaQueryWrapper<SeriesPost>()
                .eq(SeriesPost::getSeriesId, seriesId)
                .orderByAsc(SeriesPost::getPosition)
                .orderByAsc(SeriesPost::getPostId));
    }

    private void saveLinks(Long seriesId, List<Long> postIds) {
        for (int i = 0; i < postIds.size(); i++) {
            SeriesPost link = new SeriesPost();
            link.setSeriesId(seriesId);
            link.setPostId(postIds.get(i));
            link.setPosition(i);
            seriesPostMapper.insert(link);
        }
    }

    /** 解析有序文章编号，校验编号格式与重复项；历史失效关联是否存在由 validateNewPosts 判断。 */
    private static List<Long> parsePostIds(List<String> rawPostIds) {
        if (rawPostIds == null) {
            return List.of();
        }
        Set<Long> seen = new HashSet<>();
        List<Long> result = new ArrayList<>();
        for (String rawId : rawPostIds) {
            if (rawId == null || rawId.isBlank()) {
                throw new BusinessException(ErrorCode.PARAM_INVALID, POST_MISSING);
            }
            Long postId;
            try {
                postId = Long.valueOf(rawId.strip());
            } catch (NumberFormatException e) {
                throw new BusinessException(ErrorCode.PARAM_INVALID, POST_MISSING);
            }
            if (!seen.add(postId)) {
                throw new BusinessException(ErrorCode.PARAM_INVALID, DUPLICATE_CHAPTER);
            }
            result.add(postId);
        }
        return result;
    }

    /** 新加入的文章必须存在且未逻辑删除；历史已关联的失效文章允许原样保留或移出。 */
    private static void validateNewPosts(List<Long> postIds, Set<Long> existingPostIds, Map<Long, Post> posts) {
        for (Long postId : postIds) {
            if (existingPostIds.contains(postId)) {
                continue;
            }
            Post post = posts.get(postId);
            if (post == null || Boolean.TRUE.equals(post.getDeleted())) {
                throw new BusinessException(ErrorCode.PARAM_INVALID, POST_MISSING);
            }
        }
    }

    private static long countReadable(List<Long> postIds, Map<Long, Post> posts) {
        return postIds.stream()
                .map(posts::get)
                .filter(Objects::nonNull)
                .filter(post -> !Boolean.TRUE.equals(post.getDeleted()) && post.getPublishedAt() != null)
                .count();
    }

    private Map<Long, Post> loadPostsIncludingDeleted(List<Long> postIds) {
        if (postIds.isEmpty()) {
            return Map.of();
        }
        List<Post> posts = seriesPostMapper.selectPostsByIdsIncludingDeleted(postIds);
        return posts.stream().collect(Collectors.toMap(Post::getId, Function.identity(), (first, second) -> first));
    }

    private Map<Long, PostDraft> loadDrafts(List<Long> postIds) {
        if (postIds.isEmpty()) {
            return Map.of();
        }
        return postDraftMapper.selectByIds(postIds).stream()
                .collect(Collectors.toMap(PostDraft::getPostId, Function.identity()));
    }

    /** 已发布且未删除文章的标签名，用于复用 PostAdminService 的状态判断。 */
    private Map<Long, List<String>> loadPublishedTags(Map<Long, Post> posts) {
        List<Long> publishedIds = posts.values().stream()
                .filter(post -> !Boolean.TRUE.equals(post.getDeleted()) && post.getPublishedAt() != null)
                .map(Post::getId)
                .toList();
        Map<Long, List<String>> tagsByPost = new HashMap<>();
        if (publishedIds.isEmpty()) {
            return tagsByPost;
        }
        for (PostTagName tagName : tagMapper.selectNamesByPostIds(publishedIds)) {
            tagsByPost.computeIfAbsent(tagName.getPostId(), key -> new ArrayList<>()).add(tagName.getName());
        }
        return tagsByPost;
    }

    private AdminSeriesChapter toAdminChapter(Long postId, Post post, PostDraft draft,
                                               Map<Long, List<String>> tagsByPost) {
        if (post == null) {
            String title = draft == null ? "" : draft.getTitle();
            String slug = draft == null ? "" : draft.getSlug();
            return new AdminSeriesChapter(String.valueOf(postId), title, slug, "MISSING", false);
        }
        boolean deleted = Boolean.TRUE.equals(post.getDeleted());
        boolean readable = !deleted && post.getPublishedAt() != null;
        // 标题规则与后台文章列表一致：已发布用发布标题，未发布用草稿标题
        String title = post.getPublishedAt() == null
                ? (draft == null ? post.getTitle() : draft.getTitle())
                : post.getTitle();
        String slug = post.getSlug();
        if (deleted) {
            return new AdminSeriesChapter(String.valueOf(postId), title, slug, "DELETED", false);
        }
        if (draft == null) {
            String state = post.getPublishedAt() == null
                    ? PostState.UNPUBLISHED.name()
                    : PostState.PUBLISHED.name();
            return new AdminSeriesChapter(String.valueOf(postId), title, slug, state, readable);
        }
        PostState state = postAdminService.stateOf(post, draft, tagsByPost.getOrDefault(postId, List.of()));
        return new AdminSeriesChapter(String.valueOf(postId), title, slug, state.name(), readable);
    }

    private static Map<Long, Long> toCountMap(List<SeriesCount> counts) {
        Map<Long, Long> result = new HashMap<>();
        for (SeriesCount count : counts) {
            result.put(count.getSeriesId(), count.getCount());
        }
        return result;
    }

    private static String normalizeName(String rawName) {
        String name = rawName == null ? "" : rawName.strip();
        if (name.isEmpty()) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "请输入专栏名称");
        }
        if (name.length() > MAX_NAME_LENGTH) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "专栏名称不能超过 100 字");
        }
        return name;
    }

    private static String normalizeRequiredSlug(String rawSlug) {
        String slug = rawSlug == null ? "" : rawSlug.strip();
        if (slug.isEmpty()) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "请输入专栏地址名");
        }
        validateSlugFormat(slug);
        return slug;
    }

    private static void validateSlugForUpdate(String rawSlug, String existingSlug) {
        if (rawSlug == null) {
            return;
        }
        String slug = normalizeRequiredSlug(rawSlug);
        if (!slug.equals(existingSlug)) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, SLUG_FIXED);
        }
    }

    private static void validateSlugFormat(String slug) {
        if (slug.length() > MAX_SLUG_LENGTH) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "专栏地址名不能超过 120 个字符");
        }
        if (!SLUG_PATTERN.matcher(slug).matches()) {
            throw new BusinessException(ErrorCode.PARAM_INVALID,
                    "专栏地址名只能使用小写字母、数字和单个连字符，且不能以连字符开头或结尾");
        }
    }

    private static String normalizeIntro(String rawIntro) {
        String intro = rawIntro == null ? "" : rawIntro;
        if (intro.length() > MAX_INTRO_LENGTH) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "专栏简介不能超过 500 字");
        }
        return intro;
    }

    private static String introOf(Series series) {
        return series.getIntro() == null ? "" : series.getIntro();
    }

    private static int sortOrderOf(Series series) {
        return series.getSortOrder() == null ? 0 : series.getSortOrder();
    }
}
