package com.blog.service;

import com.blog.data.entity.Category;
import com.blog.data.mapper.CategoryMapper;

import java.util.HashMap;
import java.util.Map;

/** 把文章的分类编号换成分类名称时使用。 */
final class CategoryNames {

    private CategoryNames() {
    }

    /** 全部分类的“编号 → 名称”。分类数量很少，每次整体读取。 */
    static Map<Long, String> byId(CategoryMapper categoryMapper) {
        Map<Long, String> names = new HashMap<>();
        for (Category category : categoryMapper.selectList(null)) {
            names.put(category.getId(), category.getName());
        }
        return names;
    }
}
