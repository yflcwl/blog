package com.blog.data.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.blog.data.entity.Post;
import com.blog.data.entity.SeriesPost;
import com.blog.data.projection.SeriesCount;
import org.apache.ibatis.annotations.Param;

import java.util.List;

public interface SeriesPostMapper extends BaseMapper<SeriesPost> {

    /** 一批专栏各自关联的总章数（包含已删除或缺失的文章），按专栏分组。 */
    List<SeriesCount> countBySeriesIds(@Param("seriesIds") List<Long> seriesIds);

    /** 一批专栏各自的可读章数：文章已发布且未逻辑删除。 */
    List<SeriesCount> countReadableBySeriesIds(@Param("seriesIds") List<Long> seriesIds);

    /** 公开专栏目录：只包含已发布且未逻辑删除的文章，按 position 顺序，只读发布版本的标题和地址名。 */
    List<Post> selectPublicChapters(@Param("seriesId") Long seriesId);

    /** 按编号批量读取文章（包含已逻辑删除的行），用于后台识别失效章节。 */
    List<Post> selectPostsByIdsIncludingDeleted(@Param("postIds") List<Long> postIds);
}
