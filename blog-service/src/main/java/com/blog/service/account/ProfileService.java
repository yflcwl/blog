package com.blog.service.account;

import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;
import com.blog.data.entity.User;
import com.blog.data.mapper.UserMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 读者资料修改。 */
@Service
public class ProfileService {

    private final UserMapper userMapper;

    public ProfileService(UserMapper userMapper) {
        this.userMapper = userMapper;
    }

    @Transactional
    public String updateNickname(Long userId, String nickname) {
        User user = userMapper.selectById(userId);
        if (user == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "用户不存在");
        }
        String normalized = Nicknames.normalize(nickname);
        user.setNickname(normalized);
        userMapper.updateById(user);
        return normalized;
    }
}
