package com.blog.service.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** 新建或修改分类时的请求内容。 */
public record CategoryRequest(
        @NotBlank(message = "请输入分类名称") @Size(max = 50, message = "分类名称不能超过 50 字") String name,
        @NotBlank(message = "请输入分类地址名")
        @Size(max = 120, message = "地址名不能超过 120 个字符")
        @Pattern(regexp = "[a-z0-9-]+", message = "地址名只能使用小写字母、数字和连字符") String slug,
        Integer sort) {
}
