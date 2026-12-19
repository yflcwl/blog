package com.blog.data.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.blog.data.entity.PostViewDaily;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDate;
import java.util.List;

public interface PostViewDailyMapper extends BaseMapper<PostViewDaily> {

    /** 对应日期和文章的阅读次数加一，行不存在时插入。 */
    int upsertIncrement(@Param("viewDate") LocalDate viewDate, @Param("postId") Long postId);

    /** 日汇总中最早有记录的日期，没有任何数据时返回 null。 */
    LocalDate selectEarliestDate();

    /** 指定日期区间内的全部日汇总行。 */
    List<PostViewDaily> selectBetween(@Param("startDate") LocalDate startDate,
                                      @Param("endDate") LocalDate endDate);

    /** 区间内阅读次数最多的公开文章，按次数倒序、文章编号升序。 */
    List<TopPostRow> selectTopPosts(@Param("startDate") LocalDate startDate,
                                    @Param("endDate") LocalDate endDate,
                                    @Param("limit") int limit);

    /** 热门文章排行查询结果。 */
    class TopPostRow {

        private Long id;
        private String slug;
        private String title;
        private Long count;

        public Long getId() { return id; }
        public void setId(Long id) { this.id = id; }
        public String getSlug() { return slug; }
        public void setSlug(String slug) { this.slug = slug; }
        public String getTitle() { return title; }
        public void setTitle(String title) { this.title = title; }
        public Long getCount() { return count; }
        public void setCount(Long count) { this.count = count; }
    }
}
