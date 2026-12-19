package com.blog.service.post;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.Post;
import com.blog.data.entity.PostViewDaily;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostViewDailyMapper;
import com.blog.data.mapper.PostViewDedupeMapper;
import com.blog.service.model.DashboardDay;
import com.blog.service.model.DashboardResponse;
import com.blog.service.model.DashboardTopPost;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * 阅读统计：公开阅读上报的去重计数，以及后台近七日看板。
 * 去重按两次成功计数的时间差判断，跨午夜不重置；日汇总日期按站点时区计算。
 */
@Service
public class ReadingStatsService {

    private static final Pattern VISITOR_ID_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{16,64}$");
    private static final Duration DEDUPE_WINDOW = Duration.ofMinutes(30);
    private static final int DASHBOARD_DAYS = 7;
    private static final int TOP_POST_LIMIT = 5;

    private final PostMapper postMapper;
    private final PostViewDedupeMapper postViewDedupeMapper;
    private final PostViewDailyMapper postViewDailyMapper;
    private final ZoneId zoneId;

    public ReadingStatsService(PostMapper postMapper, PostViewDedupeMapper postViewDedupeMapper,
                               PostViewDailyMapper postViewDailyMapper, ReadingStatsProperties properties) {
        this.postMapper = postMapper;
        this.postViewDedupeMapper = postViewDedupeMapper;
        this.postViewDailyMapper = postViewDailyMapper;
        this.zoneId = properties.zoneId();
    }

    /** 记录一次公开文章阅读上报，now 由调用方提供（控制器使用服务端当前时间）。 */
    @Transactional
    public boolean record(String postId, String visitorId, Instant now) {
        if (visitorId == null || !VISITOR_ID_PATTERN.matcher(visitorId).matches()) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "访客标识不合法");
        }
        Long id = parsePostId(postId);
        boolean publicPost = postMapper.selectCount(new LambdaQueryWrapper<Post>()
                .eq(Post::getId, id)
                .isNotNull(Post::getPublishedAt)) > 0;
        if (!publicPost) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文章不存在");
        }

        // 数据库列是秒精度的 DATETIME，统一截断到秒后再比较，避免写入时的精度差异影响窗口边界
        Instant effectiveNow = now.truncatedTo(ChronoUnit.SECONDS);
        LocalDateTime nowUtc = LocalDateTime.ofInstant(effectiveNow, ZoneOffset.UTC);
        LocalDateTime threshold = nowUtc.minus(DEDUPE_WINDOW);
        // 先无锁读取去重记录，再按情况插入或条件更新：
        // 首次并发写入依赖唯一键只让一个请求返回 1；已存在且满窗口时条件更新只会让一个请求返回 1。
        // 避免对不存在的行先执行 UPDATE 产生间隙锁，也避免 INSERT 后再 UPDATE 的锁升级死锁。
        LocalDateTime lastCountedAt = postViewDedupeMapper.selectLastCountedAt(id, visitorId);
        boolean counted;
        if (lastCountedAt == null) {
            counted = postViewDedupeMapper.insertIfAbsent(id, visitorId, nowUtc) > 0;
        } else if (lastCountedAt.isAfter(threshold)) {
            return false;
        } else {
            counted = postViewDedupeMapper.advanceIfExpired(id, visitorId, nowUtc, threshold) > 0;
        }
        if (!counted) {
            return false;
        }
        LocalDate viewDate = LocalDate.ofInstant(now, zoneId);
        postViewDailyMapper.upsertIncrement(viewDate, id);
        return true;
    }

    /** 使用当前时间生成后台看板。 */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public DashboardResponse dashboard() {
        return dashboard(Instant.now());
    }

    /** 按指定时间生成后台看板，便于测试控制“今日”和七日窗口。 */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public DashboardResponse dashboard(Instant now) {
        LocalDate today = LocalDate.ofInstant(now, zoneId);
        LocalDate windowStart = today.minusDays(DASHBOARD_DAYS - 1L);
        LocalDate earliestDate = postViewDailyMapper.selectEarliestDate();
        LocalDate startDate = earliestDate == null ? today : earliestDate;

        List<PostViewDaily> rows = postViewDailyMapper.selectBetween(windowStart, today);
        Map<LocalDate, Long> countsByDate = new HashMap<>();
        long todayCount = 0;
        long sevenDayCount = 0;
        for (PostViewDaily row : rows) {
            int count = row.getViewCount() == null ? 0 : row.getViewCount();
            countsByDate.merge(row.getViewDate(), (long) count, Long::sum);
            sevenDayCount += count;
            if (today.equals(row.getViewDate())) {
                todayCount += count;
            }
        }

        List<DashboardDay> days = new ArrayList<>(DASHBOARD_DAYS);
        for (int i = 0; i < DASHBOARD_DAYS; i++) {
            LocalDate date = windowStart.plusDays(i);
            long count = countsByDate.getOrDefault(date, 0L);
            days.add(new DashboardDay(date.toString(), count, !date.isBefore(startDate)));
        }

        List<DashboardTopPost> topPosts = postViewDailyMapper.selectTopPosts(windowStart, today, TOP_POST_LIMIT)
                .stream()
                .map(row -> new DashboardTopPost(
                        String.valueOf(row.getId()),
                        row.getSlug(),
                        row.getTitle(),
                        row.getCount() == null ? 0L : row.getCount()))
                .toList();
        return new DashboardResponse(startDate.toString(), todayCount, sevenDayCount, days, topPosts);
    }

    private static Long parsePostId(String postId) {
        try {
            return Long.valueOf(postId);
        } catch (NumberFormatException e) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文章不存在");
        }
    }
}
