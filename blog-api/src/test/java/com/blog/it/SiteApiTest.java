package com.blog.it;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 公开的站点信息接口。 */
@TestPropertySource(properties = {
        "blog.site.name=测试站名",
        "blog.site.author=测试作者",
        "blog.site.about=关于页内容",
        "blog.site.tagline=测试首屏标题",
        "blog.site.intro=测试首屏说明"
})
class SiteApiTest extends IntegrationTestBase {

    @Autowired MockMvc mockMvc;

    @Test
    void returnsSiteConfig() throws Exception {
        mockMvc.perform(get("/api/site"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.name").value("测试站名"))
                .andExpect(jsonPath("$.data.author").value("测试作者"))
                .andExpect(jsonPath("$.data.about").value("关于页内容"))
                .andExpect(jsonPath("$.data.tagline").value("测试首屏标题"))
                .andExpect(jsonPath("$.data.intro").value("测试首屏说明"));
    }
}
