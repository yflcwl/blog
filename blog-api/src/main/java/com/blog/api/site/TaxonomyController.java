package com.blog.api.site;

import com.blog.common.ApiResponse;
import com.blog.service.post.TaxonomyService;
import com.blog.service.model.TagItem;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** 公开的标签接口。 */
@RestController
public class TaxonomyController {

    private final TaxonomyService taxonomyService;

    public TaxonomyController(TaxonomyService taxonomyService) {
        this.taxonomyService = taxonomyService;
    }

    @GetMapping("/api/tags")
    public ApiResponse<List<TagItem>> tags() {
        return ApiResponse.ok(taxonomyService.listTags());
    }
}
