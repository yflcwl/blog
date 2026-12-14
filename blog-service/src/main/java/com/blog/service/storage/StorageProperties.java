package com.blog.service.storage;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** 图片存储配置，来自配置文件中的 blog.storage。 */
@ConfigurationProperties(prefix = "blog.storage")
public record StorageProperties(String type, Oss oss) {

    public record Oss(String endpoint, String bucket, String accessKeyId, String accessKeySecret,
                      String publicBaseUrl, String prefix) {
    }
}
