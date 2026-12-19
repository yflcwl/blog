package com.blog.service.interaction;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.Post;
import com.blog.data.entity.PostFavorite;
import com.blog.data.mapper.PostFavoriteMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.service.model.FavoriteState;
import com.blog.service.model.PageResult;
import com.blog.service.model.PostSummary;
import com.blog.service.post.PostQueryService;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

/** 读者收藏：查询状态、收藏、取消收藏与个人收藏列表。 */
@Service
public class FavoriteService {

    private final PostMapper postMapper;
    private final PostFavoriteMapper postFavoriteMapper;
    private final PostQueryService postQueryService;

    public FavoriteService(PostMapper postMapper, PostFavoriteMapper postFavoriteMapper,
                           PostQueryService postQueryService) {
        this.postMapper = postMapper;
        this.postFavoriteMapper = postFavoriteMapper;
        this.postQueryService = postQueryService;
    }

    /** 读取当前读者对一篇文章的收藏状态。文章未发布、已删除或不存在时报不存在。 */
    public FavoriteState status(String postId, Long userId) {
        Long id = requirePublicPost(postId);
        boolean favorited = postFavoriteMapper.selectCount(new LambdaQueryWrapper<PostFavorite>()
                .eq(PostFavorite::getPostId, id)
                .eq(PostFavorite::getUserId, userId)) > 0;
        return new FavoriteState(favorited);
    }

    /** 确保当前读者已收藏。重复请求保持幂等，不更新原收藏时间，也不改变文章点赞数。 */
    public FavoriteState add(String postId, Long userId) {
        Long id = requirePublicPost(postId);
        postFavoriteMapper.insertIgnore(userId, id, LocalDateTime.now());
        return new FavoriteState(true);
    }

    /** 确保当前读者取消收藏。文章已失效或已删除时也允许清理，非法编号按参数错误处理。 */
    public FavoriteState remove(String postId, Long userId) {
        Long id = parseId(postId, ErrorCode.PARAM_INVALID, "参数不合法");
        postFavoriteMapper.delete(new LambdaQueryWrapper<PostFavorite>()
                .eq(PostFavorite::getUserId, userId)
                .eq(PostFavorite::getPostId, id));
        return new FavoriteState(false);
    }

    /** 当前读者收藏且当前公开可读的文章分页，过滤在分页与总数统计之前完成。 */
    public PageResult<PostSummary> list(int page, int size, Long userId) {
        Page<Post> result = postFavoriteMapper.selectFavoritePage(new Page<>(page, size), userId);
        return new PageResult<>(postQueryService.toSummaries(result.getRecords()), page, size, result.getTotal());
    }

    /** 文章已发布且未逻辑删除时才对外可见；查询与收藏共用同一判断。 */
    private Long requirePublicPost(String postId) {
        Long id = parseId(postId, ErrorCode.NOT_FOUND, "文章不存在");
        boolean exists = postMapper.selectCount(new LambdaQueryWrapper<Post>()
                .eq(Post::getId, id)
                .isNotNull(Post::getPublishedAt)) > 0;
        if (!exists) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文章不存在");
        }
        return id;
    }

    private static Long parseId(String postId, ErrorCode errorCode, String message) {
        try {
            return Long.valueOf(postId);
        } catch (NumberFormatException e) {
            throw new BusinessException(errorCode, message);
        }
    }
}
