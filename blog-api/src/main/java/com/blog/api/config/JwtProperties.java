package com.blog.api.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** 后台令牌的签名密钥，来自配置文件中的 blog.jwt。 */
@ConfigurationProperties(prefix = "blog.jwt")
public record JwtProperties(String secret) {
}
