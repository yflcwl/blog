package com.blog.service.account;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.RevokedToken;
import com.blog.data.entity.User;
import com.blog.data.enums.UserRole;
import com.blog.data.mapper.RevokedTokenMapper;
import com.blog.data.mapper.UserMapper;
import com.blog.service.support.LoginAttemptLimiter;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

/** 账号登录校验（管理员与读者统一走限流与密码校验）以及管理员退出撤销令牌。 */
@Service
public class AdminAuthService {

    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final LoginAttemptLimiter loginAttemptLimiter;
    private final RevokedTokenMapper revokedTokenMapper;

    public AdminAuthService(UserMapper userMapper, PasswordEncoder passwordEncoder,
                            LoginAttemptLimiter loginAttemptLimiter, RevokedTokenMapper revokedTokenMapper) {
        this.userMapper = userMapper;
        this.passwordEncoder = passwordEncoder;
        this.loginAttemptLimiter = loginAttemptLimiter;
        this.revokedTokenMapper = revokedTokenMapper;
    }

    /** 校验后台管理员账号密码，成功返回账号，失败抛未登录异常并记录一次失败。 */
    public User login(String username, String password) {
        User admin = findAndVerify("admin:" + username, password,
                userMapper.selectOne(new LambdaQueryWrapper<User>()
                        .eq(User::getUsername, username)
                        .eq(User::getRole, UserRole.ADMIN.name())));
        return admin;
    }

    /** 校验读者账号密码（支持用户名或邮箱），统一走失败次数限流与单索引精准查询。 */
    public User loginReader(String account, String password) {
        LambdaQueryWrapper<User> query = new LambdaQueryWrapper<User>()
                .eq(User::getRole, UserRole.READER.name());
        if (account.contains("@")) {
            query.eq(User::getEmail, account);
        } else {
            query.eq(User::getUsername, account);
        }
        return findAndVerify("reader:" + account, password, userMapper.selectOne(query));
    }

    private User findAndVerify(String limiterKey, String password, User user) {
        if (loginAttemptLimiter.isLocked(limiterKey)) {
            throw new BusinessException(ErrorCode.TOO_MANY_ATTEMPTS, "登录失败次数过多，请 15 分钟后再试");
        }
        if (user == null || !passwordEncoder.matches(password, user.getPasswordHash())) {
            loginAttemptLimiter.recordFailure(limiterKey);
            throw new BusinessException(ErrorCode.UNAUTHENTICATED, "用户名或密码错误");
        }
        loginAttemptLimiter.reset(limiterKey);
        return user;
    }

    /** 退出：把当前令牌的编号记入撤销表，之后这个令牌会被拒绝。顺带清理已经过期的记录。 */
    public void revoke(String jti, LocalDateTime expiresAt) {
        revokedTokenMapper.delete(new LambdaQueryWrapper<RevokedToken>().lt(RevokedToken::getExpiresAt, LocalDateTime.now()));
        RevokedToken revoked = new RevokedToken();
        revoked.setJti(jti);
        revoked.setExpiresAt(expiresAt);
        revokedTokenMapper.insert(revoked);
    }
}
