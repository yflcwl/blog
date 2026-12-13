package com.blog.api.controller;

import com.blog.common.ApiResponse;
import com.blog.service.ArchiveService;
import com.blog.service.model.ArchiveYear;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** 公开的归档接口。 */
@RestController
@RequestMapping("/api/archive")
public class ArchiveController {

    private final ArchiveService archiveService;

    public ArchiveController(ArchiveService archiveService) {
        this.archiveService = archiveService;
    }

    @GetMapping
    public ApiResponse<List<ArchiveYear>> archive() {
        return ApiResponse.ok(archiveService.archive());
    }
}
