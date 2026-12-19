package com.blog.service.interaction;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.Comment;
import com.blog.data.entity.Post;
import com.blog.data.entity.User;
import com.blog.data.mapper.CommentMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.UserMapper;
import com.blog.service.model.CommentItem;
import com.blog.service.support.Ids;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** 文章评论：查询与发表。发表需要读者登录。 */
@Service
public class CommentService {

    private static final String FALLBACK_NICKNAME = "读者";

    private final CommentMapper commentMapper;
    private final PostMapper postMapper;
    private final UserMapper userMapper;

    public CommentService(CommentMapper commentMapper, PostMapper postMapper, UserMapper userMapper) {
        this.commentMapper = commentMapper;
        this.postMapper = postMapper;
        this.userMapper = userMapper;
    }

    /** 发表一条评论。文章未发布或不存在时报不存在。 */
    @Transactional
    public CommentItem add(String postId, Long userId, String content) {
        Long id = requirePublicPost(postId);
        Comment comment = new Comment();
        comment.setPostId(id);
        comment.setUserId(userId);
        comment.setContent(content);
        comment.setCreatedAt(LocalDateTime.now());
        comment.setVisible(true);
        commentMapper.insert(comment);
        return toItem(comment, nicknameOf(userId));
    }

    /** 一篇文章的全部评论，按时间从旧到新。文章不存在、未发布或已删除时报不存在。 */
    public List<CommentItem> list(String postId) {
        Long id = requirePublicPost(postId);
        List<Comment> comments = commentMapper.selectList(new LambdaQueryWrapper<Comment>()
                .eq(Comment::getPostId, id)
                .eq(Comment::getVisible, true)
                .orderByAsc(Comment::getCreatedAt));
        if (comments.isEmpty()) {
            return List.of();
        }
        Set<Long> userIds = comments.stream().map(Comment::getUserId).collect(Collectors.toSet());
        Map<Long, String> nicknames = userMapper.selectList(new LambdaQueryWrapper<User>()
                        .select(User::getId, User::getNickname)
                        .in(User::getId, userIds))
                .stream()
                .collect(Collectors.toMap(User::getId, User::getNickname));
        return comments.stream()
                .map(c -> toItem(c, nicknames.getOrDefault(c.getUserId(), FALLBACK_NICKNAME)))
                .toList();
    }

    /** 文章已发布且未逻辑删除时才对外可见；查询与发表共用同一判断。 */
    private Long requirePublicPost(String postId) {
        Long id = Ids.parse(postId);
        boolean exists = postMapper.selectCount(new LambdaQueryWrapper<Post>()
                .eq(Post::getId, id)
                .isNotNull(Post::getPublishedAt)) > 0;
        if (!exists) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文章不存在");
        }
        return id;
    }

    private String nicknameOf(Long userId) {
        User user = userMapper.selectOne(new LambdaQueryWrapper<User>()
                .select(User::getId, User::getNickname)
                .eq(User::getId, userId));
        return user == null ? FALLBACK_NICKNAME : user.getNickname();
    }

    private CommentItem toItem(Comment comment, String nickname) {
        return new CommentItem(
                String.valueOf(comment.getId()),
                nickname,
                comment.getContent(),
                comment.getCreatedAt());
    }
}
