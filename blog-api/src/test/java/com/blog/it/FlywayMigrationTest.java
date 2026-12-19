package com.blog.it;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.sql.Timestamp;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class FlywayMigrationTest extends IntegrationTestBase {

    @Autowired
    JdbcTemplate jdbcTemplate;

    @Test
    void migrationCreatesAllTables() {
        List<String> tables = jdbcTemplate.queryForList(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE()",
                String.class);

        assertThat(tables).contains(
                "post", "post_draft", "tag", "post_tag", "post_like",
                "user", "email_code", "comment", "revoked_token");
        assertThat(tables).doesNotContain("admin_user");

        Integer nicknameColumns = jdbcTemplate.queryForObject("""
                SELECT COUNT(*) FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'user'
                  AND column_name = 'nickname' AND is_nullable = 'NO'
                """, Integer.class);
        assertThat(nicknameColumns).isEqualTo(1);
    }

    @Test
    void migratingFromV9BackfillsNicknamesAndPublicationStates() throws Exception {
        String schema = "blog_flyway_v9_upgrade";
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
                    .target("9")
                    .load()
                    .migrate();

            try (Connection connection = DriverManager.getConnection(schemaUrl, "root", rootPassword);
                 PreparedStatement statement = connection.prepareStatement("""
                         INSERT INTO user (id, username, email, password_hash, role, created_at)
                         VALUES (?, ?, ?, 'hash', ?, ?)
                         """)) {
                Timestamp createdAt = Timestamp.valueOf("2026-12-18 10:00:00");
                statement.setLong(1, 9001L);
                statement.setString(2, "legacy-admin");
                statement.setString(3, null);
                statement.setString(4, "ADMIN");
                statement.setTimestamp(5, createdAt);
                statement.addBatch();

                statement.setLong(1, 8001L);
                statement.setString(2, "legacy-reader");
                statement.setString(3, "legacy@test.com");
                statement.setString(4, "READER");
                statement.setTimestamp(5, createdAt);
                statement.addBatch();
                statement.executeBatch();
                try (Statement seed = connection.createStatement()) {
                    seed.execute("""
                            INSERT INTO post (id, slug, title, excerpt, content_md, content_html, published_at, created_at, updated_at)
                            VALUES (1,'1','旧文','','星云协议','',NOW(),NOW(),NOW()),
                                   (2,'2','改稿','','发布版','',NOW(),NOW(),NOW()),
                                   (3,'3','草稿','','','',NULL,NOW(),NOW()),
                                   (4,'4','标签变更','','正文','',NOW(),NOW(),NOW())
                            """);
                    seed.execute("""
                            INSERT INTO post_draft (post_id,title,excerpt,content_md,slug,tags,updated_at)
                            VALUES (1,'旧文','','星云协议','','Vue，Java, Vue',NOW()),
                                   (2,'改稿','','第二版','','',NOW()),
                                   (3,'草稿','','','','',NOW()),
                                   (4,'标签变更','','正文','','Java',NOW())
                            """);
                    seed.execute("INSERT INTO tag (id,name) VALUES (1,'Java'),(2,'Vue')");
                    seed.execute("INSERT INTO post_tag (post_id,tag_id) VALUES (1,1),(1,2),(4,2)");
                }
            }

            Flyway.configure()
                    .dataSource(schemaUrl, "root", rootPassword)
                    .locations("classpath:db/migration")
                    .load()
                    .migrate();

            try (Connection connection = DriverManager.getConnection(schemaUrl, "root", rootPassword);
                 Statement statement = connection.createStatement();
                 ResultSet states = statement.executeQuery("SELECT publication_state FROM post ORDER BY id")) {
                for (String expected : List.of("PUBLISHED", "PUBLISHED_WITH_CHANGES", "UNPUBLISHED", "PUBLISHED_WITH_CHANGES")) {
                    assertThat(states.next()).isTrue();
                    assertThat(states.getString(1)).isEqualTo(expected);
                }
            }

            try (Connection connection = DriverManager.getConnection(schemaUrl, "root", rootPassword);
                 Statement statement = connection.createStatement();
                 ResultSet resultSet = statement.executeQuery("SELECT username, nickname FROM user ORDER BY id")) {
                assertThat(resultSet.next()).isTrue();
                assertThat(resultSet.getString("username")).isEqualTo("legacy-reader");
                assertThat(resultSet.getString("nickname")).isEqualTo("legacy-reader");
                assertThat(resultSet.next()).isTrue();
                assertThat(resultSet.getString("username")).isEqualTo("legacy-admin");
                assertThat(resultSet.getString("nickname")).isEqualTo("legacy-admin");
                assertThat(resultSet.next()).isFalse();
            }

            try (Connection connection = DriverManager.getConnection(schemaUrl, "root", rootPassword);
                 Statement statement = connection.createStatement();
                 ResultSet resultSet = statement.executeQuery("""
                         SELECT CHARACTER_MAXIMUM_LENGTH FROM information_schema.columns
                         WHERE table_schema = '%s' AND table_name = 'user' AND column_name = 'nickname'
                         """.formatted(schema))) {
                assertThat(resultSet.next()).isTrue();
                assertThat(resultSet.getInt(1)).isEqualTo(50);
            }
        } finally {
            try (Connection root = DriverManager.getConnection(rootUrl, "root", rootPassword);
                 Statement statement = root.createStatement()) {
                statement.execute("DROP DATABASE IF EXISTS " + schema);
            }
        }
    }
}
