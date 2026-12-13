package com.blog.api.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** 后台初始账号，来自配置文件中的 blog.admin。 */
@ConfigurationProperties(prefix = "blog.admin")
public record AdminProperties(String username, String password) {
}
