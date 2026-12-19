package com.blog.service.account;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.EmailCode;
import com.blog.data.entity.User;
import com.blog.data.enums.UserRole;
import com.blog.data.mapper.EmailCodeMapper;
import com.blog.data.mapper.UserMapper;
import com.blog.service.support.EmailService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;

/** 读者注册：发送邮箱验证码、校验验证码并创建账号。 */
@Service
public class RegisterService {

    /** 验证码有效期。 */
    static final Duration CODE_TTL = Duration.ofMinutes(5);
    /** 同一邮箱两次发送的最小间隔，防止刷邮件。 */
    static final Duration RESEND_INTERVAL = Duration.ofSeconds(60);
    /** 验证码用途，目前只有注册。 */
    static final String PURPOSE_REGISTER = "register";

    private final EmailCodeMapper emailCodeMapper;
    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;
    private final SecureRandom random = new SecureRandom();

    public RegisterService(EmailCodeMapper emailCodeMapper, UserMapper userMapper,
                           PasswordEncoder passwordEncoder, EmailService emailService) {
        this.emailCodeMapper = emailCodeMapper;
        this.userMapper = userMapper;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
    }

    /** 生成验证码、发送邮件，成功后才入库。 */
    public void sendCode(String email) {
        EmailCode existing = findCode(email);
        if (existing != null && existing.getCreatedAt().plus(RESEND_INTERVAL).isAfter(LocalDateTime.now())) {
            throw new BusinessException(ErrorCode.TOO_MANY_ATTEMPTS, "发送太频繁，请稍后再试");
        }
        String code = String.format("%06d", random.nextInt(1_000_000));
        // 先发送邮件，成功后才记录验证码，避免发送失败时留下一条无法使用的验证码
        emailService.sendVerificationCode(email, code);

        EmailCode record = new EmailCode();
        record.setEmail(email);
        record.setPurpose(PURPOSE_REGISTER);
        record.setCode(code);
        record.setExpiresAt(LocalDateTime.now().plus(CODE_TTL));
        record.setCreatedAt(LocalDateTime.now());
        // 同一邮箱同一用途只保留一条，用“先删后插”保证幂等
        emailCodeMapper.delete(new LambdaQueryWrapper<EmailCode>()
                .eq(EmailCode::getEmail, email)
                .eq(EmailCode::getPurpose, PURPOSE_REGISTER));
        emailCodeMapper.insert(record);
    }

    /** 校验验证码并创建账号。 */
    @Transactional
    public void register(String username, String nickname, String email, String code, String password) {
        String normalizedNickname = Nicknames.normalize(nickname);
        if (userMapper.selectCount(new LambdaQueryWrapper<User>().eq(User::getUsername, username)) > 0) {
            throw new BusinessException(ErrorCode.CONFLICT, "该用户名已被使用");
        }
        if (userMapper.selectCount(new LambdaQueryWrapper<User>().eq(User::getEmail, email)) > 0) {
            throw new BusinessException(ErrorCode.CONFLICT, "该邮箱已注册");
        }
        EmailCode record = findCode(email);
        if (record == null || record.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "验证码已过期，请重新获取");
        }
        if (!record.getCode().equals(code)) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "验证码不正确");
        }
        User user = new User();
        user.setUsername(username);
        user.setNickname(normalizedNickname);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setRole(UserRole.READER.name());
        user.setCreatedAt(LocalDateTime.now());
        userMapper.insert(user);
        // 验证码用完即删，防止同一个验证码被重复使用
        emailCodeMapper.delete(new LambdaQueryWrapper<EmailCode>()
                .eq(EmailCode::getEmail, email)
                .eq(EmailCode::getPurpose, PURPOSE_REGISTER));
    }

    private EmailCode findCode(String email) {
        return emailCodeMapper.selectOne(new LambdaQueryWrapper<EmailCode>()
                .eq(EmailCode::getEmail, email)
                .eq(EmailCode::getPurpose, PURPOSE_REGISTER));
    }
}
