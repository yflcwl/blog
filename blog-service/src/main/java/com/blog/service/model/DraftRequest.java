package com.blog.service.model;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;

/**
 * 保存工作副本时的请求内容。
 * 地址名只允许小写字母、数字和连字符，可以留空；留空时发布后用文章编号作为地址名。
 * featured 表示发布后是否置顶。
 */
public record DraftRequest(
        @Size(max = 200, message = "标题不能超过 200 字") String title,
        @Size(max = 120, message = "地址名不能超过 120 个字符")
        @Pattern(regexp = "[a-z0-9-]*", message = "地址名只能使用小写字母、数字和连字符") String slug,
        @Size(max = 500, message = "摘要不能超过 500 字") String excerpt,
        String contentMd,
        String categoryId,
        @Size(max = 500, message = "标签过长") String tags,
        Boolean featured) {

    // 请求中省略的字段按空字符串处理，省略的置顶标记按不置顶处理
    public DraftRequest {
        title = text(title);
        slug = text(slug);
        excerpt = text(excerpt);
        contentMd = text(contentMd);
        tags = text(tags);
        featured = Boolean.TRUE.equals(featured);
    }

    /** 把标签字符串拆成去重后的名称列表，分隔符是英文逗号或中文逗号。 */
    public List<String> tagNames() {
        return splitTagNames(tags);
    }

    /** 与 tagNames 相同，用于处理已保存在工作副本中的标签字符串。 */
    public static List<String> splitTagNames(String tags) {
        return Arrays.stream(tags.split("[,，]"))
                .map(String::strip)
                .filter(name -> !name.isEmpty())
                .distinct()
                .toList();
    }

    private static String text(String value) {
        return value == null ? "" : value;
    }
}
