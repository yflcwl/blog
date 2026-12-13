package com.blog.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blog.data.entity.Category;
import com.blog.data.mapper.CategoryMapper;
import com.blog.data.mapper.TagMapper;
import com.blog.service.model.CategoryItem;
import com.blog.service.model.TagItem;
import org.springframework.stereotype.Service;

import java.util.List;

/** 分类列表与标签列表。 */
@Service
public class TaxonomyService {

    private final CategoryMapper categoryMapper;
    private final TagMapper tagMapper;

    public TaxonomyService(CategoryMapper categoryMapper, TagMapper tagMapper) {
        this.categoryMapper = categoryMapper;
        this.tagMapper = tagMapper;
    }

    public List<CategoryItem> listCategories() {
        return categoryMapper.selectList(new LambdaQueryWrapper<Category>()
                        .orderByAsc(Category::getSort)
                        .orderByAsc(Category::getName))
                .stream()
                .map(category -> new CategoryItem(String.valueOf(category.getId()), category.getName(),
                        category.getSlug(), category.getSort()))
                .toList();
    }

    public List<TagItem> listTags() {
        return tagMapper.selectTagCounts().stream()
                .map(tag -> new TagItem(String.valueOf(tag.getId()), tag.getName(), tag.getCount()))
                .toList();
    }
}
