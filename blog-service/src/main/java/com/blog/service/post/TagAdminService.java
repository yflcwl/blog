package com.blog.service.post;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.PostDraft;
import com.blog.data.entity.PostTag;
import com.blog.data.entity.Tag;
import com.blog.data.mapper.PostDraftMapper;
import com.blog.data.mapper.PostTagMapper;
import com.blog.data.mapper.TagMapper;
import com.blog.service.model.DraftRequest;
import com.blog.service.model.TagItem;
import com.blog.service.support.Ids;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;

/** 后台标签管理：列表、新建、改名、删除，并同步草稿中的标签文本。 */
@Service
public class TagAdminService {

    private static final int MAX_NAME_LENGTH = 50;
    private static final String NAME_REQUIRED = "请输入标签名称";
    private static final String NAME_TOO_LONG = "标签名称不能超过 50 字";
    private static final String TAG_EXISTS = "标签已存在";
    private static final String TAG_NOT_FOUND = "标签不存在";

    private final PostAdminService postAdminService;
    private final TagMapper tagMapper;
    private final PostTagMapper postTagMapper;
    private final PostDraftMapper postDraftMapper;

    public TagAdminService(TagMapper tagMapper, PostTagMapper postTagMapper, PostDraftMapper postDraftMapper,
                           PostAdminService postAdminService) {
        this.postAdminService = postAdminService;
        this.tagMapper = tagMapper;
        this.postTagMapper = postTagMapper;
        this.postDraftMapper = postDraftMapper;
    }

    public List<TagItem> list() {
        return tagMapper.selectAdminTagCounts().stream()
                .map(tag -> new TagItem(String.valueOf(tag.getId()), tag.getName(), tag.getCount()))
                .toList();
    }

    @Transactional
    public String create(String rawName) {
        String name = normalizeName(rawName);
        Tag tag = new Tag();
        tag.setName(name);
        try {
            tagMapper.insert(tag);
        } catch (DuplicateKeyException e) {
            throw new BusinessException(ErrorCode.CONFLICT, TAG_EXISTS);
        }
        return String.valueOf(tag.getId());
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void rename(String id, String rawName) {
        Long tagId = parseId(id);
        Tag tag = tagMapper.selectOne(new LambdaQueryWrapper<Tag>()
                .eq(Tag::getId, tagId).last("FOR UPDATE"));
        if (tag == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, TAG_NOT_FOUND);
        }
        String name = normalizeName(rawName);
        String oldName = tag.getName();
        if (oldName.equals(name)) {
            return;
        }
        try {
            tagMapper.update(null, new LambdaUpdateWrapper<Tag>()
                    .eq(Tag::getId, tagId)
                    .set(Tag::getName, name));
        } catch (DuplicateKeyException e) {
            throw new BusinessException(ErrorCode.CONFLICT, TAG_EXISTS);
        }
        syncDraftTags(tagId, oldName, name);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void delete(String id) {
        Long tagId = parseId(id);
        Tag tag = tagMapper.selectOne(new LambdaQueryWrapper<Tag>()
                .eq(Tag::getId, tagId).last("FOR UPDATE"));
        if (tag == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, TAG_NOT_FOUND);
        }
        syncDraftTags(tagId, tag.getName(), null);
        tagMapper.deleteById(tagId);
    }

    private Long parseId(String id) {
        try {
            return Ids.parse(id);
        } catch (BusinessException e) {
            throw new BusinessException(ErrorCode.NOT_FOUND, TAG_NOT_FOUND);
        }
    }

    private static String normalizeName(String rawName) {
        String name = rawName == null ? "" : rawName.strip();
        if (name.isEmpty()) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, NAME_REQUIRED);
        }
        if (name.length() > MAX_NAME_LENGTH) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, NAME_TOO_LONG);
        }
        return name;
    }

    /**
     * 同步草稿的 tags 字段：把 oldName 忽略大小写地替换成 newName，newName 为 null 时移除。
     * 只拉取 post_id 与 tags 列（不拉取 content_md 大字段），仅更新 tags 有变化的记录。
     */
    private void syncDraftTags(Long tagId, String oldName, String newName) {
        var affected = new LinkedHashSet<Long>();
        for (PostTag link : postTagMapper.selectList(new QueryWrapper<PostTag>().eq("tag_id", tagId))) {
            affected.add(link.getPostId());
        }
        if (newName == null) {
            postTagMapper.delete(new QueryWrapper<PostTag>().eq("tag_id", tagId));
        }
        List<PostDraft> drafts = postDraftMapper.selectList(new LambdaQueryWrapper<PostDraft>()
                .select(PostDraft::getPostId, PostDraft::getTags)
                .apply("LOCATE(LOWER({0}), LOWER(tags)) > 0", oldName).last("FOR UPDATE"));
        for (PostDraft draft : drafts) {
            String tagsText = draft.getTags() == null ? "" : draft.getTags();
            List<String> tags = DraftRequest.splitTagNames(tagsText);
            boolean matched = tags.stream().anyMatch(tag -> tag.equalsIgnoreCase(oldName));
            if (!matched) {
                continue;
            }
            List<String> updated = new ArrayList<>();
            for (String tag : tags) {
                String replacement = tag.equalsIgnoreCase(oldName) ? newName : tag;
                if (replacement == null || containsIgnoreCase(updated, replacement)) {
                    continue;
                }
                updated.add(replacement);
            }
            String joined = String.join(", ", updated);
            if (!Objects.equals(joined, tagsText)) {
                affected.add(draft.getPostId());
                postDraftMapper.update(null, new LambdaUpdateWrapper<PostDraft>()
                        .eq(PostDraft::getPostId, draft.getPostId())
                        .set(PostDraft::getTags, joined));
            }
        }
        postAdminService.refreshStates(List.copyOf(affected));
    }

    private static boolean containsIgnoreCase(List<String> names, String candidate) {
        return names.stream().anyMatch(name -> name.equalsIgnoreCase(candidate));
    }
}
