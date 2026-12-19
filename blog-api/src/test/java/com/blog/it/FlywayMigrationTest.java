package com.blog.it;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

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
}
