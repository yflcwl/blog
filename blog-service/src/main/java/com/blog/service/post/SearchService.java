package com.blog.service.post;

import com.blog.data.entity.Post;
import com.blog.data.mapper.PostMapper;
import com.blog.service.model.PostSummary;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.regex.Pattern;

/** 搜索：匹配已发布文章的标题、摘要、正文和标签名。 */
@Service
public class SearchService {

    /** 关键词超过这个长度时不搜索，直接返回空结果。 */
    static final int MAX_KEYWORD_LENGTH = 50;
    static final int MAX_RESULTS = 20;

    private static final Pattern HAN = Pattern.compile("\\p{IsHan}{2,}");

    private final PostMapper postMapper;
    private final PostQueryService postQueryService;

    public SearchService(PostMapper postMapper, PostQueryService postQueryService) {
        this.postMapper = postMapper;
        this.postQueryService = postQueryService;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public List<PostSummary> search(String rawKeyword) {
        String keyword = rawKeyword == null ? "" : rawKeyword.strip();
        if (keyword.isEmpty() || keyword.length() > MAX_KEYWORD_LENGTH) {
            return List.of();
        }
        // 仅用连续汉字生成全文查询，避免布尔运算符、停用词或过短分词漏掉原有结果。
        var match = HAN.matcher(keyword);
        String term = null;
        if (match.find() && match.group().codePointCount(0, match.group().length()) >= postMapper.ngramTokenSize()) {
            term = match.group();
        }
        List<Post> posts = postMapper.searchPublished(keyword, term, MAX_RESULTS);
        return postQueryService.toSummaries(posts);
    }
}
