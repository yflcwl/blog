package com.blog.it;

import com.blog.data.entity.Comment;
import com.blog.data.entity.Post;
import com.blog.data.mapper.CommentMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 评论接口：查询公开，发表需要登录。 */
class CommentApiTest extends IntegrationTestBase {

    @Autowired MockMvc mockMvc;
    @Autowired PostMapper postMapper;
    @Autowired PostTagMapper postTagMapper;
    @Autowired CommentMapper commentMapper;

    @Test
    void guestCanListComments() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "commented", true);
        long userId = insertReader();
        addComment(post, userId, "第一条评论");

        mockMvc.perform(get("/api/posts/" + post.getId() + "/comments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].content").value("第一条评论"))
                .andExpect(jsonPath("$.data[0].nickname").value("测试读者"));
    }

    @Test
    void publishedPostCommentsAreOrderedOldestFirst() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "commented", true);
        long userId = insertReader();
        Comment earlier = newComment(post.getId(), userId, "较早评论", LocalDateTime.of(2026, 1, 2, 9, 0));
        Comment later = newComment(post.getId(), userId, "较晚评论", LocalDateTime.of(2026, 1, 2, 10, 0));

        mockMvc.perform(get("/api/posts/" + post.getId() + "/comments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].id").value(String.valueOf(earlier.getId())))
                .andExpect(jsonPath("$.data[0].nickname").value("测试读者"))
                .andExpect(jsonPath("$.data[0].content").value("较早评论"))
                .andExpect(jsonPath("$.data[0].createdAt").exists())
                .andExpect(jsonPath("$.data[1].id").value(String.valueOf(later.getId())))
                .andExpect(jsonPath("$.data[1].content").value("较晚评论"));
    }

    @Test
    void deletedPostCommentsReturnNotFoundButRemainStored() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "deleted-commented", true);
        long userId = insertReader();
        addComment(post, userId, "删除前的评论");

        postMapper.deleteById(post.getId());

        mockMvc.perform(get("/api/posts/" + post.getId() + "/comments"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("文章不存在"));
        assertThat(commentCount(post.getId())).isEqualTo(1);
    }

    @Test
    void unpublishedOrMissingPostCommentsReturnNotFound() throws Exception {
        Post unpublished = TestData.post(postMapper, postTagMapper, "unpublished-commented", false);
        long userId = insertReader();
        newComment(unpublished.getId(), userId, "未发布文章的评论", LocalDateTime.of(2026, 1, 2, 9, 0));

        mockMvc.perform(get("/api/posts/" + unpublished.getId() + "/comments"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("文章不存在"));
        assertThat(commentCount(unpublished.getId())).isEqualTo(1);

        mockMvc.perform(get("/api/posts/999999999/comments"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000))
                .andExpect(jsonPath("$.message").value("文章不存在"));
    }

    @Test
    void addCommentRequiresLogin() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "commented", true);

        mockMvc.perform(post("/api/posts/" + post.getId() + "/comments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"匿名评论\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));
    }

    @Test
    void loggedInReaderCanAddComment() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "commented", true);
        long userId = insertReader();

        mockMvc.perform(post("/api/posts/" + post.getId() + "/comments")
                        .header("Authorization", "Bearer " + readerToken(userId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"写得真好\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content").value("写得真好"))
                .andExpect(jsonPath("$.data.nickname").value("测试读者"));
        Integer visible = jdbcTemplate.queryForObject(
                "SELECT visible FROM comment WHERE post_id = ?", Integer.class, post.getId());
        assertThat(visible).isEqualTo(1);
    }

    @Test
    void historicalCommentsDefaultToVisibleAfterUpgrade() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "history-commented", true);
        long userId = insertReader();

        // 按 V12 之前的表结构插入：不提供 visible 列，模拟升级前已有评论
        jdbcTemplate.update("""
                        INSERT INTO comment (id, post_id, user_id, content, created_at)
                        VALUES (?, ?, ?, ?, ?)
                        """,
                7001L, post.getId(), userId, "历史评论", LocalDateTime.of(2026, 1, 2, 9, 0));

        mockMvc.perform(get("/api/posts/" + post.getId() + "/comments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].content").value("历史评论"));
        Integer visible = jdbcTemplate.queryForObject(
                "SELECT visible FROM comment WHERE id = 7001", Integer.class);
        assertThat(visible).isEqualTo(1);
    }

    @Test
    void hiddenCommentsAreExcludedAndRestoredCommentsReappear() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "visibility-commented", true);
        long userId = insertReader();
        Comment keep = newComment(post.getId(), userId, "保留评论", LocalDateTime.of(2026, 1, 2, 9, 0));
        Comment hidden = newComment(post.getId(), userId, "隐藏评论", LocalDateTime.of(2026, 1, 2, 10, 0));
        hidden.setVisible(false);
        commentMapper.updateById(hidden);
        Comment another = newComment(post.getId(), userId, "另一条评论", LocalDateTime.of(2026, 1, 2, 11, 0));

        mockMvc.perform(get("/api/posts/" + post.getId() + "/comments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].id").value(String.valueOf(keep.getId())))
                .andExpect(jsonPath("$.data[0].content").value("保留评论"))
                .andExpect(jsonPath("$.data[1].id").value(String.valueOf(another.getId())))
                .andExpect(jsonPath("$.data[1].content").value("另一条评论"));
        mockMvc.perform(get("/api/posts/visibility-commented"))
                .andExpect(status().isOk());

        // 恢复后重新出现，仍按创建时间从旧到新排序
        jdbcTemplate.update("UPDATE comment SET visible = 1 WHERE id = ?", hidden.getId());
        mockMvc.perform(get("/api/posts/" + post.getId() + "/comments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(3))
                .andExpect(jsonPath("$.data[0].content").value("保留评论"))
                .andExpect(jsonPath("$.data[1].id").value(String.valueOf(hidden.getId())))
                .andExpect(jsonPath("$.data[1].content").value("隐藏评论"))
                .andExpect(jsonPath("$.data[2].content").value("另一条评论"));
    }

    @Test
    void v12MigrationPreservesLegacyCommentsAsVisible() throws Exception {
        String schema = "blog_flyway_v11_comment_upgrade";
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
                    .target("11")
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
                         """)) {
                post.setLong(1, 7011L);
                post.setString(2, "legacy-comment-post");
                post.setString(3, "旧评论文章");
                post.setString(4, "旧摘要");
                post.setString(5, "# 旧正文");
                post.setString(6, "<h1>旧正文</h1>");
                post.setTimestamp(7, createdAt);
                post.setTimestamp(8, createdAt);
                post.executeUpdate();

                comment.setLong(1, 7201L);
                comment.setLong(2, 7011L);
                comment.setLong(3, 8001L);
                comment.setString(4, "升级前评论");
                comment.setTimestamp(5, createdAt);
                comment.executeUpdate();
            }

            Flyway.configure()
                    .dataSource(schemaUrl, "root", rootPassword)
                    .locations("classpath:db/migration")
                    .load()
                    .migrate();

            try (Connection connection = DriverManager.getConnection(schemaUrl, "root", rootPassword);
                 Statement statement = connection.createStatement()) {
                try (ResultSet rs = statement.executeQuery(
                        "SELECT content, visible FROM comment WHERE id = 7201")) {
                    assertThat(rs.next()).isTrue();
                    assertThat(rs.getString("content")).isEqualTo("升级前评论");
                    assertThat(rs.getInt("visible")).isEqualTo(1);
                    assertThat(rs.next()).isFalse();
                }
                try (ResultSet rs = statement.executeQuery("SELECT COUNT(*) FROM comment")) {
                    assertThat(rs.next()).isTrue();
                    assertThat(rs.getInt(1)).isEqualTo(1);
                }
            }
        } finally {
            try (Connection root = DriverManager.getConnection(rootUrl, "root", rootPassword);
                 Statement statement = root.createStatement()) {
                statement.execute("DROP DATABASE IF EXISTS " + schema);
            }
        }
    }

    @Test
    void emptyContentReturns400() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "commented", true);
        long userId = insertReader();

        mockMvc.perform(post("/api/posts/" + post.getId() + "/comments")
                        .header("Authorization", "Bearer " + readerToken(userId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
    }

    private Comment newComment(Long postId, long userId, String content, LocalDateTime createdAt) {
        Comment comment = new Comment();
        comment.setPostId(postId);
        comment.setUserId(userId);
        comment.setContent(content);
        comment.setCreatedAt(createdAt);
        commentMapper.insert(comment);
        return comment;
    }

    private Integer commentCount(Long postId) {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM comment WHERE post_id = ?", Integer.class, postId);
    }

    private ResultActions addComment(Post post, long userId, String content) throws Exception {
        return mockMvc.perform(post("/api/posts/" + post.getId() + "/comments")
                .header("Authorization", "Bearer " + readerToken(userId))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"content\":\"" + content + "\"}"))
                .andExpect(status().isOk());
    }
}
