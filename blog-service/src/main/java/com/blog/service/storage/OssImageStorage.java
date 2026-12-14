package com.blog.service.storage;

import com.aliyun.oss.OSS;
import com.aliyun.oss.OSSClientBuilder;
import com.aliyun.oss.model.ObjectMetadata;
import jakarta.annotation.PreDestroy;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import java.io.ByteArrayInputStream;
import java.time.LocalDate;
import java.util.Locale;
import java.util.UUID;

@Service
@ConditionalOnProperty(name = "blog.storage.type", havingValue = "oss", matchIfMissing = true)
public class OssImageStorage implements ImageStorage {

    private static final String CACHE_CONTROL = "public, max-age=31536000, immutable";

    private final StorageProperties properties;
    private volatile OSS ossClient;
    private volatile boolean ownsClient;

    @Autowired
    public OssImageStorage(StorageProperties properties) {
        this.properties = properties;
    }

    OssImageStorage(StorageProperties properties, OSS ossClient) {
        this.properties = properties;
        this.ossClient = ossClient;
    }

    @Override
    public String store(byte[] content, String extension, String contentType) {
        StorageProperties.Oss oss = requireConfig();
        String key = buildKey(oss.prefix(), extension);
        ObjectMetadata metadata = new ObjectMetadata();
        metadata.setContentType(contentType);
        metadata.setCacheControl(CACHE_CONTROL);
        resolveClient(oss).putObject(oss.bucket(), key, new ByteArrayInputStream(content), metadata);
        return stripTrailingSlashes(oss.publicBaseUrl()) + "/" + key;
    }

    private StorageProperties.Oss requireConfig() {
        StorageProperties.Oss oss = properties == null ? null : properties.oss();
        if (oss == null || isBlank(oss.endpoint()) || isBlank(oss.bucket())
                || isBlank(oss.accessKeyId()) || isBlank(oss.accessKeySecret())) {
            throw new IllegalStateException("OSS 存储未配置");
        }
        if (isBlank(oss.publicBaseUrl())) {
            throw new IllegalStateException("OSS 公网访问地址未配置");
        }
        return oss;
    }

    private synchronized OSS resolveClient(StorageProperties.Oss oss) {
        if (ossClient == null) {
            ossClient = new OSSClientBuilder().build(oss.endpoint(), oss.accessKeyId(), oss.accessKeySecret());
            ownsClient = true;
        }
        return ossClient;
    }

    private String buildKey(String prefix, String extension) {
        String normalizedPrefix = prefix == null ? "" : prefix.replaceAll("^/+|/+$", "");
        if (normalizedPrefix.isEmpty()) {
            normalizedPrefix = "blog";
        }
        LocalDate today = LocalDate.now();
        return String.format(Locale.ROOT, "%s/%04d/%02d/%s.%s", normalizedPrefix,
                today.getYear(), today.getMonthValue(), UUID.randomUUID(), extension);
    }

    private String stripTrailingSlashes(String url) {
        return url.replaceAll("/+$", "");
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    @PreDestroy
    synchronized void closeClient() {
        if (ownsClient && ossClient != null) {
            ossClient.shutdown();
        }
    }
}
