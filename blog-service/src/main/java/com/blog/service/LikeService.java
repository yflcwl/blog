package com.blog.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.Post;
import com.blog.data.entity.PostLike;
import com.blog.data.mapper.PostLikeMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.service.model.LikeResult;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 点赞与取消点赞。 */
@Service
public class LikeService {

    private final PostMapper postMapper;
    private final PostLikeMapper postLikeMapper;

    public LikeService(PostMapper postMapper, PostLikeMapper postLikeMapper) {
        this.postMapper = postMapper;
        this.postLikeMapper = postLikeMapper;
    }

    /** 同一个浏览器标识对同一篇文章再次请求时表示取消点赞。文章未发布或不存在时报不存在。 */
    @Transactional
    public LikeResult toggle(String postId, String clientId) {
        Long id;
        try {
            id = Long.valueOf(postId);
        } catch (NumberFormatException e) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文章不存在");
        }
        Post post = postMapper.selectOne(new LambdaQueryWrapper<Post>()
                .eq(Post::getId, id)
                .isNotNull(Post::getPublishedAt));
        if (post == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文章不存在");
        }
        QueryWrapper<PostLike> record = new QueryWrapper<PostLike>()
                .eq("post_id", id)
                .eq("client_id", clientId);
        boolean liked;
        if (postLikeMapper.selectOne(record) != null) {
            postLikeMapper.delete(record);
            changeLikes(id, "-");
            liked = false;
        } else {
            PostLike like = new PostLike();
            like.setPostId(id);
            like.setClientId(clientId);
            postLikeMapper.insert(like);
            changeLikes(id, "+");
            liked = true;
        }
        return new LikeResult(liked, postMapper.selectById(id).getLikes());
    }

    // 在数据库中原地加减，避免“读出再加一”在并发时丢计数
    private void changeLikes(Long id, String operator) {
        postMapper.update(new LambdaUpdateWrapper<Post>()
                .eq(Post::getId, id)
                .setSql("likes = likes " + operator + " 1"));
    }
}
