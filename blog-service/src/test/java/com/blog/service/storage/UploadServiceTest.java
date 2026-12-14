package com.blog.service.storage;

import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class UploadServiceTest {

    private final ImageStorage storage = mock(ImageStorage.class);
    private final UploadService service = new UploadService(storage);

    private static final byte[] PNG = {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1};
    private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 1};
    private static final byte[] GIF = "GIF89a".getBytes(StandardCharsets.US_ASCII);
    private static final byte[] GIF87 = "GIF87a".getBytes(StandardCharsets.US_ASCII);
    private static final byte[] WEBP = "RIFF\0\0\0\0WEBP".getBytes(StandardCharsets.US_ASCII);

    @Test
    void passesValidImageToStorage() {
        when(storage.store(any(), anyString(), anyString()))
                .thenReturn("https://cdn.example.com/blog/2026/12/a.png");

        assertThat(service.upload("photo.PNG", PNG))
                .isEqualTo("https://cdn.example.com/blog/2026/12/a.png");

        verify(storage).store(eq(PNG), eq("png"), eq("image/png"));
    }

    @Test
    void normalizesJpegExtensionToJpg() {
        when(storage.store(any(), anyString(), anyString()))
                .thenReturn("https://cdn.example.com/blog/2026/12/a.jpg");

        assertThat(service.upload("photo.jpeg", JPEG))
                .isEqualTo("https://cdn.example.com/blog/2026/12/a.jpg");

        verify(storage).store(eq(JPEG), eq("jpg"), eq("image/jpeg"));
    }

    @Test
    void acceptsGifAndWebpByMagicBytes() {
        when(storage.store(any(), anyString(), anyString())).thenReturn("url");

        service.upload("anim.gif", GIF);
        verify(storage).store(eq(GIF), eq("gif"), eq("image/gif"));

        service.upload("old.gif", GIF87);
        verify(storage).store(eq(GIF87), eq("gif"), eq("image/gif"));

        service.upload("pic.webp", WEBP);
        verify(storage).store(eq(WEBP), eq("webp"), eq("image/webp"));
    }

    @Test
    void rejectsEmptyOrMissingContent() {
        BusinessException nullContent = catchThrowableOfType(
                () -> service.upload("photo.png", null), BusinessException.class);
        assertThat(nullContent).isNotNull();
        assertThat(nullContent.errorCode()).isEqualTo(ErrorCode.PARAM_INVALID);
        assertThat(nullContent).hasMessage("请选择图片");

        BusinessException emptyContent = catchThrowableOfType(
                () -> service.upload("photo.png", new byte[0]), BusinessException.class);
        assertThat(emptyContent).isNotNull();
        assertThat(emptyContent.errorCode()).isEqualTo(ErrorCode.PARAM_INVALID);
        assertThat(emptyContent).hasMessage("请选择图片");
    }

    @Test
    void rejectsUnsupportedOrMissingExtension() {
        BusinessException unsupported = catchThrowableOfType(
                () -> service.upload("a.txt", PNG), BusinessException.class);
        assertThat(unsupported).isNotNull();
        assertThat(unsupported.errorCode()).isEqualTo(ErrorCode.PARAM_INVALID);
        assertThat(unsupported).hasMessage("只支持 jpg、png、gif、webp 格式");

        BusinessException missing = catchThrowableOfType(
                () -> service.upload("photo", PNG), BusinessException.class);
        assertThat(missing).isNotNull();
        assertThat(missing.errorCode()).isEqualTo(ErrorCode.PARAM_INVALID);
        assertThat(missing).hasMessage("只支持 jpg、png、gif、webp 格式");
    }

    @Test
    void rejectsContentWhoseMagicDoesNotMatchExtension() {
        byte[] text = "not an image".getBytes(StandardCharsets.UTF_8);

        BusinessException exception = catchThrowableOfType(
                () -> service.upload("photo.png", text), BusinessException.class);

        assertThat(exception).isNotNull();
        assertThat(exception.errorCode()).isEqualTo(ErrorCode.PARAM_INVALID);
        assertThat(exception).hasMessage("图片内容无效");
    }

    @Test
    void rejectsJpegBytesWithPngExtension() {
        BusinessException exception = catchThrowableOfType(
                () -> service.upload("photo.png", JPEG), BusinessException.class);

        assertThat(exception).isNotNull();
        assertThat(exception.errorCode()).isEqualTo(ErrorCode.PARAM_INVALID);
        assertThat(exception).hasMessage("图片内容无效");
        verifyNoInteractions(storage);
    }

    @Test
    void acceptsImageOfExactly5Mb() {
        when(storage.store(any(), anyString(), anyString()))
                .thenReturn("https://cdn.example.com/blog/2026/12/max.png");
        byte[] exactlyMax = new byte[5 * 1024 * 1024];
        System.arraycopy(PNG, 0, exactlyMax, 0, PNG.length);

        assertThat(service.upload("max.png", exactlyMax))
                .isEqualTo("https://cdn.example.com/blog/2026/12/max.png");

        verify(storage).store(eq(exactlyMax), eq("png"), eq("image/png"));
    }

    @Test
    void storageExceptionPropagates() {
        RuntimeException failure = new IllegalStateException("oss-secret-bucket");
        when(storage.store(any(), anyString(), anyString())).thenThrow(failure);

        assertThatThrownBy(() -> service.upload("photo.png", PNG)).isSameAs(failure);
        verify(storage).store(eq(PNG), eq("png"), eq("image/png"));
    }

    @Test
    void rejectsImageLargerThan5Mb() {
        byte[] tooLarge = new byte[5 * 1024 * 1024 + 1];
        System.arraycopy(PNG, 0, tooLarge, 0, PNG.length);

        BusinessException exception = catchThrowableOfType(
                () -> service.upload("photo.png", tooLarge), BusinessException.class);

        assertThat(exception).isNotNull();
        assertThat(exception.errorCode()).isEqualTo(ErrorCode.PARAM_INVALID);
        assertThat(exception).hasMessage("图片不能超过 5 MB");
    }

    @Test
    void doesNotCallStorageWhenValidationFails() {
        catchThrowableOfType(() -> service.upload("a.txt", PNG), BusinessException.class);
        catchThrowableOfType(() -> service.upload("photo.png", new byte[0]), BusinessException.class);
        catchThrowableOfType(() -> service.upload("photo.png",
                "text".getBytes(StandardCharsets.UTF_8)), BusinessException.class);
        catchThrowableOfType(() -> service.upload("photo.png",
                new byte[5 * 1024 * 1024 + 1]), BusinessException.class);

        verifyNoInteractions(storage);
    }
}
