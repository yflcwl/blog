package com.blog.it;

import com.blog.data.entity.Tag;
import com.blog.data.mapper.CategoryMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import com.blog.data.mapper.TagMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 公开的分类与标签接口。 */
class TaxonomyApiTest extends IntegrationTestBase {

    @Autowired MockMvc mockMvc;
    @Autowired CategoryMapper categoryMapper;
    @Autowired TagMapper tagMapper;
    @Autowired PostMapper postMapper;
    @Autowired PostTagMapper postTagMapper;

    @Test
    void listsCategoriesBySort() throws Exception {
        TestData.category(categoryMapper, "后写但靠前", "first", 0);
        TestData.category(categoryMapper, "先写但靠后", "last", 5);

        mockMvc.perform(get("/api/categories"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data[0].name").value("后写但靠前"))
                .andExpect(jsonPath("$.data[0].slug").value("first"))
                .andExpect(jsonPath("$.data[1].name").value("先写但靠后"));
    }

    @Test
    void listsTagsWithCountOfPublishedPostsOnly() throws Exception {
        Tag popular = TestData.tag(tagMapper, "popular");
        Tag rare = TestData.tag(tagMapper, "rare");
        TestData.post(postMapper, postTagMapper, "a", true, false, "# a", popular);
        TestData.post(postMapper, postTagMapper, "b", true, false, "# b", popular);
        TestData.post(postMapper, postTagMapper, "c", true, false, "# c", rare);
        TestData.post(postMapper, postTagMapper, "unpublished", false, false, "# u", popular, rare);

        mockMvc.perform(get("/api/tags"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].name").value("popular"))
                .andExpect(jsonPath("$.data[0].count").value(2))
                .andExpect(jsonPath("$.data[1].name").value("rare"))
                .andExpect(jsonPath("$.data[1].count").value(1));
    }
}
