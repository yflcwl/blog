package com.blog.data.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.blog.data.entity.Post;
import com.blog.data.entity.PostFavorite;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;

public interface PostFavoriteMapper extends BaseMapper<PostFavorite> {

    /** 已收藏时忽略，不更新原收藏时间；并发首次收藏由主键约束保证只成功一行。 */
    int insertIgnore(@Param("userId") Long userId,
                     @Param("postId") Long postId,
                     @Param("createdAt") LocalDateTime createdAt);

    /** 当前读者收藏且当前公开可读的文章，按收藏时间和文章编号稳定倒序分页。 */
    Page<Post> selectFavoritePage(Page<Post> page, @Param("userId") Long userId);
}
