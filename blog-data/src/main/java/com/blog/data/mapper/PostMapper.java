package com.blog.data.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.blog.data.entity.Post;
import com.blog.data.projection.AdminPostRow;
import org.apache.ibatis.annotations.Param;

import java.util.List;

public interface PostMapper extends BaseMapper<Post> {

    /**
     * 已发布文章的分页查询：置顶文章排最前，其余按发布时间倒序。
     * tagId 为空表示不按标签筛选。
     */
    Page<Post> selectPublishedPage(Page<Post> page,
                                  @Param("tagId") Long tagId);

    Page<AdminPostRow> selectAdminPage(Page<AdminPostRow> page, @Param("state") String state);

    int updatePublicationState(@Param("ids") List<Long> ids, @Param("state") String state);

    int ngramTokenSize();

    /** 按关键词搜索已发布文章，匹配标题、摘要、正文或标签名，按发布时间倒序，最多返回 limit 条。 */
    List<Post> searchPublished(@Param("keyword") String keyword, @Param("term") String term, @Param("limit") int limit);
}
