package com.blog.it;

import com.blog.data.entity.Post;
import com.blog.data.entity.Tag;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import com.blog.data.mapper.TagMapper;
import com.jayway.jsonpath.JsonPath;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 读者个人收藏接口。 */
class FavoriteApiTest extends IntegrationTestBase {

    @Autowired PostMapper postMapper;
    @Autowired PostTagMapper postTagMapper;
    @Autowired TagMapper tagMapper;

    @Test
    void allEndpointsRequireReaderToken() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "favorite-auth", true);
        String token = readerToken(insertReader());
        String postId = String.valueOf(post.getId());
        String itemPath = "/api/me/favorites/" + postId;

        for (HttpMethod method : List.of(HttpMethod.GET, HttpMethod.PUT, HttpMethod.DELETE)) {
            assertRejectsGuestAndAdmin(method, itemPath);
        }
        assertRejectsGuestAndAdmin(HttpMethod.GET, "/api/me/favorites");

        putFavorite(postId, token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(true));
        getFavorite(postId, token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(true));
        listFavorites("", token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1));
        deleteFavorite(postId, token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(false));
    }

    @Test
    void favoritesAreIsolatedPerReaderAndCrudWorks() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "favorite-isolated", true);
        long first = insertReader();
        long second = insertSecondReader();
        String firstToken = readerToken(first);
        String secondToken = readerToken(second);

        getFavorite(post, firstToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.favorited").value(false));
        getFavorite(post, secondToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(false));

        putFavorite(post, firstToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(true));
        getFavorite(post, firstToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(true));
        getFavorite(post, secondToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(false));

        listFavorites("", firstToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.list[0].id").value(String.valueOf(post.getId())));
        listFavorites("", secondToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(0))
                .andExpect(jsonPath("$.data.list.length()").value(0));

        putFavorite(post, secondToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(true));
        deleteFavorite(post, firstToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(false));

        getFavorite(post, firstToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(false));
        getFavorite(post, secondToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(true));
        assertThat(countFavorites(second, post.getId())).isEqualTo(1);
        assertThat(countFavorites(first, post.getId())).isZero();
        listFavorites("", firstToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(0));
        listFavorites("", secondToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1));
    }

    @Test
    void repeatedPutIsIdempotentAndKeepsOriginalCreatedAt() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "favorite-repeat-put", true);
        long reader = insertReader();
        String token = readerToken(reader);

        putFavorite(post, token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(true));
        assertThat(countFavorites(reader, post.getId())).isEqualTo(1);

        jdbcTemplate.update(
                "UPDATE post_favorite SET created_at = ? WHERE user_id = ? AND post_id = ?",
                Timestamp.valueOf(LocalDateTime.of(2020, 1, 2, 3, 4, 5)), reader, post.getId());

        putFavorite(post, token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(true));
        assertThat(countFavorites(reader, post.getId())).isEqualTo(1);
        String stored = jdbcTemplate.queryForObject("""
                SELECT DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s')
                FROM post_favorite WHERE user_id = ? AND post_id = ?
                """, String.class, reader, post.getId());
        assertThat(stored).isEqualTo("2020-01-02 03:04:05");
    }

    @Test
    void concurrentPutCreatesSingleFavoriteRow() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "favorite-concurrent", true);
        long reader = insertReader();
        String token = readerToken(reader);
        int threads = 6;
        ExecutorService executor = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Integer>> futures = new ArrayList<>();
        try {
            for (int i = 0; i < threads; i++) {
                futures.add(executor.submit(() -> {
                    ready.countDown();
                    start.await(5, TimeUnit.SECONDS);
                    return mockMvc.perform(put("/api/me/favorites/" + post.getId())
                                    .header("Authorization", "Bearer " + token))
                            .andReturn().getResponse().getStatus();
                }));
            }
            assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            for (Future<Integer> future : futures) {
                assertThat(future.get(20, TimeUnit.SECONDS)).isEqualTo(200);
            }
        } finally {
            executor.shutdownNow();
        }

        assertThat(countFavorites(reader, post.getId())).isEqualTo(1);
        getFavorite(post, token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(true));
    }

    @Test
    void repeatedDeleteIsIdempotentAndDoesNotAffectOtherReaders() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "favorite-repeat-delete", true);
        long first = insertReader();
        long second = insertSecondReader();
        String firstToken = readerToken(first);
        String secondToken = readerToken(second);

        putFavorite(post, firstToken).andExpect(status().isOk());
        putFavorite(post, secondToken).andExpect(status().isOk());
        deleteFavorite(post, firstToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(false));
        deleteFavorite(post, firstToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(false));

        assertThat(countFavorites(first, post.getId())).isZero();
        assertThat(countFavorites(second, post.getId())).isEqualTo(1);
        getFavorite(post, firstToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(false));
        getFavorite(post, secondToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(true));
        listFavorites("", secondToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1));
    }

    @Test
    void forgedUserIdQueryOrBodyIsIgnored() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "favorite-forge", true);
        long first = insertReader();
        long second = insertSecondReader();
        String firstToken = readerToken(first);
        String secondToken = readerToken(second);

        mockMvc.perform(put("/api/me/favorites/" + post.getId() + "?userId=" + second)
                        .header("Authorization", "Bearer " + firstToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"userId\":" + second + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(true));
        assertThat(countFavorites(first, post.getId())).isEqualTo(1);
        assertThat(countFavorites(second, post.getId())).isZero();

        mockMvc.perform(get("/api/me/favorites/" + post.getId() + "?userId=" + second)
                        .header("Authorization", "Bearer " + firstToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(true));
        mockMvc.perform(get("/api/me/favorites/" + post.getId() + "?userId=" + first)
                        .header("Authorization", "Bearer " + secondToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(false));

        listFavorites("?userId=" + second, firstToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1));
        listFavorites("?userId=" + first, secondToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(0));

        putFavorite(post, secondToken).andExpect(status().isOk());
        mockMvc.perform(delete("/api/me/favorites/" + post.getId() + "?userId=" + second)
                        .header("Authorization", "Bearer " + firstToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"userId\":" + second + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(false));

        assertThat(countFavorites(first, post.getId())).isZero();
        assertThat(countFavorites(second, post.getId())).isEqualTo(1);
        listFavorites("?userId=" + second, firstToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(0));
        listFavorites("?userId=" + first, secondToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1));
    }

    @Test
    void getAndPutOnUnavailablePostReturn404AndDoNotCreateFavorite() throws Exception {
        Post unpublished = TestData.post(postMapper, postTagMapper, "favorite-unpublished", false);
        Post deleted = TestData.post(postMapper, postTagMapper, "favorite-deleted-put", true);
        postMapper.deleteById(deleted.getId());
        long reader = insertReader();
        String token = readerToken(reader);

        for (String postId : new String[]{String.valueOf(unpublished.getId()), String.valueOf(deleted.getId()),
                "123456", "not-a-number"}) {
            getFavorite(postId, token)
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.code").value(3000))
                    .andExpect(jsonPath("$.message").value("文章不存在"));
            putFavorite(postId, token)
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.code").value(3000))
                    .andExpect(jsonPath("$.message").value("文章不存在"));
        }
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM post_favorite", Integer.class)).isZero();
    }

    @Test
    void deleteCleansFavoriteOfDeletedPostAndRejectsInvalidId() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "favorite-delete-cleanup", true);
        long reader = insertReader();
        String token = readerToken(reader);
        putFavorite(post, token).andExpect(status().isOk());

        postMapper.deleteById(post.getId());
        deleteFavorite(post, token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(false));
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM post_favorite", Integer.class)).isZero();

        deleteFavorite(post, token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(false));
        deleteFavorite("123456", token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(false));
        deleteFavorite("not-a-number", token)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
    }

    @Test
    void listFiltersUnavailablePostsBeforePagingAndTotal() throws Exception {
        Post first = TestData.post(postMapper, postTagMapper, "favorite-list-one", true);
        Post second = TestData.post(postMapper, postTagMapper, "favorite-list-two", true);
        Post third = TestData.post(postMapper, postTagMapper, "favorite-list-three", true);
        Post unpublished = TestData.post(postMapper, postTagMapper, "favorite-list-unpublished", false);
        Post deleted = TestData.post(postMapper, postTagMapper, "favorite-list-deleted", true);
        postMapper.deleteById(deleted.getId());
        long reader = insertReader();
        String token = readerToken(reader);

        insertFavorite(reader, first.getId(), LocalDateTime.of(2026, 1, 1, 10, 0));
        insertFavorite(reader, second.getId(), LocalDateTime.of(2026, 1, 1, 11, 0));
        insertFavorite(reader, third.getId(), LocalDateTime.of(2026, 1, 1, 12, 0));
        insertFavorite(reader, unpublished.getId(), LocalDateTime.of(2026, 1, 1, 13, 0));
        insertFavorite(reader, deleted.getId(), LocalDateTime.of(2026, 1, 1, 14, 0));

        listFavorites("?page=1&size=2", token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.page").value(1))
                .andExpect(jsonPath("$.data.size").value(2))
                .andExpect(jsonPath("$.data.total").value(3))
                .andExpect(jsonPath("$.data.list.length()").value(2))
                .andExpect(jsonPath("$.data.list[0].id").value(String.valueOf(third.getId())))
                .andExpect(jsonPath("$.data.list[1].id").value(String.valueOf(second.getId())));
        listFavorites("?page=2&size=2", token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(3))
                .andExpect(jsonPath("$.data.list.length()").value(1))
                .andExpect(jsonPath("$.data.list[0].id").value(String.valueOf(first.getId())));
        listFavorites("?page=3&size=2", token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(3))
                .andExpect(jsonPath("$.data.list.length()").value(0));

        listFavorites("?page=0&size=10", token)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        listFavorites("?page=1&size=101", token)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
    }

    @Test
    void listOrdersByPostIdWhenCreatedAtTies() throws Exception {
        Post[] posts = new Post[5];
        for (int i = 0; i < posts.length; i++) {
            posts[i] = TestData.post(postMapper, postTagMapper, "favorite-tie-" + i, true);
        }
        long reader = insertReader();
        String token = readerToken(reader);
        LocalDateTime sameTime = LocalDateTime.of(2026, 2, 2, 10, 0);
        for (Post post : posts) {
            insertFavorite(reader, post.getId(), sameTime);
        }
        List<String> expected = Arrays.stream(posts)
                .map(Post::getId)
                .sorted(Comparator.reverseOrder())
                .map(String::valueOf)
                .toList();

        List<String> actual = new ArrayList<>();
        int[] expectedSizes = {2, 2, 1};
        for (int page = 1; page <= 3; page++) {
            ResultActions result = listFavorites("?page=" + page + "&size=2", token)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.page").value(page))
                    .andExpect(jsonPath("$.data.size").value(2))
                    .andExpect(jsonPath("$.data.total").value(5))
                    .andExpect(jsonPath("$.data.list.length()").value(expectedSizes[page - 1]));
            List<String> pageIds = JsonPath.read(
                    result.andReturn().getResponse().getContentAsString(), "$.data.list[*].id");
            actual.addAll(pageIds);
        }
        assertThat(actual).containsExactlyElementsOf(expected);
    }

    @Test
    void listFieldsComeFromPublishedVersionAndLikesStayUnchanged() throws Exception {
        Tag javaTag = TestData.tag(tagMapper, "Java");
        Tag springTag = TestData.tag(tagMapper, "Spring");
        Post post = TestData.post(postMapper, postTagMapper, "favorite-published-version", true, true,
                "# favorite-published-version\n\n正文内容", javaTag, springTag);
        jdbcTemplate.update("UPDATE post SET likes = 7 WHERE id = ?", post.getId());
        jdbcTemplate.update("""
                        INSERT INTO post_draft (post_id, title, excerpt, content_md, slug, tags, featured, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                post.getId(), "草稿标题", "草稿摘要", "# 草稿正文", "draft-slug", "草稿标签", false,
                Timestamp.valueOf(LocalDateTime.of(2026, 1, 1, 12, 0)));
        long reader = insertReader();
        String token = readerToken(reader);

        putFavorite(post, token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(true));
        assertThat(postLikes(post.getId())).isEqualTo(7);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM post_like", Integer.class)).isZero();

        listFavorites("", token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.list[0].id").value(String.valueOf(post.getId())))
                .andExpect(jsonPath("$.data.list[0].slug").value("favorite-published-version"))
                .andExpect(jsonPath("$.data.list[0].title").value("标题 favorite-published-version"))
                .andExpect(jsonPath("$.data.list[0].excerpt").value("摘要 favorite-published-version"))
                .andExpect(jsonPath("$.data.list[0].readMinutes").value(1))
                .andExpect(jsonPath("$.data.list[0].likes").value(7))
                .andExpect(jsonPath("$.data.list[0].featured").value(true))
                .andExpect(jsonPath("$.data.list[0].publishedAt").exists())
                .andExpect(jsonPath("$.data.list[0].tags.length()").value(2))
                .andExpect(jsonPath("$.data.list[0].tags[0]").value("Java"))
                .andExpect(jsonPath("$.data.list[0].tags[1]").value("Spring"));

        deleteFavorite(post, token).andExpect(status().isOk());
        assertThat(postLikes(post.getId())).isEqualTo(7);
    }

    @Test
    void personalResponsesDisableSharedCaching() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "favorite-cache", true);
        String token = readerToken(insertReader());

        assertPrivateCaching(getFavorite(post, token).andExpect(status().isOk()));
        assertPrivateCaching(putFavorite(post, token).andExpect(status().isOk()));
        assertPrivateCaching(getFavorite(post, token).andExpect(status().isOk()));
        assertPrivateCaching(listFavorites("", token).andExpect(status().isOk()));
        assertPrivateCaching(deleteFavorite(post, token).andExpect(status().isOk()));
    }

    @Test
    void favoriteTableSchemaMatchesContractAndLegacyTablesRemain() {
        Integer favoriteColumnCount = jdbcTemplate.queryForObject("""
                SELECT COUNT(*) FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'post_favorite'
                """, Integer.class);
        assertThat(favoriteColumnCount).isEqualTo(3);
        Integer matchingColumns = jdbcTemplate.queryForObject("""
                SELECT COUNT(*) FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'post_favorite'
                  AND ((column_name = 'user_id' AND data_type = 'bigint' AND is_nullable = 'NO')
                    OR (column_name = 'post_id' AND data_type = 'bigint' AND is_nullable = 'NO')
                    OR (column_name = 'created_at' AND data_type = 'datetime' AND is_nullable = 'NO'))
                """, Integer.class);
        assertThat(matchingColumns).isEqualTo(3);

        List<String> primaryKey = jdbcTemplate.queryForList("""
                SELECT column_name FROM information_schema.key_column_usage
                WHERE table_schema = DATABASE() AND table_name = 'post_favorite' AND constraint_name = 'PRIMARY'
                ORDER BY ordinal_position
                """, String.class);
        assertThat(primaryKey).containsExactly("user_id", "post_id");
        List<String> favoriteIndex = jdbcTemplate.queryForList("""
                SELECT column_name FROM information_schema.statistics
                WHERE table_schema = DATABASE() AND table_name = 'post_favorite'
                  AND index_name = 'idx_post_favorite_user_created'
                ORDER BY seq_in_index
                """, String.class);
        assertThat(favoriteIndex).containsExactly("user_id", "created_at", "post_id");

        List<String> tables = jdbcTemplate.queryForList(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE()",
                String.class);
        assertThat(tables).contains("post", "comment", "post_like", "post_favorite");

        Integer legacyColumns = jdbcTemplate.queryForObject("""
                SELECT COUNT(*) FROM information_schema.columns
                WHERE table_schema = DATABASE()
                  AND ((table_name = 'post' AND column_name IN ('published_at', 'deleted', 'likes'))
                    OR (table_name = 'comment' AND column_name IN ('id', 'post_id', 'user_id', 'content', 'created_at', 'visible'))
                    OR (table_name = 'post_like' AND column_name IN ('post_id', 'user_id')))
                """, Integer.class);
        assertThat(legacyColumns).isEqualTo(11);
        List<String> likePrimaryKey = jdbcTemplate.queryForList("""
                SELECT column_name FROM information_schema.key_column_usage
                WHERE table_schema = DATABASE() AND table_name = 'post_like' AND constraint_name = 'PRIMARY'
                ORDER BY ordinal_position
                """, String.class);
        assertThat(likePrimaryKey).containsExactly("post_id", "user_id");
    }

    @Test
    void v14MigrationPreservesExistingV13DataAndCreatesFavoriteTable() throws Exception {
        String schema = "blog_flyway_v13_favorite_upgrade";
        String jdbcUrl = MYSQL.getJdbcUrl();
        int queryIndex = jdbcUrl.indexOf('?');
        String baseUrl = queryIndex >= 0 ? jdbcUrl.substring(0, queryIndex) : jdbcUrl;
        String query = queryIndex >= 0 ? jdbcUrl.substring(queryIndex) : "";
        String schemaUrl = baseUrl.substring(0, baseUrl.lastIndexOf('/')) + "/" + schema + query;
        String rootUrl = MYSQL.getJdbcUrl();
        String rootPassword = MYSQL.getPassword();

        try (Connection root = DriverManager.getConnection(rootUrl, "root", rootPassword);
             Statement statement = root.createStatement()) {
            statement.execute("DROP DATABASE IF EXISTS " + schema);
            statement.execute("CREATE DATABASE " + schema + " CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
        }

        try {
            Flyway.configure()
                    .dataSource(schemaUrl, "root", rootPassword)
                    .locations("classpath:db/migration")
                    .target("13")
                    .load()
                    .migrate();

            Timestamp createdAt = Timestamp.valueOf("2026-01-02 09:00:00");
            try (Connection connection = DriverManager.getConnection(schemaUrl, "root", rootPassword);
                 PreparedStatement post = connection.prepareStatement("""
                         INSERT INTO post (id, slug, title, excerpt, content_md, content_html,
                                           created_at, updated_at)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                         """);
                 PreparedStatement comment = connection.prepareStatement("""
                         INSERT INTO comment (id, post_id, user_id, content, created_at)
                         VALUES (?, ?, ?, ?, ?)
                         """);
                 PreparedStatement like = connection.prepareStatement("""
                         INSERT INTO post_like (post_id, user_id) VALUES (?, ?)
                         """)) {
                post.setLong(1, 7014L);
                post.setString(2, "legacy-favorite-post");
                post.setString(3, "旧收藏文章");
                post.setString(4, "旧摘要");
                post.setString(5, "# 旧正文");
                post.setString(6, "<h1>旧正文</h1>");
                post.setTimestamp(7, createdAt);
                post.setTimestamp(8, createdAt);
                post.executeUpdate();

                comment.setLong(1, 7214L);
                comment.setLong(2, 7014L);
                comment.setLong(3, 8001L);
                comment.setString(4, "升级前评论");
                comment.setTimestamp(5, createdAt);
                comment.executeUpdate();

                like.setLong(1, 7014L);
                like.setLong(2, 8001L);
                like.executeUpdate();
            }

            Flyway.configure()
                    .dataSource(schemaUrl, "root", rootPassword)
                    .locations("classpath:db/migration")
                    .load()
                    .migrate();

            try (Connection connection = DriverManager.getConnection(schemaUrl, "root", rootPassword);
                 Statement statement = connection.createStatement()) {
                try (ResultSet rs = statement.executeQuery(
                        "SELECT slug, title FROM post WHERE id = 7014")) {
                    assertThat(rs.next()).isTrue();
                    assertThat(rs.getString("slug")).isEqualTo("legacy-favorite-post");
                    assertThat(rs.getString("title")).isEqualTo("旧收藏文章");
                    assertThat(rs.next()).isFalse();
                }
                try (ResultSet rs = statement.executeQuery(
                        "SELECT content, visible FROM comment WHERE id = 7214")) {
                    assertThat(rs.next()).isTrue();
                    assertThat(rs.getString("content")).isEqualTo("升级前评论");
                    assertThat(rs.getInt("visible")).isEqualTo(1);
                    assertThat(rs.next()).isFalse();
                }
                try (ResultSet rs = statement.executeQuery(
                        "SELECT COUNT(*) FROM post_like WHERE post_id = 7014 AND user_id = 8001")) {
                    assertThat(rs.next()).isTrue();
                    assertThat(rs.getInt(1)).isEqualTo(1);
                }
                try (ResultSet rs = statement.executeQuery("""
                        SELECT COUNT(*) FROM information_schema.columns
                        WHERE table_schema = '%s' AND table_name = 'post_favorite'
                        """.formatted(schema))) {
                    assertThat(rs.next()).isTrue();
                    assertThat(rs.getInt(1)).isEqualTo(3);
                }
            }
        } finally {
            try (Connection root = DriverManager.getConnection(rootUrl, "root", rootPassword);
                 Statement statement = root.createStatement()) {
                statement.execute("DROP DATABASE IF EXISTS " + schema);
            }
        }
    }

    private void assertRejectsGuestAndAdmin(HttpMethod method, String path) throws Exception {
        mockMvc.perform(request(method, path))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));
        mockMvc.perform(request(method, path)
                        .header("Authorization", "Bearer " + adminToken()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(2003));
    }

    private void assertPrivateCaching(ResultActions actions) throws Exception {
        actions.andExpect(header().string("Cache-Control",
                        allOf(containsString("private"), containsString("no-store"))))
                .andExpect(header().string("Vary", containsString("Authorization")));
    }

    private ResultActions getFavorite(Post post, String token) throws Exception {
        return getFavorite(String.valueOf(post.getId()), token);
    }

    private ResultActions getFavorite(String postId, String token) throws Exception {
        return mockMvc.perform(get("/api/me/favorites/" + postId)
                .header("Authorization", "Bearer " + token));
    }

    private ResultActions putFavorite(Post post, String token) throws Exception {
        return putFavorite(String.valueOf(post.getId()), token);
    }

    private ResultActions putFavorite(String postId, String token) throws Exception {
        return mockMvc.perform(put("/api/me/favorites/" + postId)
                .header("Authorization", "Bearer " + token));
    }

    private ResultActions deleteFavorite(Post post, String token) throws Exception {
        return deleteFavorite(String.valueOf(post.getId()), token);
    }

    private ResultActions deleteFavorite(String postId, String token) throws Exception {
        return mockMvc.perform(delete("/api/me/favorites/" + postId)
                .header("Authorization", "Bearer " + token));
    }

    private ResultActions listFavorites(String query, String token) throws Exception {
        return mockMvc.perform(get("/api/me/favorites" + query)
                .header("Authorization", "Bearer " + token));
    }

    private int countFavorites(long userId, Long postId) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM post_favorite WHERE user_id = ? AND post_id = ?",
                Integer.class, userId, postId);
        return count == null ? 0 : count;
    }

    private void insertFavorite(long userId, Long postId, LocalDateTime createdAt) {
        jdbcTemplate.update("INSERT INTO post_favorite (user_id, post_id, created_at) VALUES (?, ?, ?)",
                userId, postId, Timestamp.valueOf(createdAt));
    }

    private int postLikes(Long postId) {
        Integer likes = jdbcTemplate.queryForObject("SELECT likes FROM post WHERE id = ?", Integer.class, postId);
        return likes == null ? 0 : likes;
    }

    private long insertSecondReader() {
        long second = 8002L;
        jdbcTemplate.update("INSERT INTO user (id, username, nickname, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                second, "test-reader-2", "测试读者二", "reader2@test.com", passwordEncoder.encode("reader-password"),
                LocalDateTime.now());
        return second;
    }
}
