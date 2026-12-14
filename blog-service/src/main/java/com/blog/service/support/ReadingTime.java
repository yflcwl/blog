package com.blog.service.support;

/** 阅读时长的计算：按每分钟 300 字，不足一分钟按一分钟计。 */
public final class ReadingTime {

    /** 每分钟的阅读字数，见设计文档第 5 节。 */
    static final int WORDS_PER_MINUTE = 300;

    private ReadingTime() {
    }

    /** 字数按去掉空白字符后的字符数计算，所以表格、代码块和空行不会虚增时长。 */
    public static int minutes(String markdown) {
        long words = markdown.chars().filter(ch -> !Character.isWhitespace(ch)).count();
        return (int) Math.max(1, (words + WORDS_PER_MINUTE - 1) / WORDS_PER_MINUTE);
    }
}
