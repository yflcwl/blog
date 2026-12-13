package com.blog.it;

import com.blog.api.security.AdminUserInitializer;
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

/** 后台登录、限流与退出。测试环境的后台账号由基类中的配置指定。 */
class AuthApiTest extends IntegrationTestBase {

    private static final String LOGIN_BODY = "{\"username\":\"test-admin\",\"password\":\"test-password\"}";

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbcTemplate;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired AdminUserInitializer adminUserInitializer;

    @Test
    void startupCreatesOneAdminWhosePasswordIsHashed() {
        // 基类不清空 admin_user，所以这里看到的是启动时创建的那个账号
        assertThat(countAdmins("test-admin")).isEqualTo(1);
        String hash = jdbcTemplate.queryForObject(
                "SELECT password_hash FROM admin_user WHERE username = 'test-admin'", String.class);

        assertThat(hash).isNotEqualTo("test-password");
        assertThat(passwordEncoder.matches("test-password", hash)).isTrue();

        // 账号已存在时再次执行初始化，不会重复创建
        adminUserInitializer.run(null);

        assertThat(countAdmins("test-admin")).isEqualTo(1);
    }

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
        jdbcTemplate.update("INSERT INTO admin_user (id, username, password_hash) VALUES (?, ?, ?)",
                1L, "lock-admin", passwordEncoder.encode("lock-password"));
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

    private Integer countAdmins(String username) {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM admin_user WHERE username = ?", Integer.class, username);
    }

    private ResultActions login(String body) throws Exception {
        return mockMvc.perform(post("/api/admin/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }
}
