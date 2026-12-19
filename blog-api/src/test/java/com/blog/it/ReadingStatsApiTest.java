package com.blog.it;

import com.blog.data.entity.Post;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import com.blog.service.model.DashboardDay;
import com.blog.service.model.DashboardResponse;
import com.blog.service.model.DashboardTopPost;
import com.blog.service.post.ReadingStatsProperties;
import com.blog.service.post.ReadingStatsService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.instanceOf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 阅读统计：上报去重、站点时区日汇总、看板统计与权限。 */
class ReadingStatsApiTest extends IntegrationTestBase {

    private static final String VISITOR_A = "visitor-00000001";
    private static final String VISITOR_B = "visitor-00000002";
    private static final String VISITOR_C = "visitor-00000003";
    private static final ZoneId SHANGHAI = ZoneId.of("Asia/Shanghai");

    @Autowired PostMapper postMapper;
    @Autowired PostTagMapper postTagMapper;
    @Autowired ReadingStatsService readingStatsService;

    @Test
    void reportsFollowThirtyMinuteWindowAndIgnoredRequestDoesNotExtendIt() {
        Post post = TestData.post(postMapper, postTagMapper, "stats-main", true);
        Post other = TestData.post(postMapper, postTagMapper, "stats-other", true);
        Instant tenOClock = Instant.parse("2026-12-13T02:00:00Z");

        assertThat(record(post, VISITOR_A, tenOClock)).isTrue();
        assertThat(record(post, VISITOR_A, tenOClock.plus(Duration.ofMinutes(29)))).isFalse();
        // 10:29 被忽略的请求不能把窗口顺延到 10:59
        assertThat(jdbcTemplate.queryForObject(
                "SELECT last_counted_at FROM post_view_dedupe WHERE post_id = ? AND visitor_id = ?",
                LocalDateTime.class, post.getId(), VISITOR_A))
                .isEqualTo(LocalDateTime.ofInstant(tenOClock, java.time.ZoneOffset.UTC));
        assertThat(record(post, VISITOR_A, tenOClock.plus(Duration.ofMinutes(30)))).isTrue();
        assertThat(record(post, VISITOR_A, tenOClock.plus(Duration.ofMinutes(59)))).isFalse();

        // 不同浏览器分别计数；甲访问另一篇也单独计数
        assertThat(record(post, VISITOR_B, tenOClock.plus(Duration.ofMinutes(30)))).isTrue();
        assertThat(record(other, VISITOR_A, tenOClock.plus(Duration.ofMinutes(30)))).isTrue();

        assertThat(dailyCount(post.getId(), LocalDate.of(2026, 12, 13))).isEqualTo(3);
        assertThat(dailyCount(other.getId(), LocalDate.of(2026, 12, 13))).isEqualTo(1);
    }

