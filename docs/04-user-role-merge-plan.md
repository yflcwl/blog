# 用户表合并修改计划

状态：已完成（2026-12-13）
最后更新：2026-12-13
关联文档：`docs/01-design.md`、`docs/02-plan.md`、`docs/03-api.md`

## 1. 目标

把 `admin_user` 和 `user` 两张登录身份表合并成一张 `user` 表，用 `role` 区分两种固定身份：

- `ADMIN`：后台管理员，只能通过后台登录接口登录，可以访问 `/api/admin/**`。
- `READER`：读者，通过读者登录接口登录，用于点赞、评论等读者接口。

合并后：

- 不再维护两套 `username + password_hash`。
- 不再维护两套登录查询和两套测试账号。
- 后台管理员仍然是独立权限，不会因为合并表而获得错误的读者/管理员身份。
- 角色只有两种，使用字符串枚举，不单独建 `role` 表。

## 2. 当前状态

### 2.1 数据库

`V1__init.sql` 创建了后台账号表：

```sql
CREATE TABLE admin_user (
    id            BIGINT       NOT NULL,
    username      VARCHAR(50)  NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_admin_user_username (username)
);
```

`V3__user_and_email_code.sql` 创建了读者表，`V5` 增加了 `username`，`V6` 删除了 `nickname`，`V7__drop_category.sql` 移除了分类表和文章上的 `category_id`。当前 `user` 表实际字段是：

```sql
id
username
email
password_hash
created_at
```

`V6__drop_user_nickname.sql` 已经应用，`V7__drop_category.sql` 也已经应用：

```sql
ALTER TABLE user DROP COLUMN nickname;
```

所以合并后的用户展示名统一使用 `username`，不再有 `nickname`。

### 2.2 代码

| 位置 | 当前行为 |
|---|---|
| `AuthController` | 查 `admin_user`，校验后台密码，签发 `type=admin` 令牌 |
| `RegistrationService` | 查 `user`，读者注册和登录，签发 `type=reader` 令牌 |
| `RegisterController` | 注册参数为 `username`、`email`、`code`、`password`；登录返回 `username` |
| `CommentService` | 通过 `user` 表显示评论者用户名 |
| `SecurityConfig` | `/api/admin/**` 要求 `TYPE_admin` 权限 |
| `IntegrationTestBase` | 分别插入 `admin_user` 和 `user` 测试账号 |
| `MapperTest` | 直接测试 `AdminUserMapper` |

### 2.3 已经确定的事实

- 后台初始账号初始化器已删除，账号由数据库迁移或手工创建。
- 角色只需要 `ADMIN`、`READER` 两种，不需要动态角色和权限表。
- 后端令牌已经用 `type` 区分后台和读者，合并表后继续保留。
- 用户展示统一使用 `username`；`nickname` 已从表、实体、注册接口和前端移除。
- SMTP 配置保持现状，不在本次修改范围内。

## 3. 目标模型

### 3.1 user 表

```sql
CREATE TABLE user (
    id            BIGINT       NOT NULL,
    username      VARCHAR(50)  NOT NULL,
    email         VARCHAR(255) NULL,
    password_hash VARCHAR(100) NOT NULL,
    role          VARCHAR(20)  NOT NULL DEFAULT 'READER',
    created_at    DATETIME     NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_user_username (username),
    UNIQUE KEY uk_user_email (email),
    CONSTRAINT chk_user_role CHECK (role IN ('ADMIN', 'READER'))
);
```

说明：

- `email` 允许为空，因为后台管理员不一定需要邮箱。
- 不再有 `nickname` 字段。
- `role` 使用字符串，不使用数字 ID，也不建角色表。
- `email` 的唯一索引保留；MySQL 允许多个 `NULL`。

### 3.2 Java 角色枚举

新增：

```text
blog-data/src/main/java/com/blog/data/enums/UserRole.java
```

```java
package com.blog.data.enums;

public enum UserRole {
    ADMIN,
    READER
}
```

`User` 实体中先用 `String role` 存储，读写时统一使用 `UserRole.ADMIN.name()` / `UserRole.READER.name()`，避免依赖 MyBatis 枚举映射的默认行为。

`User` 实体最终字段为：

```text
id、username、email、passwordHash、role、createdAt
```

## 4. 数据库迁移

因为 `V6__drop_user_nickname.sql` 和 `V7__drop_category.sql` 已被占用，合并脚本从 `V8` 开始：

```text
blog-data/src/main/resources/db/migration/V8__merge_admin_user_into_user.sql
```

推荐脚本：

