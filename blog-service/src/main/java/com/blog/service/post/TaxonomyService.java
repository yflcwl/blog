package com.blog.service.post;

import com.blog.data.mapper.TagMapper;
import com.blog.service.model.TagItem;
import org.springframework.stereotype.Service;

import java.util.List;

/** 标签列表。 */
@Service
public class TaxonomyService {

    private final TagMapper tagMapper;

    public TaxonomyService(TagMapper tagMapper) {
        this.tagMapper = tagMapper;
    }

    public List<TagItem> listTags() {
        return tagMapper.selectTagCounts().stream()
                .map(tag -> new TagItem(String.valueOf(tag.getId()), tag.getName(), tag.getCount()))
                .toList();
    }
}
