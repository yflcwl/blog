package com.blog.service.support;

import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 登录失败次数的限制，按用户名分别统计。
 * 同一个用户名在 15 分钟内失败 5 次后，从第一次失败起的 15 分钟内拒绝登录。
 * 记录只保存在内存中，应用重启后清空。
 */
@Component
public class LoginAttemptLimiter {

    static final int MAX_FAILURES = 5;
    static final Duration WINDOW = Duration.ofMinutes(15);

    private final Map<String, List<LocalDateTime>> failuresByUsername = new ConcurrentHashMap<>();

    public boolean isLocked(String username) {
        List<LocalDateTime> failures = failuresWithinWindow(username);
        return failures.size() >= MAX_FAILURES;
    }

    public void recordFailure(String username) {
        failuresWithinWindow(username).add(LocalDateTime.now());
    }

    public void reset(String username) {
        failuresByUsername.remove(username);
    }

    /** 取出该用户名在时间窗口内的失败记录，并丢掉窗口之外的旧记录。 */
    private List<LocalDateTime> failuresWithinWindow(String username) {
        List<LocalDateTime> failures = failuresByUsername.computeIfAbsent(username, key -> new ArrayList<>());
        LocalDateTime windowStart = LocalDateTime.now().minus(WINDOW);
        Iterator<LocalDateTime> iterator = failures.iterator();
        while (iterator.hasNext() && iterator.next().isBefore(windowStart)) {
            iterator.remove();
        }
        return failures;
    }
}
