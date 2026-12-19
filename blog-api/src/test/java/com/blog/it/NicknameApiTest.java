package com.blog.it;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 注册时填写昵称的接口行为。 */
class NicknameApiTest extends IntegrationTestBase {

    @Autowired MockMvc mockMvc;

    @Test
    void registerStoresTrimmedNickname() throws Exception {
        jdbcTemplate.update("DELETE FROM email_code WHERE email = ?", "new-reader@test.com");
        jdbcTemplate.update("""
                        INSERT INTO email_code (email, purpose, code, expires_at, created_at)
                        VALUES (?, 'register', '123456', ?, ?)
                        """, "new-reader@test.com", LocalDateTime.now().plusMinutes(5), LocalDateTime.now());

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"new-reader","nickname":"  新昵称  ","email":"new-reader@test.com","code":"123456","password":"reader-password"}
                                """))
                .andExpect(status().isOk());

        assertThat(jdbcTemplate.queryForObject(
                "SELECT nickname FROM user WHERE username = 'new-reader'", String.class)).isEqualTo("新昵称");
    }

    @Test
    void registerRejectsBlankOrTooLongNickname() throws Exception {
        jdbcTemplate.update("DELETE FROM email_code WHERE email = ?", "new-reader@test.com");
        jdbcTemplate.update("""
                        INSERT INTO email_code (email, purpose, code, expires_at, created_at)
                        VALUES (?, 'register', '123456', ?, ?)
                        """, "new-reader@test.com", LocalDateTime.now().plusMinutes(5), LocalDateTime.now());

        for (String nickname : new String[]{"   ", "a".repeat(51)}) {
            mockMvc.perform(post("/api/auth/register")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"username\":\"new-reader\",\"nickname\":\"" + nickname
                                    + "\",\"email\":\"new-reader@test.com\",\"code\":\"123456\",\"password\":\"reader-password\"}"))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value(1000));
        }

        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM user WHERE username = 'new-reader'", Integer.class)).isZero();
    }
}
