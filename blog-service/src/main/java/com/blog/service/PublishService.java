package com.blog.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.Post;
import com.blog.data.entity.PostDraft;
import com.blog.data.entity.PostTag;
import com.blog.data.entity.Tag;
import com.blog.data.mapper.CategoryMapper;
import com.blog.data.mapper.PostDraftMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import com.blog.data.mapper.TagMapper;
import com.blog.service.model.DraftRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

/** 发布文章：把工作副本复制成读者看到的内容。 */
@Service
public class PublishService {

    private final PostMapper postMapper;
    private final PostDraftMapper postDraftMapper;
    private final PostTagMapper postTagMapper;
    private final TagMapper tagMapper;
    private final CategoryMapper categoryMapper;
    private final MarkdownService markdownService;

    public PublishService(PostMapper postMapper, PostDraftMapper postDraftMapper, PostTagMapper postTagMapper,
                          TagMapper tagMapper, CategoryMapper categoryMapper, MarkdownService markdownService) {
        this.postMapper = postMapper;
        this.postDraftMapper = postDraftMapper;
        this.postTagMapper = postTagMapper;
        this.tagMapper = tagMapper;
        this.categoryMapper = categoryMapper;
        this.markdownService = markdownService;
    }

    /**
     * 发布文章。首次发布时写入发布时间，之后重新发布保留原来的发布时间。
     * 地址名留空时使用文章编号；地址名已被其他文章使用时拒绝发布。
     */
    @Transactional
    public void publish(String postId) {
        Long id = Ids.parse(postId);
        Post post = postMapper.selectById(id);
        PostDraft draft = postDraftMapper.selectById(id);
        if (post == null || draft == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文章不存在");
        }
        String slug = PostAdminService.effectiveSlug(post, draft);
        if (!slug.equals(post.getSlug())) {
            boolean taken = postMapper.selectCount(new LambdaQueryWrapper<Post>()
                    .eq(Post::getSlug, slug).ne(Post::getId, id)) > 0;
            if (taken) {
                throw new BusinessException(ErrorCode.CONFLICT, "地址名 " + slug + " 已被其他文章使用");
            }
        }
        Long categoryId = draft.getCategoryId() == null ? null
                : requireCategory(draft.getCategoryId());

        // 用更新语句逐项赋值，这样分类被清空时也能写回空值
        postMapper.update(new LambdaUpdateWrapper<Post>()
                .eq(Post::getId, id)
                .set(Post::getTitle, draft.getTitle())
                .set(Post::getSlug, slug)
                .set(Post::getExcerpt, draft.getExcerpt())
                .set(Post::getContentMd, draft.getContentMd())
                .set(Post::getContentHtml, markdownService.toHtml(draft.getContentMd()))
                .set(Post::getCategoryId, categoryId)
                .set(Post::getFeatured, Boolean.TRUE.equals(draft.getFeatured())));
        if (post.getPublishedAt() == null) {
            postMapper.update(new LambdaUpdateWrapper<Post>()
                    .eq(Post::getId, id)
                    .set(Post::getPublishedAt, LocalDateTime.now()));
        }
        replaceTags(id, DraftRequest.splitTagNames(draft.getTags()));
    }

    private Long requireCategory(Long categoryId) {
        // 分类在保存工作副本之后被删除的情况下，发布时报参数错误
        if (categoryMapper.selectById(categoryId) == null) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "文章所属的分类已不存在");
        }
        return categoryId;
    }

    /** 替换文章的标签关联。不存在的标签按名称创建。 */
    private void replaceTags(Long postId, List<String> tagNames) {
        postTagMapper.delete(new QueryWrapper<PostTag>().eq("post_id", postId));
        for (String name : tagNames) {
            Tag tag = tagMapper.selectOne(new LambdaQueryWrapper<Tag>().eq(Tag::getName, name));
            if (tag == null) {
                tag = new Tag();
                tag.setName(name);
                tagMapper.insert(tag);
            }
            PostTag link = new PostTag();
            link.setPostId(postId);
            link.setTagId(tag.getId());
            postTagMapper.insert(link);
        }
    }
}
