package com.blog.it;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.mysql.MySQLContainer;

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

    // admin_user 不清空：其中的账号是应用启动时按配置创建的，清空后不会再自动创建
    @BeforeEach
    void clearTables() {
        for (String table : new String[]{"post_like", "post_tag", "post_draft", "post", "tag", "category"}) {
            jdbcTemplate.update("DELETE FROM " + table);
        }
    }

    // 不使用 Testcontainers 的 JUnit 扩展：它会在每个测试类结束后停掉容器，下一个测试类就连不上了。
    private static MySQLContainer startMysqlOnce() {
        MySQLContainer mysql = new MySQLContainer("mysql:8.0.45");
        mysql.start();
        return mysql;
    }
}
