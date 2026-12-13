package com.blog.api.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** 站点信息，来自配置文件中的 blog.site。 */
@ConfigurationProperties(prefix = "blog.site")
public record SiteProperties(String name, String author, String about) {
}
