package com.blog.service.storage;

import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import org.springframework.stereotype.Service;

import java.util.Locale;

@Service
public class UploadService {

    private static final int MAX_SIZE = 5 * 1024 * 1024;
    private static final byte[] PNG_MAGIC = {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
    private static final byte[] JPEG_MAGIC = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};
    private static final byte[] GIF87A = {'G', 'I', 'F', '8', '7', 'a'};
    private static final byte[] GIF89A = {'G', 'I', 'F', '8', '9', 'a'};
    private static final byte[] RIFF_MAGIC = {'R', 'I', 'F', 'F'};
    private static final byte[] WEBP_MAGIC = {'W', 'E', 'B', 'P'};

    private final ImageStorage imageStorage;

    public UploadService(ImageStorage imageStorage) {
        this.imageStorage = imageStorage;
    }

    public String upload(String originalFilename, byte[] content) {
        if (content == null || content.length == 0) {
            throw invalid("请选择图片");
        }
        if (content.length > MAX_SIZE) {
            throw invalid("图片不能超过 5 MB");
        }
        ImageFormat format = ImageFormat.fromFilename(originalFilename);
        if (format == null) {
            throw invalid("只支持 jpg、png、gif、webp 格式");
        }
        if (!format.matchesMagic(content)) {
            throw invalid("图片内容无效");
        }
        return imageStorage.store(content, format.extension, format.contentType);
    }

    private enum ImageFormat {
        JPG("jpg", "image/jpeg"),
        PNG("png", "image/png"),
        GIF("gif", "image/gif"),
        WEBP("webp", "image/webp");

        private final String extension;
        private final String contentType;

        ImageFormat(String extension, String contentType) {
            this.extension = extension;
            this.contentType = contentType;
        }

        static ImageFormat fromFilename(String filename) {
            if (filename == null) {
                return null;
            }
            int dot = filename.lastIndexOf('.');
            if (dot < 0 || dot == filename.length() - 1) {
                return null;
            }
            String extension = filename.substring(dot + 1).toLowerCase(Locale.ROOT);
            if ("jpeg".equals(extension)) {
                extension = "jpg";
            }
            for (ImageFormat format : values()) {
                if (format.extension.equals(extension)) {
                    return format;
                }
            }
            return null;
        }

        boolean matchesMagic(byte[] content) {
            return switch (this) {
                case JPG -> matchesAt(content, 0, JPEG_MAGIC);
                case PNG -> matchesAt(content, 0, PNG_MAGIC);
                case GIF -> matchesAt(content, 0, GIF87A) || matchesAt(content, 0, GIF89A);
                case WEBP -> matchesAt(content, 0, RIFF_MAGIC) && matchesAt(content, 8, WEBP_MAGIC);
            };
        }
    }

    private static boolean matchesAt(byte[] content, int offset, byte[] expected) {
        if (content.length < offset + expected.length) {
            return false;
        }
        for (int i = 0; i < expected.length; i++) {
            if (content[offset + i] != expected[i]) {
                return false;
            }
        }
        return true;
    }

    private BusinessException invalid(String message) {
        return new BusinessException(ErrorCode.PARAM_INVALID, message);
    }
}
