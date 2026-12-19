package com.blog.service.post;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.Post;
import com.blog.data.entity.Series;
import com.blog.data.mapper.SeriesMapper;
import com.blog.data.mapper.SeriesPostMapper;
import com.blog.data.projection.SeriesCount;
import com.blog.service.model.SeriesChapter;
import com.blog.service.model.SeriesDetail;
import com.blog.service.model.SeriesSummaryItem;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** 读者看到的专栏查询：公开列表与公开详情，只展示已发布未删除文章且只读发布版本。 */
@Service
public class SeriesService {

    private static final String SERIES_NOT_FOUND = "专栏不存在";

    private final SeriesMapper seriesMapper;
    private final SeriesPostMapper seriesPostMapper;

    public SeriesService(SeriesMapper seriesMapper, SeriesPostMapper seriesPostMapper) {
        this.seriesMapper = seriesMapper;
        this.seriesPostMapper = seriesPostMapper;
    }

    /** 公开专栏列表：只返回可见且可读章数大于零的专栏，批量统计可读章数。 */
    public List<SeriesSummaryItem> listVisible() {
        List<Series> visibleSeries = seriesMapper.selectList(new LambdaQueryWrapper<Series>()
                .eq(Series::getVisible, true)
                .orderByAsc(Series::getSortOrder)
                .orderByAsc(Series::getId));
        if (visibleSeries.isEmpty()) {
            return List.of();
        }
        List<Long> seriesIds = visibleSeries.stream().map(Series::getId).toList();
        Map<Long, Long> readableCounts = toCountMap(
                seriesPostMapper.countReadableBySeriesIds(seriesIds));
        return visibleSeries.stream()
                .map(series -> new SeriesSummaryItem(
                        String.valueOf(series.getId()),
                        series.getName(),
                        series.getSlug(),
                        introOf(series),
                        readableCounts.getOrDefault(series.getId(), 0L)))
                .filter(item -> item.chapterCount() > 0)
                .toList();
    }

    /** 公开专栏详情：隐藏、不存在或没有可读章节都按不存在处理。 */
    public SeriesDetail getVisible(String slug) {
        Series series = seriesMapper.selectOne(new LambdaQueryWrapper<Series>()
                .eq(Series::getSlug, slug)
                .eq(Series::getVisible, true));
        if (series == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, SERIES_NOT_FOUND);
        }
        List<Post> chapterPosts = seriesPostMapper.selectPublicChapters(series.getId());
        if (chapterPosts.isEmpty()) {
            throw new BusinessException(ErrorCode.NOT_FOUND, SERIES_NOT_FOUND);
        }
        List<SeriesChapter> chapters = chapterPosts.stream()
                .map(post -> new SeriesChapter(
                        String.valueOf(post.getId()),
                        post.getSlug(),
                        post.getTitle()))
                .toList();
        return new SeriesDetail(
                series.getName(),
                series.getSlug(),
                introOf(series),
                chapters.size(),
                chapters);
    }

    private static Map<Long, Long> toCountMap(List<SeriesCount> counts) {
        Map<Long, Long> result = new HashMap<>();
        for (SeriesCount count : counts) {
            result.put(count.getSeriesId(), count.getCount());
        }
        return result;
    }

    private static String introOf(Series series) {
        return series.getIntro() == null ? "" : series.getIntro();
    }
}
