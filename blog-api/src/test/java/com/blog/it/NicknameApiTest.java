package com.blog.it;

import com.blog.data.entity.Post;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 注册和修改昵称的接口行为。 */
class NicknameApiTest extends IntegrationTestBase {

    @Autowired MockMvc mockMvc;
    @Autowired PostMapper postMapper;
    @Autowired PostTagMapper postTagMapper;

    @Test
    void registerStoresTrimmedNickname() throws Exception {
        assertRegisterNickname("  新昵称  ", "新昵称");
    }

    @Test
    void registerRejectsBlankOrTooLongNickname() throws Exception {
        prepareRegisterCode();

        for (String nickname : new String[]{"   ", "a".repeat(51)}) {
            mockMvc.perform(post("/api/auth/register")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(registerBody(nickname)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value(1000));
        }

        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM user WHERE username = 'new-reader'", Integer.class)).isZero();
    }

    @Test
    void registerAcceptsPaddedFiftyCharNickname() throws Exception {
        assertRegisterNickname("  " + "a".repeat(50) + "  ", "a".repeat(50));
    }

    @Test
    void registerAcceptsTwentySixEmojiNickname() throws Exception {
        String nickname = "😀".repeat(26);
        assertRegisterNickname(nickname, nickname);
    }

    @Test
    void registerTrimsUnicodeWhitespace() throws Exception {
        assertRegisterNickname("\u3000新昵称\u3000", "新昵称");
    }

    @Test
    void registerRejectsUnicodeWhitespaceNickname() throws Exception {
        prepareRegisterCode();

        for (String nickname : new String[]{"\u3000", "\u00A0"}) {
            mockMvc.perform(post("/api/auth/register")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(registerBody(nickname)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value(1000));
        }

        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM user WHERE username = 'new-reader'", Integer.class)).isZero();
    }

    @Test
    void readerCanUpdateOwnNicknameWithTrim() throws Exception {
        long userId = insertReader();

        mockMvc.perform(put("/api/auth/nickname")
                        .header("Authorization", "Bearer " + readerToken(userId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(nicknameBody("  新昵称  ")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.nickname").value("新昵称"));

        assertThat(jdbcTemplate.queryForObject(
                "SELECT nickname FROM user WHERE id = ?", String.class, userId)).isEqualTo("新昵称");
    }

    @Test
    void updateNicknameAcceptsPaddedFiftyCharNickname() throws Exception {
        long userId = insertReader();
        String expected = "b".repeat(50);

        mockMvc.perform(put("/api/auth/nickname")
                        .header("Authorization", "Bearer " + readerToken(userId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(nicknameBody(" " + expected + " ")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.nickname").value(expected));
    }

    @Test
    void updateNicknameTrimsUnicodeWhitespace() throws Exception {
        long userId = insertReader();

        mockMvc.perform(put("/api/auth/nickname")
                        .header("Authorization", "Bearer " + readerToken(userId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(nicknameBody("\u3000新昵称\u3000")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.nickname").value("新昵称"));
    }

    @Test
    void updateNicknameRejectsUnicodeWhitespaceOnly() throws Exception {
        long userId = insertReader();

        mockMvc.perform(put("/api/auth/nickname")
                        .header("Authorization", "Bearer " + readerToken(userId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(nicknameBody("\u3000")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
    }

    @Test
    void updateNicknameValidatesInputAndRequiresReaderToken() throws Exception {
        long userId = insertReader();

        mockMvc.perform(put("/api/auth/nickname")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(nicknameBody("新昵称")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));

        mockMvc.perform(put("/api/auth/nickname")
                        .header("Authorization", "Bearer " + adminToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(nicknameBody("新昵称")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(2003));

        for (String nickname : new String[]{"   ", "a".repeat(51)}) {
            mockMvc.perform(put("/api/auth/nickname")
                            .header("Authorization", "Bearer " + readerToken(userId))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(nicknameBody(nickname)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value(1000));
        }

        mockMvc.perform(put("/api/auth/nickname")
                        .header("Authorization", "Bearer " + readerToken(9999L))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(nicknameBody("新昵称")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000));
    }

    @Test
    void updateNicknameIgnoresOtherUserFields() throws Exception {
        long userId = insertReader();
        jdbcTemplate.update("""
                        INSERT INTO user (id, username, nickname, email, password_hash, role, created_at)
                        VALUES (?, ?, ?, ?, ?, 'READER', ?)
                        """,
                8002L, "test-reader-2", "读者二", "reader2@test.com",
                passwordEncoder.encode("reader-password"), LocalDateTime.now());

        mockMvc.perform(put("/api/auth/nickname")
                        .header("Authorization", "Bearer " + readerToken(userId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nickname\":\"新昵称\",\"id\":8002,\"userId\":8002}"))
                .andExpect(status().isOk());
        assertThat(jdbcTemplate.queryForObject(
                "SELECT nickname FROM user WHERE id = ?", String.class, 8002L)).isEqualTo("读者二");
    }

    @Test
    void changingNicknameUpdatesExistingComments() throws Exception {
        Post post = TestData.post(postMapper, postTagMapper, "nickname-comment", true);
        long userId = insertReader();
        mockMvc.perform(post("/api/posts/" + post.getId() + "/comments")
                        .header("Authorization", "Bearer " + readerToken(userId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"评论内容\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/auth/nickname")
                        .header("Authorization", "Bearer " + readerToken(userId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(nicknameBody("改后昵称")))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/posts/" + post.getId() + "/comments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].nickname").value("改后昵称"));
    }

    private void prepareRegisterCode() {
        jdbcTemplate.update("DELETE FROM email_code WHERE email = ?", "new-reader@test.com");
        jdbcTemplate.update("""
                        INSERT INTO email_code (email, purpose, code, expires_at, created_at)
                        VALUES (?, 'register', '123456', ?, ?)
                        """, "new-reader@test.com", LocalDateTime.now().plusMinutes(5), LocalDateTime.now());
    }

    private String registerBody(String nickname) {
        return "{\"username\":\"new-reader\",\"nickname\":\"" + nickname
                + "\",\"email\":\"new-reader@test.com\",\"code\":\"123456\",\"password\":\"reader-password\"}";
    }

    private String nicknameBody(String nickname) {
        return "{\"nickname\":\"" + nickname + "\"}";
    }

    private void assertRegisterNickname(String nickname, String expected) throws Exception {
        prepareRegisterCode();
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerBody(nickname)))
                .andExpect(status().isOk());
        assertThat(jdbcTemplate.queryForObject(
                "SELECT nickname FROM user WHERE username = 'new-reader'", String.class)).isEqualTo(expected);
    }
}
