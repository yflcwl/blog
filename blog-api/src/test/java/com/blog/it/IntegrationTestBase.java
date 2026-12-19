package com.blog.it;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.mysql.MySQLContainer;
import tools.jackson.databind.ObjectMapper;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 集成测试的基类。启动一个临时 MySQL，版本与本机开发用的容器一致，整个测试进程共用这一个容器。
 * 容器在测试类和测试方法之间不重启，所以每个测试开始前清空业务表，保证测试互不影响。
 * 后台账号在测试开始前插入固定值，令牌密钥使用固定的测试值。
 * 测试进程退出后，Testcontainers 的清理容器会自动删除这个临时容器。
 */
@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "blog.jwt.secret=test-secret-test-secret-test-secret-0001"
})
public abstract class IntegrationTestBase {

    @ServiceConnection
    static final MySQLContainer MYSQL = startMysqlOnce();

    @Autowired
    JdbcTemplate jdbcTemplate;
    @Autowired
    MockMvc mockMvc;
    @Autowired
    ObjectMapper objectMapper;
    @Autowired
    org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;

    @Autowired
    com.blog.api.auth.TokenService tokenService;

    @BeforeEach
    void clearTablesAndInsertAdmin() {
        for (String table : new String[]{"post_favorite", "post_view_dedupe", "post_view_daily", "series_post", "series", "comment", "post_like", "post_tag", "post_draft", "post", "tag", "user"}) {
            Integer exists = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?",
                    Integer.class, table);
            if (exists != null && exists > 0) {
                jdbcTemplate.update("DELETE FROM " + table);
            }
        }
        jdbcTemplate.update("DELETE FROM user WHERE username = 'test-admin'");
        jdbcTemplate.update("""
                        INSERT INTO user (id, username, nickname, email, password_hash, role, created_at)
                        VALUES (?, ?, ?, NULL, ?, 'ADMIN', ?)
                        """,
                9001L, "test-admin", "测试管理员", passwordEncoder.encode("test-password"), java.time.LocalDateTime.now());
    }

    /** 插入一个固定的读者账号，并返回其编号。点赞、评论等需要登录的测试用。 */
    long insertReader() {
        jdbcTemplate.update("DELETE FROM user WHERE email = 'reader@test.com'");
        jdbcTemplate.update("""
                        INSERT INTO user (id, username, nickname, email, password_hash, role, created_at)
                        VALUES (?, ?, ?, ?, ?, 'READER', ?)
                        """,
                8001L, "test-reader", "测试读者", "reader@test.com", passwordEncoder.encode("reader-password"),
                java.time.LocalDateTime.now());
        return 8001L;
    }

    /** 用测试环境中的后台账号登录，返回令牌。 */
    String adminToken() throws Exception {
        String body = mockMvc.perform(post("/api/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"test-admin\",\"password\":\"test-password\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.data.token");
    }

    /** 为指定读者编号签发读者令牌，用于点赞、评论等需要登录的接口。 */
    String readerToken(long userId) {
        return tokenService.issue(String.valueOf(userId),
                java.util.Map.of(com.blog.api.auth.TokenService.CLAIM_TYPE,
                        com.blog.api.auth.TokenService.TYPE_READER));
    }

    /** 携带后台令牌发送请求。body 为 null 时不带请求体。 */
    ResultActions adminRequest(HttpMethod method, String path, Object body) throws Exception {
        MockHttpServletRequestBuilder request = request(method, path);
        if (body != null) {
            request = request.contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body));
        }
        return mockMvc.perform(request.header("Authorization", "Bearer " + adminToken()));
    }

    /** 读取响应中 data 下的一个字段。 */
    <T> T data(ResultActions actions, String field) throws Exception {
        return JsonPath.read(actions.andReturn().getResponse().getContentAsString(), "$.data." + field);
    }

    // 不使用 Testcontainers 的 JUnit 扩展：它会在每个测试类结束后停掉容器，下一个测试类就连不上了。
    private static MySQLContainer startMysqlOnce() {
        MySQLContainer mysql = new MySQLContainer("mysql:8.0.45");
        mysql.start();
        return mysql;
    }
}
