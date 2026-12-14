package com.blog.service.interaction;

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
import com.blog.service.support.Ids;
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

    /** 同一个读者对同一篇文章再次请求时表示取消点赞。文章未发布或不存在时报不存在。 */
    @Transactional
    public LikeResult toggle(String postId, Long userId) {
        Long id = Ids.parse(postId);
        boolean exists = postMapper.selectCount(new LambdaQueryWrapper<Post>()
                .eq(Post::getId, id)
                .isNotNull(Post::getPublishedAt)) > 0;
        if (!exists) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文章不存在");
        }
        QueryWrapper<PostLike> record = new QueryWrapper<PostLike>()
                .eq("post_id", id)
                .eq("user_id", userId);
        boolean liked;
        if (postLikeMapper.delete(record) > 0) {
            changeLikes(id, "-");
            liked = false;
        } else {
            PostLike like = new PostLike();
            like.setPostId(id);
            like.setUserId(userId);
            postLikeMapper.insert(like);
            changeLikes(id, "+");
            liked = true;
        }
        Post latest = postMapper.selectOne(new LambdaQueryWrapper<Post>()
                .select(Post::getLikes)
                .eq(Post::getId, id));
        return new LikeResult(liked, latest == null ? 0 : latest.getLikes());
    }

    // 在数据库中原地加减，避免“读出再加一”在并发时丢计数
    private void changeLikes(Long id, String operator) {
        postMapper.update(new LambdaUpdateWrapper<Post>()
                .eq(Post::getId, id)
                .setSql("likes = likes " + operator + " 1"));
    }
}
