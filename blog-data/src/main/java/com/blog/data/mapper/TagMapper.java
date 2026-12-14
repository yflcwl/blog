package com.blog.data.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.blog.data.entity.Tag;
import com.blog.data.projection.PostTagName;
import com.blog.data.projection.TagCount;
import org.apache.ibatis.annotations.Param;

import java.util.List;

public interface TagMapper extends BaseMapper<Tag> {

    /** 每个标签下的已发布文章数，按文章数倒序。没有已发布文章的标签不出现。 */
    List<TagCount> selectTagCounts();

    /** 后台标签列表：全部标签及已发布未删除文章数，按文章数倒序、名称升序。 */
    List<TagCount> selectAdminTagCounts();

    /** 一批文章各自带有的标签名称，按标签名称排序。 */
    List<PostTagName> selectNamesByPostIds(@Param("postIds") List<Long> postIds);
}
