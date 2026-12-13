package com.blog.api.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 站点信息，来自配置文件中的 blog.site。
 * tagline 和 intro 是首页首屏的标题和说明。每一项都由站主填写，留空时页面上不显示对应内容。
 */
@ConfigurationProperties(prefix = "blog.site")
public record SiteProperties(String name, String author, String about, String tagline, String intro) {
}
