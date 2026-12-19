package com.blog.service.interaction;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.Comment;
import com.blog.data.entity.Post;
import com.blog.data.entity.PostDraft;
import com.blog.data.entity.User;
import com.blog.data.mapper.CommentMapper;
import com.blog.data.mapper.PostDraftMapper;
import com.blog.data.mapper.UserMapper;
import com.blog.service.model.AdminCommentItem;
import com.blog.service.model.PageResult;
import com.blog.service.support.Ids;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/** 后台评论管理：分页查看评论，按目标状态隐藏或恢复评论。不删除评论记录。 */
@Service
public class AdminCommentService {

    private static final String FALLBACK_NICKNAME = "读者";
    private static final String UNNAMED_POST = "未命名文章";
    private static final String DELETED_POST_TITLE = "文章已删除";
    private static final String MISSING_POST_TITLE = "文章不存在";
    private static final String COMMENT_NOT_FOUND = "评论不存在";

    private final CommentMapper commentMapper;
    private final PostDraftMapper postDraftMapper;
    private final UserMapper userMapper;

    public AdminCommentService(CommentMapper commentMapper, PostDraftMapper postDraftMapper, UserMapper userMapper) {
        this.commentMapper = commentMapper;
        this.postDraftMapper = postDraftMapper;
        this.userMapper = userMapper;
    }

    /** 后台评论分页列表：先按可选文章、可见状态过滤再分页，按创建时间与编号倒序。 */
    public PageResult<AdminCommentItem> list(int page, int size, Long postId, Boolean visible) {
        Page<Comment> result = commentMapper.selectPage(new Page<>(page, size),
                new LambdaQueryWrapper<Comment>()
                        .eq(postId != null, Comment::getPostId, postId)
                        .eq(visible != null, Comment::getVisible, visible)
                        .orderByDesc(Comment::getCreatedAt)
                        .orderByDesc(Comment::getId));
        List<Comment> records = result.getRecords();
        if (records.isEmpty()) {
            return new PageResult<>(List.of(), page, size, result.getTotal());
        }
        List<Long> postIds = new ArrayList<>(records.stream().map(Comment::getPostId).collect(Collectors.toSet()));
        Map<Long, Post> posts = commentMapper.selectPostsByIdsIncludingDeleted(postIds).stream()
                .collect(Collectors.toMap(Post::getId, Function.identity(), (first, second) -> first));
        Map<Long, PostDraft> drafts = postDraftMapper.selectByIds(postIds).stream()
                .collect(Collectors.toMap(PostDraft::getPostId, Function.identity()));
        Set<Long> userIds = records.stream().map(Comment::getUserId).collect(Collectors.toSet());
        Map<Long, String> nicknames = userMapper.selectList(new LambdaQueryWrapper<User>()
                        .select(User::getId, User::getNickname)
                        .in(User::getId, userIds))
                .stream()
                .collect(Collectors.toMap(User::getId, user -> nicknameOf(user.getNickname())));
        List<AdminCommentItem> items = records.stream()
                .map(comment -> toItem(comment, posts.get(comment.getPostId()),
                        drafts.get(comment.getPostId()),
                        nicknames.getOrDefault(comment.getUserId(), FALLBACK_NICKNAME)))
                .toList();
        return new PageResult<>(items, page, size, result.getTotal());
    }

    /** 按目标状态设置评论可见性；重复请求结果一致。未知或非法编号按评论不存在处理。 */
    @Transactional
    public void updateVisibility(String id, Boolean visible) {
        if (visible == null) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "参数不合法");
        }
        Long commentId = parseCommentId(id);
        Comment comment = commentMapper.selectById(commentId);
        if (comment == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, COMMENT_NOT_FOUND);
        }
        commentMapper.update(null, new LambdaUpdateWrapper<Comment>()
                .eq(Comment::getId, commentId)
                .set(Comment::getVisible, visible));
    }

    private static Long parseCommentId(String id) {
        try {
            return Ids.parse(id);
        } catch (BusinessException e) {
            throw new BusinessException(ErrorCode.NOT_FOUND, COMMENT_NOT_FOUND);
        }
    }

    private static AdminCommentItem toItem(Comment comment, Post post, PostDraft draft, String nickname) {
        boolean deleted = post != null && Boolean.TRUE.equals(post.getDeleted());
        boolean postReadable = post != null && !deleted && post.getPublishedAt() != null;
        String postTitle;
        String postSlug = null;
        if (post == null) {
            postTitle = MISSING_POST_TITLE;
        } else if (deleted) {
            postTitle = DELETED_POST_TITLE;
        } else if (postReadable) {
            postTitle = titleOrFallback(post.getTitle());
            postSlug = post.getSlug();
        } else {
            postTitle = titleOrFallback(draft == null ? post.getTitle() : draft.getTitle());
        }
        return new AdminCommentItem(
                String.valueOf(comment.getId()),
                String.valueOf(comment.getPostId()),
                postTitle,
                postSlug,
                nicknameOf(nickname),
                comment.getContent(),
                comment.getCreatedAt(),
                Boolean.TRUE.equals(comment.getVisible()),
                postReadable);
    }

    private static String titleOrFallback(String title) {
        return title == null || title.isBlank() ? UNNAMED_POST : title;
    }

    private static String nicknameOf(String nickname) {
        return nickname == null || nickname.isBlank() ? FALLBACK_NICKNAME : nickname;
    }
}
