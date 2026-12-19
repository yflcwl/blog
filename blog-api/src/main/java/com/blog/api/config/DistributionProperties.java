package com.blog.api.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 内容分发配置，来自配置文件中的 blog.distribution。
 * baseUrl 是站点对外根地址；template 是构建后的 index.html 模板位置。
 */
@ConfigurationProperties(prefix = "blog.distribution")
public record DistributionProperties(String baseUrl, String template) {

    /** 站点对外根地址，去掉首尾空白和末尾的斜杠；未配置或为空白时返回 null。 */
    public String normalizedBaseUrl() {
        if (baseUrl == null) {
            return null;
        }
        String value = baseUrl.trim();
        while (value.endsWith("/")) {
            value = value.substring(0, value.length() - 1);
        }
        return value.isEmpty() ? null : value;
    }
}
