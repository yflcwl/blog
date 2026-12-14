package com.blog.service.storage;

/**
 * 图片存储接口。对象 key 与最终访问 URL 均由实现生成。
 */
public interface ImageStorage {

    /**
     * 保存图片并返回可公开访问的 URL。
     *
     * @param content     图片内容
     * @param extension   文件扩展名（不含点）
     * @param contentType MIME 类型
     * @return 图片的公网访问地址
     */
    String store(byte[] content, String extension, String contentType);
}
