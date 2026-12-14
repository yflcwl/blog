package com.blog.it;

import com.blog.service.storage.ImageStorage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 后台上传图片接口：上传成功、内容校验、权限与存储失败。 */
@Import(UploadApiTest.FakeStorageConfig.class)
class UploadApiTest extends IntegrationTestBase {

    private static final byte[] PNG_BYTES = {
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x01, 0x02, 0x03
    };
    private static final String CDN_URL = "https://cdn.example.com/blog/2026/12/a.png";
    private static final int FIVE_MB = 5 * 1024 * 1024;

    @Autowired
    FakeImageStorage fakeStorage;

    @BeforeEach
    void resetFakeStorage() {
        fakeStorage.reset();
    }

    @Test
    void adminUploadsImageAndGetsOssUrl() throws Exception {
        MockMultipartFile file = new MockMultipartFile("file", "Photo.PNG", "image/png", PNG_BYTES);

        mockMvc.perform(multipart("/api/admin/uploads").file(file)
                        .header("Authorization", "Bearer " + adminToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.url").value(CDN_URL));

        assertThat(fakeStorage.callCount).isEqualTo(1);
        assertThat(fakeStorage.content).isEqualTo(PNG_BYTES);
        assertThat(fakeStorage.extension).isEqualTo("png");
        assertThat(fakeStorage.contentType).isEqualTo("image/png");
    }

    @Test
    void rejectsUnsupportedContentAndOversizeAndMissingFile() throws Exception {
        String token = adminToken();

        mockMvc.perform(multipart("/api/admin/uploads")
                        .file(new MockMultipartFile("file", "note.txt", "text/plain",
                                "hello".getBytes(StandardCharsets.UTF_8)))
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000))
                .andExpect(jsonPath("$.message").value("只支持 jpg、png、gif、webp 格式"));

        mockMvc.perform(multipart("/api/admin/uploads")
                        .file(new MockMultipartFile("file", "fake.png", "image/png",
                                "not an image".getBytes(StandardCharsets.UTF_8)))
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000))
                .andExpect(jsonPath("$.message").value("图片内容无效"));

        mockMvc.perform(multipart("/api/admin/uploads")
                        .file(new MockMultipartFile("file", "empty.png", "image/png", new byte[0]))
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000))
                .andExpect(jsonPath("$.message").value("请选择图片"));

        byte[] oversize = new byte[FIVE_MB + 1];
        System.arraycopy(PNG_BYTES, 0, oversize, 0, PNG_BYTES.length);
        mockMvc.perform(multipart("/api/admin/uploads")
                        .file(new MockMultipartFile("file", "big.png", "image/png", oversize))
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000))
                .andExpect(jsonPath("$.message").value("图片不能超过 5 MB"));

        mockMvc.perform(multipart("/api/admin/uploads")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000))
                .andExpect(jsonPath("$.message").value("请选择图片"));

        assertThat(fakeStorage.callCount).isZero();
    }

    @Test
    void uploadRequiresAdminToken() throws Exception {
        MockMultipartFile file = new MockMultipartFile("file", "photo.png", "image/png", PNG_BYTES);

        mockMvc.perform(multipart("/api/admin/uploads").file(file))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));

        long userId = insertReader();
        mockMvc.perform(multipart("/api/admin/uploads").file(file)
                        .header("Authorization", "Bearer " + readerToken(userId)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(2003));

        assertThat(fakeStorage.callCount).isZero();
    }

    @Test
    void storageFailureReturnsGeneric500WithoutDetails() throws Exception {
        fakeStorage.failure = new IllegalStateException("oss-secret-bucket");

        String body = mockMvc.perform(multipart("/api/admin/uploads")
                        .file(new MockMultipartFile("file", "photo.png", "image/png", PNG_BYTES))
                        .header("Authorization", "Bearer " + adminToken()))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.code").value(5000))
                .andExpect(jsonPath("$.message").value("服务端错误"))
                .andReturn().getResponse().getContentAsString();

        assertThat(body).doesNotContain("oss-secret-bucket");
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class FakeStorageConfig {

        @Bean
        @Primary
        FakeImageStorage fakeImageStorage() {
            return new FakeImageStorage();
        }
    }

    static class FakeImageStorage implements ImageStorage {

        byte[] content;
        String extension;
        String contentType;
        int callCount;
        String url = CDN_URL;
        RuntimeException failure;

        @Override
        public String store(byte[] content, String extension, String contentType) {
            callCount++;
            this.content = content;
            this.extension = extension;
            this.contentType = contentType;
            if (failure != null) {
                throw failure;
            }
            return url;
        }

        void reset() {
            content = null;
            extension = null;
            contentType = null;
            callCount = 0;
            url = CDN_URL;
            failure = null;
        }
    }
}
