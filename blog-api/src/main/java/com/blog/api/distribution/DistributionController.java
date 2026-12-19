package com.blog.api.distribution;

import com.blog.api.config.DistributionProperties;
import com.blog.api.config.SiteProperties;
import com.blog.service.distribution.DistributionService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;

/** 公开内容分发接口：RSS、站点地图、robots.txt 和文章分享页 HTML。站点根地址只读配置，不使用请求 Host。 */
@RestController
@RequestMapping("/api/distribution")
public class DistributionController {

    private static final Logger log = LoggerFactory.getLogger(DistributionController.class);

    private static final MediaType RSS_MEDIA_TYPE = new MediaType("application", "rss+xml", StandardCharsets.UTF_8);
    private static final MediaType SITEMAP_MEDIA_TYPE = new MediaType("application", "xml", StandardCharsets.UTF_8);
    private static final MediaType TEXT_PLAIN_UTF8 = new MediaType("text", "plain", StandardCharsets.UTF_8);
    private static final MediaType TEXT_HTML_UTF8 = new MediaType("text", "html", StandardCharsets.UTF_8);

    private final DistributionProperties properties;
    private final DistributionService distributionService;
    private final SiteProperties siteProperties;

    public DistributionController(DistributionProperties properties, DistributionService distributionService,
                                  SiteProperties siteProperties) {
        this.properties = properties;
        this.distributionService = distributionService;
        this.siteProperties = siteProperties;
    }

    @GetMapping("/rss.xml")
    public ResponseEntity<String> rss() {
        String baseUrl = properties.normalizedBaseUrl();
        if (baseUrl == null) {
            return unavailable();
        }
        String description = firstNonBlank(siteProperties.tagline(), siteProperties.intro(), siteProperties.about());
        return ResponseEntity.ok()
                .contentType(RSS_MEDIA_TYPE)
                .body(distributionService.buildRss(baseUrl, siteProperties.name(), description));
    }

    @GetMapping("/sitemap.xml")
    public ResponseEntity<String> sitemap() {
        String baseUrl = properties.normalizedBaseUrl();
        if (baseUrl == null) {
            return unavailable();
        }
        return ResponseEntity.ok()
                .contentType(SITEMAP_MEDIA_TYPE)
                .body(distributionService.buildSitemap(baseUrl));
    }

    @GetMapping("/robots.txt")
    public ResponseEntity<String> robots() {
        String baseUrl = properties.normalizedBaseUrl();
        if (baseUrl == null) {
            return unavailable();
        }
        return ResponseEntity.ok()
                .contentType(TEXT_PLAIN_UTF8)
                .body(distributionService.buildRobots(baseUrl));
    }

    @GetMapping("/posts/{slug}")
    public ResponseEntity<String> sharePost(@PathVariable String slug) {
        String baseUrl = properties.normalizedBaseUrl();
        if (baseUrl == null) {
            return unavailable();
        }
        try {
            String html = distributionService.renderPostHtml(
                    baseUrl, properties.template(), slug, siteProperties.name());
            return ResponseEntity.ok()
                    .contentType(TEXT_HTML_UTF8)
                    .body(html);
        } catch (DistributionService.TemplateUnavailableException e) {
            log.error("分发模板不可用", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .contentType(TEXT_PLAIN_UTF8)
                    .body("分享页面暂不可用");
        }
    }

    private static ResponseEntity<String> unavailable() {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .contentType(TEXT_PLAIN_UTF8)
                .body("内容分发未配置站点根地址");
    }

    private static String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value.trim();
            }
        }
        return "";
    }
}
