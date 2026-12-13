package com.blog.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blog.data.entity.Post;
import com.blog.data.mapper.CategoryMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.service.model.ArchiveMonth;
import com.blog.service.model.ArchivePost;
import com.blog.service.model.ArchiveYear;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** 归档：已发布文章按年、月分组。数据库只负责按时间倒序取出，分组在这里完成。 */
@Service
public class ArchiveService {

    private final PostMapper postMapper;
    private final CategoryMapper categoryMapper;

    public ArchiveService(PostMapper postMapper, CategoryMapper categoryMapper) {
        this.postMapper = postMapper;
        this.categoryMapper = categoryMapper;
    }

    /** 年份从新到旧，同一年中月份从新到旧，同一月中文章从新到旧。 */
    public List<ArchiveYear> archive() {
        List<Post> posts = postMapper.selectList(new LambdaQueryWrapper<Post>()
                .select(Post::getId, Post::getSlug, Post::getTitle, Post::getPublishedAt, Post::getCategoryId)
                .isNotNull(Post::getPublishedAt)
                .orderByDesc(Post::getPublishedAt)
                .orderByDesc(Post::getId));
        Map<Long, String> categoryNames = CategoryNames.byId(categoryMapper);

        // 查询结果已经从新到旧，按出现顺序放入即可保持这个顺序
        Map<Integer, Map<Integer, List<ArchivePost>>> byYear = new LinkedHashMap<>();
        for (Post post : posts) {
            int year = post.getPublishedAt().getYear();
            int month = post.getPublishedAt().getMonthValue();
            byYear.computeIfAbsent(year, y -> new LinkedHashMap<>())
                    .computeIfAbsent(month, m -> new ArrayList<>())
                    .add(new ArchivePost(String.valueOf(post.getId()), post.getSlug(), post.getTitle(),
                            post.getPublishedAt(),
                            post.getCategoryId() == null ? null : categoryNames.get(post.getCategoryId())));
        }
        return byYear.entrySet().stream()
                .map(year -> new ArchiveYear(year.getKey(), year.getValue().entrySet().stream()
                        .map(month -> new ArchiveMonth(month.getKey(), month.getValue()))
                        .toList()))
                .toList();
    }
}
