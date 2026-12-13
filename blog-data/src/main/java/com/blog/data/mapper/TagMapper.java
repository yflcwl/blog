package com.blog.data.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.blog.data.entity.Tag;
import com.blog.data.projection.TagCount;

import java.util.List;

public interface TagMapper extends BaseMapper<Tag> {

    /** 每个标签下的已发布文章数，按文章数倒序。没有已发布文章的标签不出现。 */
    List<TagCount> selectTagCounts();
}
