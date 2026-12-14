package com.blog.service.storage;

import com.aliyun.oss.OSS;
import com.aliyun.oss.model.ObjectMetadata;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.io.InputStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

class OssImageStorageTest {

    @Test
    void uploadsObjectWithMetadataAndReturnsPublicUrl() throws Exception {
        OSS oss = mock(OSS.class);
        StorageProperties properties = new StorageProperties("oss",
                new StorageProperties.Oss("https://oss-cn-hangzhou-internal.aliyuncs.com",
                        "my-bucket", "ak", "sk", "https://cdn.example.com", "blog"));
        OssImageStorage storage = new OssImageStorage(properties, oss);
        byte[] content = {1, 2, 3};

        String url = storage.store(content, "png", "image/png");

        ArgumentCaptor<String> keyCaptor = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<InputStream> streamCaptor = ArgumentCaptor.forClass(InputStream.class);
        ArgumentCaptor<ObjectMetadata> metaCaptor = ArgumentCaptor.forClass(ObjectMetadata.class);
        verify(oss).putObject(eq("my-bucket"), keyCaptor.capture(), streamCaptor.capture(), metaCaptor.capture());
        assertThat(keyCaptor.getValue()).matches("blog/\\d{4}/\\d{2}/[0-9a-f-]{36}\\.png");
        assertThat(streamCaptor.getValue().readAllBytes()).containsExactly(content);
        assertThat(url).isEqualTo("https://cdn.example.com/" + keyCaptor.getValue());
        assertThat(metaCaptor.getValue().getContentType()).isEqualTo("image/png");
        assertThat(metaCaptor.getValue().getCacheControl()).isEqualTo("public, max-age=31536000, immutable");
    }

    @Test
    void trimsPrefixAndPublicBaseUrlSlashes() {
        OSS oss = mock(OSS.class);
        StorageProperties properties = new StorageProperties("oss",
                new StorageProperties.Oss("https://oss-cn-hangzhou-internal.aliyuncs.com",
                        "my-bucket", "ak", "sk", "https://cdn.example.com///", "/custom/"));
        OssImageStorage storage = new OssImageStorage(properties, oss);

        String url = storage.store(new byte[]{1, 2, 3}, "jpg", "image/jpeg");

        ArgumentCaptor<String> keyCaptor = ArgumentCaptor.forClass(String.class);
        verify(oss).putObject(eq("my-bucket"), keyCaptor.capture(),
                any(InputStream.class), any(ObjectMetadata.class));
        assertThat(keyCaptor.getValue()).matches("custom/\\d{4}/\\d{2}/[0-9a-f-]{36}\\.jpg");
        assertThat(url).isEqualTo("https://cdn.example.com/" + keyCaptor.getValue());
    }

    @Test
    void usesBlogAsDefaultPrefixWhenPrefixIsBlankAfterTrimming() {
        OSS oss = mock(OSS.class);
        StorageProperties properties = new StorageProperties("oss",
                new StorageProperties.Oss("https://oss-cn-hangzhou-internal.aliyuncs.com",
                        "my-bucket", "ak", "sk", "https://cdn.example.com", "///"));
        OssImageStorage storage = new OssImageStorage(properties, oss);

        storage.store(new byte[]{1, 2, 3}, "png", "image/png");

        ArgumentCaptor<String> keyCaptor = ArgumentCaptor.forClass(String.class);
        verify(oss).putObject(eq("my-bucket"), keyCaptor.capture(),
                any(InputStream.class), any(ObjectMetadata.class));
        assertThat(keyCaptor.getValue()).matches("blog/\\d{4}/\\d{2}/[0-9a-f-]{36}\\.png");
    }

    @Test
    void missingConfigurationFailsBeforeCallingOss() {
        OSS oss = mock(OSS.class);
        StorageProperties properties = new StorageProperties("oss",
                new StorageProperties.Oss("", "", "", "", "", "blog"));
        OssImageStorage storage = new OssImageStorage(properties, oss);

        assertThatThrownBy(() -> storage.store(new byte[]{1}, "png", "image/png"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("OSS");
        verifyNoInteractions(oss);
    }
}
