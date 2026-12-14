package com.blog.service.support;

import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

/** 发送注册验证码邮件。SMTP 未配置时抛出业务异常，提示先配置邮件服务。 */
@Component
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;
    private final boolean configured;
    private final String from;

    public EmailService(JavaMailSender mailSender, @Value("${spring.mail.host:}") String host, @Value("${spring.mail.username:}") String username) {
        this.mailSender = mailSender;
        this.configured = host != null && !host.isBlank();
        this.from = username;
    }

    /** 发送一封包含验证码的邮件。 */
    public void sendVerificationCode(String to, String code) {
        if (!configured) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "邮件服务尚未配置，请联系站长");
        }
        SimpleMailMessage message = new SimpleMailMessage();
        // 显式设置发件人为 SMTP 登录账号，QQ 邮箱要求发件地址必须与授权账号一致
        message.setFrom(from);
        message.setTo(to);
        message.setSubject("注册验证码");
        message.setText("你的注册验证码是：" + code + "，5 分钟内有效。如非本人操作请忽略。");
        try {
            mailSender.send(message);
        } catch (Exception e) {
            log.error("发送验证码邮件失败：{}", to, e);
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "验证码发送失败，请稍后再试");
        }
    }
}
