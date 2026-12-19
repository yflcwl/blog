package com.blog.service.post;

import com.blog.data.entity.Post;
import com.blog.data.mapper.PostMapper;
import com.blog.service.model.PostSummary;
import org.springframework.stereotype.Service;

import java.util.List;

/** 搜索：匹配已发布文章的标题、摘要、正文和标签名。 */
@Service
public class SearchService {

    /** 关键词超过这个长度时不搜索，直接返回空结果。 */
    static final int MAX_KEYWORD_LENGTH = 50;
    static final int MAX_RESULTS = 20;

    private final PostMapper postMapper;
    private final PostQueryService postQueryService;

    public SearchService(PostMapper postMapper, PostQueryService postQueryService) {
        this.postMapper = postMapper;
        this.postQueryService = postQueryService;
    }

    public List<PostSummary> search(String rawKeyword) {
        String keyword = rawKeyword == null ? "" : rawKeyword.strip();
        if (keyword.isEmpty() || keyword.length() > MAX_KEYWORD_LENGTH) {
            return List.of();
        }
        List<Post> posts = postMapper.searchPublished(keyword, MAX_RESULTS);
        return postQueryService.toSummaries(posts);
    }
}
