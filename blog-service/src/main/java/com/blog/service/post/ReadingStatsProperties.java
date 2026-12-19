package com.blog.service.post;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.ZoneId;

/** 阅读统计配置，来自配置文件中的 blog.stats。未配置时默认使用 Asia/Shanghai。 */
@ConfigurationProperties(prefix = "blog.stats")
public record ReadingStatsProperties(String timeZone) {

    private static final String DEFAULT_TIME_ZONE = "Asia/Shanghai";

    public ReadingStatsProperties {
        if (timeZone == null || timeZone.isBlank()) {
            timeZone = DEFAULT_TIME_ZONE;
        } else {
            timeZone = timeZone.trim();
        }
    }

    public ZoneId zoneId() {
        return ZoneId.of(timeZone);
    }
}