```sql
-- 后台账号不需要邮箱；唯一索引允许多个 NULL
ALTER TABLE user MODIFY COLUMN email VARCHAR(255) NULL;

-- 存量读者全部是 READER
ALTER TABLE user ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'READER' AFTER username;

ALTER TABLE user ADD CONSTRAINT chk_user_role
    CHECK (role IN ('ADMIN', 'READER'));

-- 保留原后台账号的 id、用户名和密码哈希；不再写 nickname
INSERT INTO user (id, username, email, password_hash, role, created_at)
SELECT id, username, NULL, password_hash, 'ADMIN', NOW()
FROM admin_user;

DROP TABLE admin_user;
```

### 4.1 迁移前必须检查

在正式库执行前先跑：

```sql
-- 后台账号和读者账号的 id 或用户名是否冲突
SELECT a.id AS admin_id, a.username AS admin_username,
       u.id AS user_id, u.username AS user_username
FROM admin_user a
JOIN user u ON u.id = a.id OR u.username = a.username;
```

如果有结果，先人工处理冲突，否则 `INSERT` 会因主键或唯一键失败。

再确认后台账号数量：

```sql
SELECT COUNT(*) FROM admin_user;
```

迁移后应该满足：

```sql
SELECT COUNT(*) FROM user WHERE role = 'ADMIN';
-- 等于迁移前的 admin_user 数量

SELECT COUNT(*) FROM information_schema.tables
WHERE table_schema = DATABASE() AND table_name = 'admin_user';
-- 0
```

### 4.2 两种执行方式

**方式 A：一次完成（推荐用于个人项目）**

`V8` 同时复制并删除 `admin_user`。应用启动时 Flyway 自动执行，代码和表结构一起生效。执行前备份数据库。

**方式 B：分两次发布（更稳妥）**

1. `V8` 只增加 `role`、允许 `email` 为空、复制后台账号，保留 `admin_user`。
2. 部署新代码，确认后台登录、读者登录都正常。
3. 下一个版本再加 `V9__drop_admin_user.sql` 删除旧表。

如果不确定迁移脚本在现有数据上的表现，选方式 B。

### 4.3 回滚

Flyway 不自动回滚。迁移前备份是主要回滚手段。

如需手工恢复：

```sql
CREATE TABLE admin_user (
    id            BIGINT       NOT NULL,
    username      VARCHAR(50)  NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_admin_user_username (username)
);

INSERT INTO admin_user (id, username, password_hash)
SELECT id, username, password_hash FROM user WHERE role = 'ADMIN';

ALTER TABLE user DROP CHECK chk_user_role;
ALTER TABLE user DROP COLUMN role;
```

`email` 是否恢复为 `NOT NULL` 取决于是否已经给后台账号补了邮箱；不要在有 `NULL` 邮箱时直接改回非空。

## 5. 后端代码修改

### 5.1 实体和枚举

- [ ] 新增 `blog-data/src/main/java/com/blog/data/enums/UserRole.java`。
- [ ] `User.java` 增加 `role` 字段，默认 `UserRole.READER.name()`，并补充 getter/setter。
- [ ] `User.java` 当前已经没有 `nickname`，不要重新加回来。
- [ ] 删除 `blog-data/src/main/java/com/blog/data/entity/AdminUser.java`。
- [ ] 删除 `blog-data/src/main/java/com/blog/data/mapper/AdminUserMapper.java`。

### 5.2 后台登录

文件：`blog-api/src/main/java/com/blog/api/security/AuthController.java`

- [ ] 依赖从 `AdminUserMapper` 改为 `UserMapper`。
- [ ] 查询条件改为：

```java
User admin = userMapper.selectOne(new LambdaQueryWrapper<User>()
        .eq(User::getUsername, username)
        .eq(User::getRole, UserRole.ADMIN.name()));
```

- [ ] 密码校验和令牌签发保持不变；`TokenService.issue(username)` 仍然签发 `type=admin` 令牌。
- [ ] 不允许读者账号通过后台登录接口登录。

### 5.3 读者注册与登录

文件：`blog-api/src/main/java/com/blog/api/registration/RegistrationService.java`

- [ ] `register` 创建用户时设置：

```java
user.setRole(UserRole.READER.name());
```

- [ ] `login` 的查询加上 `role = READER`，并注意 OR 条件要分组：

```java
User user = userMapper.selectOne(new LambdaQueryWrapper<User>()
        .eq(User::getRole, UserRole.READER.name())
        .and(w -> w.eq(User::getUsername, account)
                .or()
                .eq(User::getEmail, account))
        .last("LIMIT 1"));
```