    @Test
    void concurrentFirstReportsOnlyCountOnce() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "stats-concurrent", true);
        Instant now = Instant.parse("2026-12-13T02:00:00Z");
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService executor = Executors.newFixedThreadPool(2);
        try {
            Callable<Boolean> task = () -> {
                ready.countDown();
                start.await(5, TimeUnit.SECONDS);
                return readingStatsService.record(String.valueOf(post.getId()), VISITOR_A, now);
            };
            Future<Boolean> first = executor.submit(task);
            Future<Boolean> second = executor.submit(task);
            assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            start.countDown();

            List<Boolean> results = List.of(
                    first.get(10, TimeUnit.SECONDS),
                    second.get(10, TimeUnit.SECONDS));
            assertThat(results).containsExactlyInAnyOrder(true, false);
        } finally {
            executor.shutdownNow();
        }

        assertThat(dailyCount(post.getId(), LocalDate.of(2026, 12, 13))).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM post_view_dedupe WHERE post_id = ?", Integer.class, post.getId()))
                .isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM post_view_daily WHERE post_id = ?", Integer.class, post.getId()))
                .isEqualTo(1);
    }

    @Test
    void dedupeWindowSpansMidnightAndDailyDateUsesSiteTimeZone() {
        Post post = TestData.post(postMapper, postTagMapper, "stats-midnight", true);
        // 2026-12-13 23:55（Asia/Shanghai）
        Instant beforeMidnight = Instant.parse("2026-12-13T15:55:00Z");
        // 2026-12-14 00:05（Asia/Shanghai），距上次仅 10 分钟
        Instant afterMidnight = Instant.parse("2026-12-13T16:05:00Z");

        assertThat(record(post, VISITOR_A, beforeMidnight)).isTrue();
        assertThat(record(post, VISITOR_A, afterMidnight)).isFalse();
        // 跨午夜按时间差判断：23:55 后恰好 30 分钟（次日 00:25）可再次计数
        assertThat(record(post, VISITOR_A, beforeMidnight.plus(Duration.ofMinutes(30)))).isTrue();

        assertThat(dailyCount(post.getId(), LocalDate.of(2026, 12, 13))).isEqualTo(1);
        assertThat(dailyCount(post.getId(), LocalDate.of(2026, 12, 14))).isEqualTo(1);

        Post siteZonePost = TestData.post(postMapper, postTagMapper, "stats-site-zone", true);
        // 2026-12-13T16:30Z 在站点时区已是 2026-12-14 00:30
        assertThat(record(siteZonePost, VISITOR_B, Instant.parse("2026-12-13T16:30:00Z"))).isTrue();
        assertThat(dailyCount(siteZonePost.getId(), LocalDate.of(2026, 12, 14))).isEqualTo(1);
        assertThat(dailyCount(siteZonePost.getId(), LocalDate.of(2026, 12, 13))).isZero();
    }

    @Test
    void dashboardAggregatesSevenDaysAcrossMonthAndExcludesOlderDataFromWindow() {
        Post first = TestData.post(postMapper, postTagMapper, "across-one", true);
        Post second = TestData.post(postMapper, postTagMapper, "across-two", true);
        Instant now = Instant.parse("2027-01-02T04:00:00Z"); // 2027-01-02 12:00 Asia/Shanghai

        assertThat(record(first, VISITOR_A, Instant.parse("2026-12-27T02:00:00Z"))).isTrue();
        assertThat(record(first, VISITOR_B, Instant.parse("2026-12-31T15:00:00Z"))).isTrue();
        assertThat(record(second, VISITOR_A, Instant.parse("2026-12-31T16:30:00Z"))).isTrue();
        assertThat(record(first, VISITOR_C, Instant.parse("2027-01-02T03:00:00Z"))).isTrue();
        assertThat(record(second, VISITOR_B, Instant.parse("2027-01-02T01:00:00Z"))).isTrue();

        DashboardResponse dashboard = readingStatsService.dashboard(now);
        assertThat(dashboard.startDate()).isEqualTo("2026-12-27");
        assertThat(dashboard.todayCount()).isEqualTo(2);
        assertThat(dashboard.sevenDayCount()).isEqualTo(5);
        assertThat(dates(dashboard)).containsExactly(
                "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30",
                "2026-12-31", "2027-01-01", "2027-01-02");
        assertThat(counts(dashboard)).containsExactly(1L, 0L, 0L, 0L, 1L, 1L, 2L);
        assertThat(dashboard.days()).allMatch(DashboardDay::collected);
        assertThat(dashboard.topPosts()).hasSize(2);
        assertTopPost(dashboard.topPosts().getFirst(), first, 3);
        assertTopPost(dashboard.topPosts().get(1), second, 2);

        // 七日窗口之外的旧数据只更新起始日，不进入七日合计和热门排行
        assertThat(record(first, "visitor-00000004", Instant.parse("2026-12-19T02:00:00Z"))).isTrue();
        DashboardResponse withOlder = readingStatsService.dashboard(now);
        assertThat(withOlder.startDate()).isEqualTo("2026-12-19");
        assertThat(withOlder.todayCount()).isEqualTo(2);
        assertThat(withOlder.sevenDayCount()).isEqualTo(5);
        assertThat(counts(withOlder)).containsExactly(1L, 0L, 0L, 0L, 1L, 1L, 2L);
        assertThat(withOlder.days()).allMatch(DashboardDay::collected);
        assertTopPost(withOlder.topPosts().getFirst(), first, 3);
    }

    @Test
    void dashboardZeroFillsDaysAndMarksDatesBeforeStartAsUncollected() {
        Instant now = Instant.parse("2026-12-19T02:00:00Z"); // 2026-12-19 10:00 Asia/Shanghai

        DashboardResponse empty = readingStatsService.dashboard(now);
        assertThat(empty.startDate()).isEqualTo("2026-12-19");
        assertThat(empty.todayCount()).isZero();
        assertThat(empty.sevenDayCount()).isZero();
        assertThat(dates(empty)).containsExactly(
                "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16",
                "2026-12-17", "2026-12-18", "2026-12-19");
        assertThat(counts(empty)).containsExactly(0L, 0L, 0L, 0L, 0L, 0L, 0L);
        assertThat(empty.days().stream().map(DashboardDay::collected).toList())
                .containsExactly(false, false, false, false, false, false, true);
        assertThat(empty.topPosts()).isEmpty();

        Post post = TestData.post(postMapper, postTagMapper, "mid-window-start", true);
        assertThat(record(post, VISITOR_A, Instant.parse("2026-12-17T02:00:00Z"))).isTrue();

        DashboardResponse partial = readingStatsService.dashboard(now);
        assertThat(partial.startDate()).isEqualTo("2026-12-17");
        assertThat(partial.todayCount()).isZero();
        assertThat(partial.sevenDayCount()).isEqualTo(1);
        assertThat(counts(partial)).containsExactly(0L, 0L, 0L, 0L, 1L, 0L, 0L);
        assertThat(partial.days().stream().map(DashboardDay::collected).toList())
                .containsExactly(false, false, false, false, true, true, true);
        assertThat(partial.topPosts()).hasSize(1);
        assertTopPost(partial.topPosts().getFirst(), post, 1);
    }

    @Test
    void dashboardRetainsDeletedPostHistoryButOnlyRanksCurrentPublicPosts() throws Exception {
        Instant now = Instant.parse("2026-12-19T02:00:00Z");
        LocalDate today = LocalDate.of(2026, 12, 19);
        Post publicPost = TestData.post(postMapper, postTagMapper, "history-public", true);
        Post deletedPost = TestData.post(postMapper, postTagMapper, "history-deleted", true);
        Post unpublished = TestData.post(postMapper, postTagMapper, "history-unpublished", false);

        assertThat(record(publicPost, VISITOR_A, now)).isTrue();
        assertThat(record(deletedPost, VISITOR_A, now)).isTrue();
        assertThat(record(deletedPost, VISITOR_B, now)).isTrue();
        adminRequest(HttpMethod.DELETE, "/api/admin/posts/" + deletedPost.getId(), null)
                .andExpect(status().isOk());
        // 模拟未发布文章历史残留日汇总：合计应保留，但热门排行排除非公开文章
        jdbcTemplate.update("INSERT INTO post_view_daily (view_date, post_id, view_count) VALUES (?, ?, ?)",
                today, unpublished.getId(), 5);

        DashboardResponse dashboard = readingStatsService.dashboard(now);
        assertThat(dashboard.startDate()).isEqualTo("2026-12-19");
        assertThat(dashboard.todayCount()).isEqualTo(8);
        assertThat(dashboard.sevenDayCount()).isEqualTo(8);
        assertThat(dashboard.topPosts()).hasSize(1);
        assertTopPost(dashboard.topPosts().getFirst(), publicPost, 1);
    }

    @Test
    void dashboardTopPostsOrdersByCountThenIdAndLimitsFive() {
        List<Post> posts = new ArrayList<>();
        for (int i = 0; i < 7; i++) {
            posts.add(TestData.post(postMapper, postTagMapper, "rank-" + i, true));
        }
        posts.sort(Comparator.comparing(Post::getId));
        List<Post> high = posts.subList(0, 3);
        List<Post> middle = posts.subList(3, 6);
        Post low = posts.get(6);
        Instant now = Instant.parse("2026-12-19T02:00:00Z");

        for (Post post : high) {
            recordTimes(post, 3, now);
        }
        for (Post post : middle) {
            recordTimes(post, 2, now);
        }
        recordTimes(low, 1, now);
        Post deleted = TestData.post(postMapper, postTagMapper, "rank-deleted", true);
        recordTimes(deleted, 4, now);
        postMapper.deleteById(deleted.getId());

        DashboardResponse dashboard = readingStatsService.dashboard(now);
        assertThat(dashboard.todayCount()).isEqualTo(20);
        assertThat(dashboard.sevenDayCount()).isEqualTo(20);
        List<DashboardTopPost> topPosts = dashboard.topPosts();
        assertThat(topPosts).hasSize(5);
        assertThat(topPosts.stream().map(post -> Long.valueOf(post.id())).toList())
                .containsExactly(
                        high.get(0).getId(), high.get(1).getId(), high.get(2).getId(),
                        middle.get(0).getId(), middle.get(1).getId());
        assertThat(topPosts.stream().map(DashboardTopPost::count).toList())
                .containsExactly(3L, 3L, 3L, 2L, 2L);
        assertThat(topPosts).noneMatch(post -> post.slug().equals("rank-deleted"));
    }

    @Test
    void reportEndpointCountsOnceAndValidatesVisitorAndPost() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "api-views", true);
        Post unpublished = TestData.post(postMapper, postTagMapper, "api-unpublished", false);
        Post deleted = TestData.post(postMapper, postTagMapper, "api-deleted", true);
        postMapper.deleteById(deleted.getId());

        report(String.valueOf(post.getId()), VISITOR_A)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.counted").value(true));
        report(String.valueOf(post.getId()), VISITOR_A)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.counted").value(false));
        report(String.valueOf(post.getId()), VISITOR_B)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.counted").value(true));
        // 合法边界：16 与 64 位
        report(String.valueOf(post.getId()), "a".repeat(16))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.counted").value(true));
        report(String.valueOf(post.getId()), "b".repeat(64))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.counted").value(true));

        assertThat(totalDailyCount(post.getId())).isEqualTo(4);

        List<String> invalidBodies = List.of(
                "{\"visitorId\":\"short\"}",
                "{\"visitorId\":\"" + "a".repeat(15) + "\"}",
                "{\"visitorId\":\"" + "a".repeat(65) + "\"}",
                "{\"visitorId\":\"visitor with space\"}",
                "{\"visitorId\":\"中文标识中文标识中文标识中文标识\"}",
                "{\"visitorId\":null}",
                "{}",
                "null",
                "{");
        for (String body : invalidBodies) {
            mockMvc.perform(post("/api/posts/" + post.getId() + "/views")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value(1000));
        }

        for (String postId : List.of("999999999", "abc",
                String.valueOf(unpublished.getId()), String.valueOf(deleted.getId()))) {
            report(postId, VISITOR_A)
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.code").value(3000))
                    .andExpect(jsonPath("$.message").value("文章不存在"));
        }

        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM post_view_dedupe", Integer.class)).isEqualTo(4);
        assertThat(totalDailyCount(post.getId())).isEqualTo(4);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM post_view_daily WHERE post_id <> ?", Integer.class, post.getId()))
                .isZero();
    }

    @Test
    void dashboardEndpointRequiresAdminAndReturnsContract() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "dashboard-api", true);
        assertThat(readingStatsService.record(String.valueOf(post.getId()), VISITOR_A, Instant.now())).isTrue();
        String today = LocalDate.now(SHANGHAI).toString();

        mockMvc.perform(get("/api/admin/dashboard"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));

        long userId = insertReader();
        mockMvc.perform(get("/api/admin/dashboard")
                        .header("Authorization", "Bearer " + readerToken(userId)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(2003));

        adminRequest(HttpMethod.GET, "/api/admin/dashboard", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.startDate").value(today))
                .andExpect(jsonPath("$.data.todayCount").value(1))
                .andExpect(jsonPath("$.data.sevenDayCount").value(1))
                .andExpect(jsonPath("$.data.days.length()").value(7))
                .andExpect(jsonPath("$.data.days[6].date").value(today))
                .andExpect(jsonPath("$.data.days[6].count").value(1))
                .andExpect(jsonPath("$.data.days[6].collected").value(true))
                .andExpect(jsonPath("$.data.topPosts.length()").value(1))
                .andExpect(jsonPath("$.data.topPosts[0].id").value(String.valueOf(post.getId())))
                .andExpect(jsonPath("$.data.topPosts[0].id").value(instanceOf(String.class)))
                .andExpect(jsonPath("$.data.topPosts[0].slug").value("dashboard-api"))
                .andExpect(jsonPath("$.data.topPosts[0].title").value("标题 dashboard-api"))
                .andExpect(jsonPath("$.data.topPosts[0].count").value(1))
                .andExpect(header().string("Cache-Control", containsString("no-store")));
    }

    @Test
    void readingStatsPropertiesDefaultToShanghaiTimeZone() {
        assertThat(new ReadingStatsProperties(null).zoneId()).isEqualTo(SHANGHAI);
        assertThat(new ReadingStatsProperties("  ").zoneId()).isEqualTo(SHANGHAI);
        assertThat(new ReadingStatsProperties("UTC").zoneId()).isEqualTo(ZoneId.of("UTC"));
    }

    private boolean record(Post post, String visitorId, Instant now) {
        return readingStatsService.record(String.valueOf(post.getId()), visitorId, now);
    }

    private ResultActions report(String postId, String visitorId) throws Exception {
        return mockMvc.perform(post("/api/posts/" + postId + "/views")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(java.util.Map.of("visitorId", visitorId))));
    }

    private void recordTimes(Post post, int times, Instant now) {
        for (int i = 1; i <= times; i++) {
            assertThat(record(post, String.format("visitor-%08d", i), now)).isTrue();
        }
    }

    private int dailyCount(Long postId, LocalDate date) {
        List<Integer> counts = jdbcTemplate.queryForList(
                "SELECT view_count FROM post_view_daily WHERE post_id = ? AND view_date = ?",
                Integer.class, postId, date);
        return counts.isEmpty() ? 0 : counts.getFirst();
    }

    private int totalDailyCount(Long postId) {
        Integer total = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(view_count), 0) FROM post_view_daily WHERE post_id = ?",
                Integer.class, postId);
        return total == null ? 0 : total;
    }

    private static List<String> dates(DashboardResponse dashboard) {
        return dashboard.days().stream().map(DashboardDay::date).toList();
    }

    private static List<Long> counts(DashboardResponse dashboard) {
        return dashboard.days().stream().map(DashboardDay::count).toList();
    }

    private static void assertTopPost(DashboardTopPost actual, Post expected, long count) {
        assertThat(actual.id()).isEqualTo(String.valueOf(expected.getId()));
        assertThat(actual.slug()).isEqualTo(expected.getSlug());
        assertThat(actual.title()).isEqualTo(expected.getTitle());
        assertThat(actual.count()).isEqualTo(count);
    }
}
