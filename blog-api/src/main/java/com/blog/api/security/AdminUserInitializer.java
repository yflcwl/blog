package com.blog.api.security;

import com.blog.api.config.AdminProperties;
import com.blog.data.entity.AdminUser;
import com.blog.data.mapper.AdminUserMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** 启动时，如果数据库中没有任何后台账号，按配置创建一个。 */
@Component
public class AdminUserInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminUserInitializer.class);

    private final AdminUserMapper adminUserMapper;
    private final AdminProperties adminProperties;
    private final PasswordEncoder passwordEncoder;

    public AdminUserInitializer(AdminUserMapper adminUserMapper, AdminProperties adminProperties,
                                PasswordEncoder passwordEncoder) {
        this.adminUserMapper = adminUserMapper;
        this.adminProperties = adminProperties;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (adminUserMapper.selectCount(null) > 0) {
            return;
        }
        String username = adminProperties.username();
        String password = adminProperties.password();
        if (isBlank(username) || isBlank(password)) {
            log.warn("数据库中没有后台账号，且配置项 blog.admin.username、blog.admin.password 没有填写，"
                    + "本次没有创建账号。填写后重启应用即可创建。");
            return;
        }
        AdminUser admin = new AdminUser();
        admin.setUsername(username);
        admin.setPasswordHash(passwordEncoder.encode(password));
        adminUserMapper.insert(admin);
        log.info("已按配置创建后台账号 {}", username);
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
