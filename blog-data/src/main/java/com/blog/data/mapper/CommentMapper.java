package com.blog.data.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.blog.data.entity.Comment;
import com.blog.data.entity.Post;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

public interface CommentMapper extends BaseMapper<Comment> {

    /**
     * 按编号批量读取文章（包含已逻辑删除的行），供后台评论列表判断文章是否仍可公开。
     * 不走 MyBatis-Plus 的逻辑删除过滤，保留 deleted 标记。
     */
    @Select("""
            <script>
            SELECT p.id, p.slug, p.title, p.published_at, p.deleted
            FROM post p
            WHERE p.id IN
            <foreach collection="postIds" item="postId" open="(" separator="," close=")">
                #{postId}
            </foreach>
            </script>
            """)
    List<Post> selectPostsByIdsIncludingDeleted(@Param("postIds") List<Long> postIds);
}
