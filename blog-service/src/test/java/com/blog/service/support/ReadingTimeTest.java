package com.blog.service.support;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ReadingTimeTest {

    @Test
    void shortTextTakesAtLeastOneMinute() {
        assertThat(ReadingTime.minutes("")).isEqualTo(1);
        assertThat(ReadingTime.minutes("# 标题")).isEqualTo(1);
    }

    @Test
    void roundsUpToWholeMinutes() {
        assertThat(ReadingTime.minutes("字".repeat(300))).isEqualTo(1);
        assertThat(ReadingTime.minutes("字".repeat(301))).isEqualTo(2);
        assertThat(ReadingTime.minutes("字".repeat(900))).isEqualTo(3);
    }

    @Test
    void ignoresWhitespace() {
        assertThat(ReadingTime.minutes("字".repeat(300) + "\n\n\t   ".repeat(50))).isEqualTo(1);
    }
}
