package com.blog.api.upload;

import com.blog.common.ApiResponse;
import com.blog.service.storage.UploadService;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

/** 后台的图片上传接口。需要后台管理员权限。 */
@RestController
@RequestMapping("/api/admin/uploads")
public class AdminUploadController {

    private final UploadService uploadService;

    public AdminUploadController(UploadService uploadService) {
        this.uploadService = uploadService;
    }

    @PostMapping
    public ApiResponse<UploadResponse> upload(@RequestParam("file") MultipartFile file) throws IOException {
        String url = uploadService.upload(file.getOriginalFilename(), file.getBytes());
        return ApiResponse.ok(new UploadResponse(url));
    }

    public record UploadResponse(String url) {
    }
}
