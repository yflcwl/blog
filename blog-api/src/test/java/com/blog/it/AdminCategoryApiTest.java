package com.blog.it;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 后台的分类管理接口。 */
class AdminCategoryApiTest extends IntegrationTestBase {

    @Test
    void crudFlow() throws Exception {
        String id = data(adminRequest(HttpMethod.POST, "/api/admin/categories", Map.of("name", "Java", "slug", "java", "sort", 1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").exists()), "id");

        adminRequest(HttpMethod.PUT, "/api/admin/categories/" + id, Map.of("name", "Java 开发", "slug", "java", "sort", 0))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/categories"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].name").value("Java 开发"))
                .andExpect(jsonPath("$.data[0].sort").value(0));

        adminRequest(HttpMethod.DELETE, "/api/admin/categories/" + id, null).andExpect(status().isOk());
        mockMvc.perform(get("/api/categories"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());
    }

    @Test
    void duplicateNameOrSlugReturns409() throws Exception {
        adminRequest(HttpMethod.POST, "/api/admin/categories", Map.of("name", "Java", "slug", "java"))
                .andExpect(status().isOk());

        adminRequest(HttpMethod.POST, "/api/admin/categories", Map.of("name", "Java", "slug", "other"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4000));
        adminRequest(HttpMethod.POST, "/api/admin/categories", Map.of("name", "另一个", "slug", "java"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4000));
    }

    @Test
    void invalidSlugOrNameReturns400() throws Exception {
        adminRequest(HttpMethod.POST, "/api/admin/categories", Map.of("name", "Java", "slug", "Bad Slug"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
        adminRequest(HttpMethod.POST, "/api/admin/categories", Map.of("name", "", "slug", "java"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
    }

    @Test
    void categoryWithPostsCannotBeDeleted() throws Exception {
        String categoryId = data(adminRequest(HttpMethod.POST, "/api/admin/categories",
                Map.of("name", "Java", "slug", "java")), "id");
        String postId = data(adminRequest(HttpMethod.POST, "/api/admin/posts", null), "id");
        adminRequest(HttpMethod.PUT, "/api/admin/posts/" + postId + "/draft",
                Map.of("title", "文章", "slug", "post", "contentMd", "正文", "categoryId", categoryId)).andExpect(status().isOk());
        adminRequest(HttpMethod.POST, "/api/admin/posts/" + postId + "/publish", null).andExpect(status().isOk());

        adminRequest(HttpMethod.DELETE, "/api/admin/categories/" + categoryId, null)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4000));
    }

    @Test
    void unknownCategoryReturns404() throws Exception {
        adminRequest(HttpMethod.PUT, "/api/admin/categories/123456", Map.of("name", "Java", "slug", "java"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000));
        adminRequest(HttpMethod.DELETE, "/api/admin/categories/123456", null)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000));
    }
}
