package com.blog.data.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.blog.data.entity.PostViewDedupe;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;

public interface PostViewDedupeMapper extends BaseMapper<PostViewDedupe> {

    /** 读取某个文章与浏览器标识最近一次成功计数时间，没有记录时返回 null。 */
    LocalDateTime selectLastCountedAt(@Param("postId") Long postId,
                                      @Param("visitorId") String visitorId);

    /** 已存在记录且距上次计数满 30 分钟时更新计数时间；忽略的请求不修改原时间。 */
    int advanceIfExpired(@Param("postId") Long postId,
                         @Param("visitorId") String visitorId,
                         @Param("now") LocalDateTime now,
                         @Param("threshold") LocalDateTime threshold);

    /** 首次写入去重记录。唯一键冲突时忽略并返回 0，与条件更新一起保证并发只计一次。 */
    int insertIfAbsent(@Param("postId") Long postId,
                       @Param("visitorId") String visitorId,
                       @Param("now") LocalDateTime now);
}
