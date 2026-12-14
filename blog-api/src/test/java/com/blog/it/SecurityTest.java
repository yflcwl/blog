package com.blog.it;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 访问规则：公开接口不需要登录，后台接口需要登录。 */
class SecurityTest extends IntegrationTestBase {

    @Autowired MockMvc mockMvc;

    @Test
    void anonymousCanReadPublicEndpoints() throws Exception {
        mockMvc.perform(get("/api/posts")).andExpect(status().isOk());
        mockMvc.perform(get("/actuator/health")).andExpect(status().isOk());
    }

    @Test
    void anonymousCannotAccessAdminEndpoints() throws Exception {
        mockMvc.perform(get("/api/admin/posts"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));
    }

    @Test
    void tokenWithoutLoginIsRejected() throws Exception {
        mockMvc.perform(get("/api/admin/posts").header("Authorization", "Bearer not-a-token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(2000));
    }

    @Test
    void readerTokenCannotAccessAdminEndpoints() throws Exception {
        long userId = insertReader();

        mockMvc.perform(get("/api/admin/posts")
                        .header("Authorization", "Bearer " + readerToken(userId)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(2003));
    }

    @Test
    void unknownApiPathReturns404() throws Exception {
        mockMvc.perform(get("/api/no-such-endpoint"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(3000));
    }
}
