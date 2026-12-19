package com.blog.it;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 后台登录、限流与退出。测试环境的后台账号由基类在测试前插入。 */
class AuthApiTest extends IntegrationTestBase {

    private static final String LOGIN_BODY = "{\"username\":\"test-admin\",\"password\":\"test-password\"}";

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbcTemplate;
    @Autowired PasswordEncoder passwordEncoder;

    @Test
    void loginReturnsTokenThatUnlocksAdminEndpoints() throws Exception {
        String token = login(LOGIN_BODY)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andReturn().getResponse().getContentAsString();
        String jwt = JsonPath.read(token, "$.data.token");
        assertThat(jwt).isNotBlank();

        // 退出接口在后台路径下，能调用成功说明令牌被接受
        mockMvc.perform(post("/api/admin/auth/logout").header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0));
    }

    @Test
    void wrongPasswordOrUnknownUserReturns401() throws Exception {
        login("{\"username\":\"test-admin\",\"password\":\"wrong-password\"}")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));
        login("{\"username\":\"no-such-user\",\"password\":\"test-password\"}")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));
    }

    @Test
    void fiveFailuresLockTheAccountEvenWithCorrectPassword() throws Exception {
        jdbcTemplate.update("""
                        INSERT INTO user (id, username, nickname, email, password_hash, role, created_at)
                        VALUES (?, ?, ?, NULL, ?, 'ADMIN', ?)
                        """,
                1L, "lock-admin", "锁定管理员", passwordEncoder.encode("lock-password"), java.time.LocalDateTime.now());
        String correctBody = "{\"username\":\"lock-admin\",\"password\":\"lock-password\"}";
        String wrongBody = "{\"username\":\"lock-admin\",\"password\":\"wrong\"}";

        for (int i = 0; i < 5; i++) {
            login(wrongBody).andExpect(status().isUnauthorized());
        }

        login(correctBody)
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value(2001));
    }

    @Test
    void logoutMakesTokenUseless() throws Exception {
        String token = login(LOGIN_BODY).andReturn().getResponse().getContentAsString();
        String jwt = JsonPath.read(token, "$.data.token");

        mockMvc.perform(post("/api/admin/auth/logout").header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/admin/posts").header("Authorization", "Bearer " + jwt))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));
    }

    @Test
    void logoutRequiresLogin() throws Exception {
        mockMvc.perform(post("/api/admin/auth/logout"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void blankLoginRequestReturns400() throws Exception {
        login("{\"username\":\"\",\"password\":\"\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
    }

    @Test
    void malformedLoginBodyReturns400() throws Exception {
        login("{not-json}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
    }

    @Test
    void readerCannotUseAdminLogin() throws Exception {
        insertReader();

        login("{\"username\":\"test-reader\",\"password\":\"reader-password\"}")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));
    }

    @Test
    void adminCannotUseReaderLogin() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"account\":\"test-admin\",\"password\":\"test-password\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));
    }

    @Test
    void readerCanLoginWithUsernameOrEmail() throws Exception {
        insertReader();

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"account\":\"test-reader\",\"password\":\"reader-password\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value("test-reader"))
                .andExpect(jsonPath("$.data.nickname").value("测试读者"));
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"account\":\"reader@test.com\",\"password\":\"reader-password\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value("test-reader"))
                .andExpect(jsonPath("$.data.nickname").value("测试读者"));
    }

    private ResultActions login(String body) throws Exception {
        return mockMvc.perform(post("/api/admin/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }
}