- [ ] 管理员账号不能通过读者登录接口登录；管理员仍使用 `/api/admin/auth/login`。
- [ ] 注册和登录都只使用 `username`，不要引用 `nickname`。

文件：`blog-api/src/main/java/com/blog/api/registration/RegisterController.java`

- [ ] 当前 `RegisterRequest` 已经是 `username`、`email`、`code`、`password`，不需要加昵称。
- [ ] `LoginResponse` 继续返回 `token`、`username`、`email`。

### 5.4 其他读取 user 的地方

- [ ] `CommentService` 已经使用 `username` 显示评论者，不需要改回 `nickname`。
- [ ] `LikeService` 只使用 `user.id`，不涉及 role，不需要修改。
- [ ] `UserMapper` 保留。

### 5.5 安全配置

- [ ] `SecurityConfig` 不变，继续要求 `/api/admin/**` 具备 `TYPE_admin` 权限。
- [ ] `TokenService` 不变，继续用 `type` 区分令牌。
- [ ] `ReaderTokenService` 不变，继续只接受 `type=reader`。

## 6. 测试修改

### 6.1 测试基类和测试数据

文件：`blog-api/src/test/java/com/blog/it/IntegrationTestBase.java`

- [ ] `clearTables` 的表列表删除 `admin_user`。
- [ ] 后台账号插入改为 `user`，不写 `nickname`：

```sql
DELETE FROM user WHERE username = 'test-admin';
INSERT INTO user
    (id, username, email, password_hash, role, created_at)
VALUES
    (9001, 'test-admin', NULL, ?, 'ADMIN', ?);
```

- [ ] 读者账号插入显式带上 `role = 'READER'`，不写 `nickname`。

文件：`blog-api/src/test/java/com/blog/it/AuthApiTest.java`

- [ ] 限流测试中的 `lock-admin` 改为插入 `user`，`role = 'ADMIN'`，不写 `nickname`。
- [ ] 新增用例：读者账号调用后台登录接口返回 401。
- [ ] 新增用例：管理员账号调用读者登录接口返回 401。
- [ ] 原有后台登录、退出、限流用例保持通过。

文件：`blog-api/src/test/java/com/blog/it/MapperTest.java`

- [ ] 删除 `AdminUser` / `AdminUserMapper` 的导入和字段。
- [ ] 如果保留账号往返测试，改用 `UserMapper` 插入 `role = 'ADMIN'` 的用户，断言 id、用户名和 role。
- [ ] 不删除其他 Post/Tag 测试；分类相关代码和测试已经随 `V7` 移除。

文件：`blog-api/src/test/java/com/blog/it/FlywayMigrationTest.java`

- [ ] 期望表列表删除 `admin_user`。
- [ ] 增加断言：`admin_user` 不存在。
- [ ] `user`、`email_code`、`comment`、`revoked_token` 仍在。

### 6.2 需要新增的覆盖

- [ ] 后台登录成功后访问 `/api/admin/posts` 返回 200。
- [ ] 读者账号通过后台登录返回 401。
- [ ] 读者令牌访问后台接口返回 403（已有 `SecurityTest` 用例）。
- [ ] 管理员账号通过读者登录返回 401。
- [ ] 迁移后 `user.role` 只有 `ADMIN`、`READER` 两种值。
- [ ] 注册成功后数据库中的新用户 `role = 'READER'`。
- [ ] 评论返回的字段是 `username`，不是 `nickname`。

## 7. 文档修改

- [ ] `docs/01-design.md`
  - 第 5.3 节“其他表”删除 `admin_user`。
  - `user` 表说明增加 `username`、`role`，并确认没有 `nickname`。
  - 第 8 节后台账号说明改为“`user` 表中 `role = ADMIN` 的账号”。
- [ ] `docs/02-plan.md`
  - 任务 2.1 的表清单更新，或增加一条执行记录说明 `V8` 合并。
  - 分类移除已由 `V7` 完成；文档中残留的分类描述属于另一项清理，不在本计划内。
  - 任务 2.3 实体清单删除 `AdminUser`。
  - 执行记录增加本次合并说明。
- [ ] `docs/03-api.md`
  - 后台账号说明从 `admin_user` 改为 `user` 表中 `role = ADMIN` 的账号。
  - 读者注册/登录说明保持用户名和邮箱，不需要昵称。
- [ ] 本文件 `docs/04-user-role-merge-plan.md` 执行后标记状态和日期。

## 8. 前端影响

本次不需要修改前端：

