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
 * 后台账号和令牌密钥使用固定的测试值。
 * 测试进程退出后，Testcontainers 的清理容器会自动删除这个临时容器。
 */
@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "blog.admin.username=test-admin",
        "blog.admin.password=test-password",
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

    // admin_user 不清空：其中的账号是应用启动时按配置创建的，清空后不会再自动创建
    @BeforeEach
    void clearTables() {
        for (String table : new String[]{"post_like", "post_tag", "post_draft", "post", "tag", "category"}) {
            jdbcTemplate.update("DELETE FROM " + table);
        }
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
