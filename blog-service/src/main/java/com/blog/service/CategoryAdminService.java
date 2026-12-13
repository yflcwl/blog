package com.blog.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.Category;
import com.blog.data.entity.Post;
import com.blog.data.entity.PostDraft;
import com.blog.data.mapper.CategoryMapper;
import com.blog.data.mapper.PostDraftMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.service.model.CategoryItem;
import com.blog.service.model.CategoryRequest;
import org.springframework.stereotype.Service;

import java.util.List;

/** 后台的分类管理。 */
@Service
public class CategoryAdminService {

    private final CategoryMapper categoryMapper;
    private final PostMapper postMapper;
    private final PostDraftMapper postDraftMapper;
    private final TaxonomyService taxonomyService;

    public CategoryAdminService(CategoryMapper categoryMapper, PostMapper postMapper,
                                PostDraftMapper postDraftMapper, TaxonomyService taxonomyService) {
        this.categoryMapper = categoryMapper;
        this.postMapper = postMapper;
        this.postDraftMapper = postDraftMapper;
        this.taxonomyService = taxonomyService;
    }

    public String create(CategoryRequest request) {
        assertNameAndSlugUnused(request.name(), request.slug(), null);
        Category category = new Category();
        category.setName(request.name().strip());
        category.setSlug(request.slug());
        category.setSort(request.sort() == null ? 0 : request.sort());
        categoryMapper.insert(category);
        return String.valueOf(category.getId());
    }

    public void update(String id, CategoryRequest request) {
        Category category = categoryMapper.selectById(Ids.parse(id));
        if (category == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "分类不存在");
        }
        assertNameAndSlugUnused(request.name().strip(), request.slug(), category.getId());
        category.setName(request.name().strip());
        category.setSlug(request.slug());
        category.setSort(request.sort() == null ? 0 : request.sort());
        categoryMapper.updateById(category);
    }

    /** 删除分类。有文章（包括未发布的文章）使用这个分类时不能删除。 */
    public void delete(String id) {
        Long categoryId = Ids.parse(id);
        if (categoryMapper.selectById(categoryId) == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "分类不存在");
        }
        boolean usedByPublished = postMapper.selectCount(
                new LambdaQueryWrapper<Post>().eq(Post::getCategoryId, categoryId)) > 0;
        boolean usedByDraft = postDraftMapper.selectCount(
                new LambdaQueryWrapper<PostDraft>().eq(PostDraft::getCategoryId, categoryId)) > 0;
        if (usedByPublished || usedByDraft) {
            throw new BusinessException(ErrorCode.CONFLICT, "这个分类下还有文章，不能删除");
        }
        categoryMapper.deleteById(categoryId);
    }

    public List<CategoryItem> list() {
        return taxonomyService.listCategories();
    }

    private void assertNameAndSlugUnused(String name, String slug, Long ownId) {
        boolean nameTaken = categoryMapper.selectCount(new LambdaQueryWrapper<Category>()
                .eq(Category::getName, name).ne(ownId != null, Category::getId, ownId)) > 0;
        boolean slugTaken = categoryMapper.selectCount(new LambdaQueryWrapper<Category>()
                .eq(Category::getSlug, slug).ne(ownId != null, Category::getId, ownId)) > 0;
        if (nameTaken) {
            throw new BusinessException(ErrorCode.CONFLICT, "分类名称 " + name + " 已存在");
        }
        if (slugTaken) {
            throw new BusinessException(ErrorCode.CONFLICT, "分类地址名 " + slug + " 已被使用");
        }
    }
}