- 后台登录仍然调用 `/api/admin/auth/login`，请求字段不变。
- 读者登录仍然调用 `/api/auth/login`，请求字段不变。
- 读者注册仍然提交 `username`、`email`、`code`、`password`，没有昵称。
- 前端读者状态已经使用 `username`，不需要改回昵称。
- 前端不需要知道 role；角色只用于后端认证和授权。

## 9. 验证步骤

### 9.1 自动测试

在项目根目录：

```bash
mvn test
```

在 `blog-web` 目录：

```bash
npm run typecheck
npm test
```

### 9.2 本机手工验证

1. 启动后端，确认 Flyway 执行到 `V8`。
2. 用后台账号登录，访问 `/api/admin/posts` 成功。
3. 用读者账号登录，访问 `/api/admin/posts` 返回 403。
4. 用读者账号访问点赞、评论接口成功。
5. 用管理员账号调用读者登录接口返回 401。
6. 查看数据库：

```sql
SELECT id, username, email, role FROM user;
SELECT COUNT(*) FROM information_schema.tables
WHERE table_schema = DATABASE() AND table_name = 'admin_user';
```

### 9.3 迁移验证

- [ ] 迁移前后台账号数量与迁移后 `role='ADMIN'` 数量一致。
- [ ] 所有存量读者的 `role` 都是 `READER`。
- [ ] 后台账号 id、username、password_hash 与迁移前一致。
- [ ] 没有用户名或 id 冲突。
- [ ] 旧后台账号可以登录。
- [ ] 旧读者账号可以登录、点赞、评论。
- [ ] 迁移后 `user` 表没有 `nickname`。

## 10. 风险

| 风险 | 处理 |
|---|---|
| 后台账号和读者 id 冲突 | 迁移前跑冲突检查 SQL，人工处理 |
| 后台账号和读者 username 冲突 | 迁移前检查，改名或调整后台用户名 |
| `email` 改为可空影响其他查询 | 检查所有读取 `email` 的代码；读者注册仍要求邮箱 |
| 读者账号误用后台登录 | 后台查询限定 `role='ADMIN'`，并加测试 |
| 管理员账号误用读者登录 | 读者查询限定 `role='READER'`，并加测试 |
| 迁移不可逆 | 迁移前备份数据库；准备回滚 SQL |
| 旧代码在迁移后仍查 `admin_user` | 代码和迁移一起发布；如分开发布，采用方式 B |
| 代码重新引用已删除的 nickname | 全局搜索 `nickname`，只允许出现在历史文档说明中 |

## 11. 执行顺序

1. 备份数据库；执行冲突检查。
2. 新增 `V8__merge_admin_user_into_user.sql`（或 V8 + V9 两步）。
3. 新增 `UserRole`，修改 `User` 增加 `role`。
4. 修改 `AuthController`、`RegistrationService`。
5. 删除 `AdminUser`、`AdminUserMapper`。
6. 修改测试基类、认证测试、Mapper 测试、迁移测试。
7. 更新设计/计划/接口文档。
8. 运行后端和前端测试。
9. 本机手工验证后台登录、读者登录、点赞、评论。
10. 部署前再次备份，执行迁移，观察日志。
11. 如果采用方式 B，验证稳定后再执行 `V9` 删除 `admin_user`。

## 12. 待确认

以下两项已经按推荐值执行：

1. 后台账号的 `email`：**允许 NULL**，不填邮箱。
2. 迁移方式：**方式 A 一次完成**，迁移脚本为 `V8__merge_admin_user_into_user.sql`。

## 13. 执行结果

- `V8__merge_admin_user_into_user.sql` 已执行：
  - `user.email` 允许为空。
  - `user` 增加 `role`，默认 `READER`，并带 `chk_user_role` 检查约束。
  - `admin_user` 中的数据复制为 `role = 'ADMIN'`，随后删除 `admin_user`。
- `User` 实体增加 `role`，新增 `UserRole` 枚举；`AdminUser` 和 `AdminUserMapper` 已删除。
- `AuthController` 改为使用 `UserMapper`，查询 `role = 'ADMIN'`。
- `RegistrationService` 注册时写入 `role = 'READER'`，读者登录只查 `role = 'READER'`。
- 测试基类、认证测试、Mapper 测试、Flyway 迁移测试已同步。
- 文档中的后台账号说明已改为 `user.role = 'ADMIN'`。
- 分类移除由 `V7__drop_category.sql` 完成，本次没有重新引入分类字段。
- 验证结果：`mvn test` 通过（后端 75 个测试）；`npm run typecheck`、`npm test` 通过（前端 85 个测试）。
