package com.blog.service.post;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.Post;
import com.blog.data.entity.PostDraft;
import com.blog.data.entity.PostTag;
import com.blog.data.entity.Tag;
import com.blog.data.mapper.PostDraftMapper;
import com.blog.data.mapper.PostMapper;
import com.blog.data.mapper.PostTagMapper;
import com.blog.data.mapper.TagMapper;
import com.blog.service.model.DraftRequest;
import com.blog.service.model.PostState;
import com.blog.service.support.Ids;
import com.blog.service.support.MarkdownService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** 发布文章：把工作副本复制成读者看到的内容。 */
@Service
public class PublishService {

    private final PostMapper postMapper;
    private final PostDraftMapper postDraftMapper;
    private final PostTagMapper postTagMapper;
    private final TagMapper tagMapper;
    private final MarkdownService markdownService;

    public PublishService(PostMapper postMapper, PostDraftMapper postDraftMapper, PostTagMapper postTagMapper,
                          TagMapper tagMapper, MarkdownService markdownService) {
        this.postMapper = postMapper;
        this.postDraftMapper = postDraftMapper;
        this.postTagMapper = postTagMapper;
        this.tagMapper = tagMapper;
        this.markdownService = markdownService;
    }

    /**
     * 发布文章。首次发布时写入发布时间，之后重新发布保留原来的发布时间。
     * 地址名留空时使用文章编号；地址名已被其他文章使用时拒绝发布。
     */
    @Transactional
    public void publish(String postId) {
        Long id = Ids.parse(postId);
        Post post = postMapper.selectOne(new LambdaQueryWrapper<Post>()
                .select(Post::getId, Post::getSlug, Post::getPublishedAt)
                .eq(Post::getId, id).last("FOR UPDATE"));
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
        postMapper.update(new LambdaUpdateWrapper<Post>()
                .eq(Post::getId, id)
                .set(Post::getTitle, draft.getTitle())
                .set(Post::getSlug, slug)
                .set(Post::getExcerpt, draft.getExcerpt())
                .set(Post::getContentMd, draft.getContentMd())
                .set(Post::getContentHtml, markdownService.toHtml(draft.getContentMd()))
                .set(Post::getFeatured, Boolean.TRUE.equals(draft.getFeatured()))
                .set(post.getPublishedAt() == null, Post::getPublishedAt, LocalDateTime.now()));
        List<String> tags = DraftRequest.splitTagNames(draft.getTags());
        boolean sameNames = replaceTags(id, tags);
        PostState state = sameNames ? PostState.PUBLISHED : PostState.PUBLISHED_WITH_CHANGES;
        postMapper.updatePublicationState(List.of(id), state.name());
    }

    /** 替换文章的标签关联。先批量查已有标签，不存在的再按名称创建。 */
    private boolean replaceTags(Long postId, List<String> tagNames) {
        postTagMapper.delete(new QueryWrapper<PostTag>().eq("post_id", postId));
        if (tagNames.isEmpty()) {
            return true;
        }
        boolean sameNames = true;
        Map<String, Tag> existing = new HashMap<>();
        for (Tag tag : tagMapper.selectList(new LambdaQueryWrapper<Tag>().in(Tag::getName, tagNames))) {
            existing.put(tag.getName().toLowerCase(), tag);
        }
        for (String name : tagNames) {
            Tag tag = existing.get(name.toLowerCase());
            if (tag == null) {
                tag = new Tag();
                tag.setName(name);
                tagMapper.insert(tag);
                existing.put(name.toLowerCase(), tag);
            }
            sameNames &= name.equals(tag.getName());
            PostTag link = new PostTag();
            link.setPostId(postId);
            link.setTagId(tag.getId());
            postTagMapper.insert(link);
        }
        return sameNames;
    }
}
