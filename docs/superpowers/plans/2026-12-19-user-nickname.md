# 用户昵称 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 `user` 表增加 `nickname` 字段，使 `username` 只用于登录、昵称用于登录后展示，并支持注册时必填昵称和登录后通过顶栏弹窗修改昵称。

**Architecture:** 后端通过新的 Flyway 迁移 `V10` 给 `user` 增加非空 `nickname` 并把存量账号回填为用户名的值；注册、登录响应、修改昵称接口和评论查询统一使用昵称。前端新增昵称 API、读者 store 昵称状态、注册页昵称输入框，以及导航栏昵称修改弹窗；评论区改显示 `nickname`。不引入旧本地存储兼容。

**Tech Stack:** Spring Boot 4 / Java 22 / MyBatis-Plus / Flyway / MySQL 8；Vue 3 / TypeScript / Pinia / Element Plus / UnoCSS / Vitest。

**Spec:** `docs/superpowers/specs/2026-12-19-user-nickname-design.md`

## Global Constraints

- 昵称必填，保存前去首尾空白，长度 1～50 个字符，不要求唯一；空/全空白/超长返回 400 `PARAM_INVALID`。
- `username` 仍唯一并只用于登录；管理员和读者共用 `user` 表。
- 不修改历史迁移文件 `V1`～`V9`；新增 `V10__add_user_nickname.sql`。
- 不兼容旧本地存储 `blog.readerUsername`：不读取、不回退、不迁移；只使用 `blog.readerNickname`。
- 评论接口的展示字段改为 `nickname`，历史评论按当前用户昵称展示。
- 不新增个人资料页、头像、修改密码等功能。
- 工作区已有与昵称无关的未提交改动（包括 `blog-web/src/components/NavBar.vue`、`blog-web/src/pages/AuthView.vue` 等），每步提交只能用精确文件路径或补丁暂存本次相关改动，禁止把无关改动混入提交。
- 后端单测使用 `mvn -q -pl blog-api -am test "-Dtest=..." "-Dsurefire.failIfNoSpecifiedTests=false"`；前端测试在 `blog-web` 目录运行 `npm test -- ...`，类型检查 `npm run typecheck`，构建 `npm run build`。
- 本地后端启动命令遵循 `AGENTS.md`：`mvn -pl blog-api spring-boot:run`；依赖过期时先 `mvn -pl blog-service -am install -DskipTests`。

## Review Focus

- **已有管理员/读者数据迁移：** 已有用户升级后 `nickname` 必须等于迁移前的 `username`，不能因为旧数据没有昵称导致迁移或登录失败。
- **注册校验边界：** 昵称只有空白、首尾空格、刚好 50 字符、超过 50 字符时，后端必须正确 trim 和拒绝/接受；前端不能绕过校验提交空昵称。
- **修改昵称的鉴权与用户隔离：** 无令牌 401、管理员令牌 403；读者只能修改自己令牌里的用户，不能通过请求体指定其他用户 id；用户不存在返回 404。
- **历史评论跟随新昵称：** 修改昵称后，不必更新 `comment` 表，重新查询评论列表应返回新昵称；新发评论和列表都返回 `nickname` 而不是 `username`。
- **旧本地存储不能被误用：** 仅存在 `blog.readerUsername` 或旧键时不能把旧用户名显示成昵称；昵称为空不能进入已登录展示态。

---

### Task 1: 数据库迁移与注册/登录昵称字段

**Files:**
- Create: `blog-data/src/main/resources/db/migration/V10__add_user_nickname.sql`
- Modify: `blog-data/src/main/java/com/blog/data/entity/User.java`
- Create: `blog-service/src/main/java/com/blog/service/account/Nicknames.java`
- Modify: `blog-service/src/main/java/com/blog/service/account/RegisterService.java`
- Modify: `blog-api/src/main/java/com/blog/api/auth/RegisterController.java`
- Modify: `blog-api/src/test/java/com/blog/it/IntegrationTestBase.java`
- Modify: `blog-api/src/test/java/com/blog/it/AuthApiTest.java`
- Modify: `blog-api/src/test/java/com/blog/it/LikeApiTest.java`
- Modify: `blog-api/src/test/java/com/blog/it/FlywayMigrationTest.java`
- Create: `blog-api/src/test/java/com/blog/it/NicknameApiTest.java`

**Interfaces:**
- Produces: `User.getNickname() / setNickname(String)`；`RegisterService.register(String username, String nickname, String email, String code, String password)`；`RegisterController.LoginResponse(String token, String username, String email, String nickname)`；`Nicknames.normalize(String raw): String`（包级可见工具类，抛出 `BusinessException(ErrorCode.PARAM_INVALID, ...)`）。
- 约定测试账号：`IntegrationTestBase.insertReader()` 的 `username = test-reader`，`nickname = 测试读者`（故意不同以便验证展示字段）。

- [ ] **Step 1: 写失败测试**

更新 `IntegrationTestBase` 的两处 `INSERT INTO user` 和 `AuthApiTest.fiveFailuresLockTheAccountEvenWithCorrectPassword`、`LikeApiTest.differentReadersAreCountedSeparately` 的插入 SQL，显式写入 `nickname` 列。

在 `AuthApiTest.readerCanLoginWithUsernameOrEmail` 增加断言：

```java
.andExpect(jsonPath("$.data.nickname").value("测试读者"))
```

在 `FlywayMigrationTest` 增加断言 `user.nickname` 列存在且为 `NOT NULL`：

```java
Integer nicknameColumns = jdbcTemplate.queryForObject("""
        SELECT COUNT(*) FROM information_schema.columns
        WHERE table_schema = DATABASE() AND table_name = 'user'
          AND column_name = 'nickname' AND is_nullable = 'NO'
        """, Integer.class);
assertThat(nicknameColumns).isEqualTo(1);
```

新增 `NicknameApiTest` 继承 `IntegrationTestBase`，先写注册测试：

```java
@Test
void registerStoresTrimmedNickname() throws Exception {
    jdbcTemplate.update("DELETE FROM email_code WHERE email = ?", "new-reader@test.com");
    jdbcTemplate.update("""
                    INSERT INTO email_code (email, purpose, code, expires_at, created_at)
                    VALUES (?, 'register', '123456', ?, ?)
                    """, "new-reader@test.com", LocalDateTime.now().plusMinutes(5), LocalDateTime.now());

    mockMvc.perform(post("/api/auth/register")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                            {"username":"new-reader","nickname":"  新昵称  ","email":"new-reader@test.com","code":"123456","password":"reader-password"}
                            """))
            .andExpect(status().isOk());

    assertThat(jdbcTemplate.queryForObject(
            "SELECT nickname FROM user WHERE username = 'new-reader'", String.class)).isEqualTo("新昵称");
}

@Test
void registerRejectsBlankOrTooLongNickname() throws Exception {
    jdbcTemplate.update("DELETE FROM email_code WHERE email = ?", "new-reader@test.com");
    jdbcTemplate.update("""
                    INSERT INTO email_code (email, purpose, code, expires_at, created_at)
                    VALUES (?, 'register', '123456', ?, ?)
                    """, "new-reader@test.com", LocalDateTime.now().plusMinutes(5), LocalDateTime.now());

    for (String nickname : new String[]{"   ", "a".repeat(51)}) {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"new-reader\",\"nickname\":\"" + nickname
                                + "\",\"email\":\"new-reader@test.com\",\"code\":\"123456\",\"password\":\"reader-password\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -q -pl blog-api -am test "-Dtest=NicknameApiTest,AuthApiTest" "-Dsurefire.failIfNoSpecifiedTests=false"`

Expected: 编译失败（`nickname` 字段/请求参数不存在）或测试因 `nickname` 列/响应缺失失败。

- [ ] **Step 3: 实现数据库迁移和实体**

创建 `V10__add_user_nickname.sql`：

```sql
ALTER TABLE user ADD COLUMN nickname VARCHAR(50) NULL AFTER username;

UPDATE user SET nickname = username WHERE nickname IS NULL OR nickname = '';

ALTER TABLE user MODIFY COLUMN nickname VARCHAR(50) NOT NULL;
```

`User.java` 增加 `private String nickname;` 和 getter/setter。

创建 `Nicknames.java`：

```java
package com.blog.service.account;

import com.blog.common.BusinessException;
import com.blog.common.ErrorCode;

/** 昵称规范化与校验：去除首尾空白后必须为 1～50 个字符。 */
final class Nicknames {
    static final int MAX_LENGTH = 50;

    private Nicknames() {
    }

    static String normalize(String raw) {
        String value = raw == null ? "" : raw.trim();
        if (value.isEmpty()) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "请输入昵称");
        }
        if (value.length() > MAX_LENGTH) {
            throw new BusinessException(ErrorCode.PARAM_INVALID, "昵称长度不能超过 50 个字符");
        }
        return value;
    }
}
```

- [ ] **Step 4: 实现注册与登录响应**

`RegisterController.RegisterRequest` 在 `username` 后增加：

```java
@NotBlank(message = "请输入昵称")
@Size(max = 50, message = "昵称长度不能超过 50 个字符")
String nickname,
```

`register` 调用改为 `registerService.register(request.username(), request.nickname(), request.email(), request.code(), request.password())`。

`RegisterService.register` 增加 `String nickname` 参数，在校验用户名/邮箱前或后调用 `String normalizedNickname = Nicknames.normalize(nickname);`，创建 `User` 时 `user.setNickname(normalizedNickname);`。

`RegisterController.LoginResponse` 改为 `record LoginResponse(String token, String username, String email, String nickname)`，登录返回 `new LoginResponse(token, user.getUsername(), user.getEmail(), user.getNickname())`。

- [ ] **Step 5: 运行测试确认通过**

Run: `mvn -q -pl blog-api -am test "-Dtest=NicknameApiTest,AuthApiTest,LikeApiTest,FlywayMigrationTest" "-Dsurefire.failIfNoSpecifiedTests=false"`

Expected: PASS。

- [ ] **Step 6: 提交**

```bash
git add -- blog-data/src/main/resources/db/migration/V10__add_user_nickname.sql blog-data/src/main/java/com/blog/data/entity/User.java blog-service/src/main/java/com/blog/service/account/Nicknames.java blog-service/src/main/java/com/blog/service/account/RegisterService.java blog-api/src/main/java/com/blog/api/auth/RegisterController.java blog-api/src/test/java/com/blog/it/IntegrationTestBase.java blog-api/src/test/java/com/blog/it/AuthApiTest.java blog-api/src/test/java/com/blog/it/LikeApiTest.java blog-api/src/test/java/com/blog/it/FlywayMigrationTest.java blog-api/src/test/java/com/blog/it/NicknameApiTest.java
git commit -m "feat(backend): 用户增加昵称字段并支持注册填写与登录返回"
```

---

### Task 2: 读者修改昵称接口

**Files:**
- Create: `blog-service/src/main/java/com/blog/service/account/ProfileService.java`
- Modify: `blog-api/src/main/java/com/blog/api/auth/RegisterController.java`
- Modify: `blog-api/src/main/java/com/blog/api/auth/SecurityConfig.java`
- Modify: `blog-api/src/test/java/com/blog/it/NicknameApiTest.java`

**Interfaces:**
- Consumes: Task 1 的 `Nicknames.normalize(String)`、`User.nickname`、`readerToken(long)`。
- Produces: `ProfileService.updateNickname(Long userId, String nickname): String`；`PUT /api/auth/nickname`，请求 `{ "nickname": "..." }`，响应 `{ "nickname": "..." }`（`ApiResponse` 包装）。

- [ ] **Step 1: 写失败测试**

在 `NicknameApiTest` 增加：

```java
@Test
void readerCanUpdateOwnNicknameWithTrim() throws Exception {
    long userId = insertReader();

    mockMvc.perform(put("/api/auth/nickname")
                    .header("Authorization", "Bearer " + readerToken(userId))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"nickname\":\"  新昵称  \"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.nickname").value("新昵称"));

    assertThat(jdbcTemplate.queryForObject(
            "SELECT nickname FROM user WHERE id = ?", String.class, userId)).isEqualTo("新昵称");
}

@Test
void updateNicknameValidatesInputAndRequiresReaderToken() throws Exception {
    long userId = insertReader();

    mockMvc.perform(put("/api/auth/nickname")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"nickname\":\"新昵称\"}"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.code").value(2000));

    mockMvc.perform(put("/api/auth/nickname")
                    .header("Authorization", "Bearer " + adminToken())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"nickname\":\"新昵称\"}"))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.code").value(2003));

    for (String nickname : new String[]{"   ", "a".repeat(51)}) {
        mockMvc.perform(put("/api/auth/nickname")
                        .header("Authorization", "Bearer " + readerToken(userId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nickname\":\"" + nickname + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1000));
    }

    mockMvc.perform(put("/api/auth/nickname")
                    .header("Authorization", "Bearer " + readerToken(9999L))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"nickname\":\"新昵称\"}"))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value(3000));
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -q -pl blog-api -am test "-Dtest=NicknameApiTest" "-Dsurefire.failIfNoSpecifiedTests=false"`

Expected: FAIL（接口 404 或安全规则未放行）。

- [ ] **Step 3: 实现 ProfileService 与控制器**

创建 `ProfileService`：

```java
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
```

`RegisterController` 注入 `ProfileService`，增加：

```java
@PutMapping("/nickname")
public ApiResponse<NicknameResponse> updateNickname(@AuthenticationPrincipal Jwt jwt,
                                                   @Valid @RequestBody NicknameRequest request) {
    String nickname = profileService.updateNickname(Long.valueOf(jwt.getSubject()), request.nickname());
    return ApiResponse.ok(new NicknameResponse(nickname));
}

public record NicknameRequest(
        @NotBlank(message = "请输入昵称")
        @Size(max = 50, message = "昵称长度不能超过 50 个字符") String nickname) {
}

public record NicknameResponse(String nickname) {
}
```

补充导入 `org.springframework.security.core.annotation.AuthenticationPrincipal`、`org.springframework.security.oauth2.jwt.Jwt`、`org.springframework.web.bind.annotation.PutMapping`。

`SecurityConfig` 在点赞/评论规则附近增加：

```java
.requestMatchers(HttpMethod.PUT, "/api/auth/nickname")
.hasAuthority(READER_AUTHORITY)
```

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -q -pl blog-api -am test "-Dtest=NicknameApiTest" "-Dsurefire.failIfNoSpecifiedTests=false"`

Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add -- blog-service/src/main/java/com/blog/service/account/ProfileService.java blog-api/src/main/java/com/blog/api/auth/RegisterController.java blog-api/src/main/java/com/blog/api/auth/SecurityConfig.java blog-api/src/test/java/com/blog/it/NicknameApiTest.java
git commit -m "feat(backend): 增加读者修改昵称接口"
```

---

### Task 3: 评论区改为返回并显示当前昵称

**Files:**
- Modify: `blog-service/src/main/java/com/blog/service/model/CommentItem.java`
- Modify: `blog-service/src/main/java/com/blog/service/interaction/CommentService.java`
- Modify: `blog-api/src/test/java/com/blog/it/CommentApiTest.java`
- Modify: `blog-api/src/test/java/com/blog/it/NicknameApiTest.java`

**Interfaces:**
- Consumes: Task 1/2 的 `User.nickname` 和 `PUT /api/auth/nickname`。
- Produces: `CommentItem(String id, String nickname, String content, LocalDateTime createdAt)`；评论列表/新增评论 JSON 使用 `nickname` 字段。

- [ ] **Step 1: 写失败测试**

`CommentApiTest` 两处断言从 `$.data[0].username` / `$.data.username` 改为：

```java
.andExpect(jsonPath("$.data[0].nickname").value("测试读者"))
```

以及：

```java
.andExpect(jsonPath("$.data.nickname").value("测试读者"))
```

在 `NicknameApiTest` 增加历史评论跟随昵称测试：插入已发布文章（可复用 `TestData.post(postMapper, postTagMapper, ...)`，注入 `PostMapper`/`PostTagMapper`），插入读者并发表一条评论，调用 `PUT /api/auth/nickname` 改名后请求 `GET /api/posts/{postId}/comments`，断言返回 `nickname` 为新昵称：

```java
@Test
void changingNicknameUpdatesExistingComments() throws Exception {
    Post post = TestData.post(postMapper, postTagMapper, "nickname-comment", true);
    long userId = insertReader();
    mockMvc.perform(post("/api/posts/" + post.getId() + "/comments")
                    .header("Authorization", "Bearer " + readerToken(userId))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"content\":\"评论内容\"}"))
            .andExpect(status().isOk());
    mockMvc.perform(put("/api/auth/nickname")
                    .header("Authorization", "Bearer " + readerToken(userId))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"nickname\":\"改后昵称\"}"))
            .andExpect(status().isOk());
    mockMvc.perform(get("/api/posts/" + post.getId() + "/comments"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[0].nickname").value("改后昵称"));
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -q -pl blog-api -am test "-Dtest=CommentApiTest,NicknameApiTest" "-Dsurefire.failIfNoSpecifiedTests=false"`

Expected: FAIL（响应仍是 `username` 或找不到 `nickname` 字段）。

- [ ] **Step 3: 实现评论昵称查询**

`CommentItem` 字段改为 `String nickname`。`CommentService`：

- 兜底常量改为 `FALLBACK_NICKNAME = "读者"`；
- `list` 查询用户时 `.select(User::getId, User::getNickname)`，按 `User::getNickname` 收集为 `Map<Long, String>`；
- `nicknameOf` 查询 `User::getNickname`，用户不存在返回兜底值；
- `add`/`list` 传给 `toItem` 和构造 `CommentItem` 的都改为昵称；
- 注释中的“用户名”同步改为“昵称”。

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -q -pl blog-api -am test "-Dtest=CommentApiTest,NicknameApiTest" "-Dsurefire.failIfNoSpecifiedTests=false"`

Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add -- blog-service/src/main/java/com/blog/service/model/CommentItem.java blog-service/src/main/java/com/blog/service/interaction/CommentService.java blog-api/src/test/java/com/blog/it/CommentApiTest.java blog-api/src/test/java/com/blog/it/NicknameApiTest.java
git commit -m "feat(backend): 评论接口改为返回用户当前昵称"
```

---

### Task 4: 前端 HTTP 工具、昵称 API 与读者状态

**Files:**
- Modify: `blog-web/src/api/http.ts`
- Modify: `blog-web/src/api/http.test.ts`
- Modify: `blog-web/src/api/register.ts`
- Create: `blog-web/src/api/register.test.ts`
- Modify: `blog-web/src/stores/reader.ts`
- Create: `blog-web/src/stores/reader.test.ts`

**Interfaces:**
- Produces: `http.put(path, body?, headers?)` 支持单次请求头；`register({ username, nickname, email, code, password })`；`login(account, password)` 返回 `{ token, username, email, nickname }`；`updateNickname(nickname, token)` 返回 `{ nickname }`；`useReaderStore()` 暴露 `token, nickname, isLoggedIn, login, updateNickname, logout`。
- 本地存储键：`blog.readerToken`、`blog.readerNickname`；`isLoggedIn` 要求 token 和 nickname 均非空，不读取 `blog.readerUsername`。

- [ ] **Step 1: 写失败测试**

在 `http.test.ts` 增加测试：调用 `http.put('/api/auth/nickname', { nickname: '小明' }, { Authorization: 'Bearer reader-token' })`，断言方法为 `PUT`、body 为 JSON、headers 中包含 `Authorization: Bearer reader-token` 且 `Content-Type: application/json`，不会自动添加管理员令牌。

创建 `blog-web/src/api/register.test.ts`，覆盖：

- `register({ username: 'u', nickname: '昵称', email: 'a@b.com', code: '123456', password: 'secret' })` 向 `/api/auth/register` 发送 `POST`，body 包含 `nickname`；
- `login` 解析响应中的 `nickname`；
- `updateNickname('新昵称', 'reader-token')` 向 `/api/auth/nickname` 发送 `PUT`，body 为 `{ nickname: '新昵称' }`，带读者令牌头。

创建 `blog-web/src/stores/reader.test.ts`，覆盖：

```ts
it('登录后保存昵称并且不读取旧的 blog.readerUsername', async () => {
  localStorage.setItem('blog.readerUsername', 'old-name')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ code: 0, message: 'ok', data: {
      token: 't-1', username: 'u1', email: 'u1@test.com', nickname: '新昵称',
    } }), { status: 200 }),
  ))
  const reader = useReaderStore()
  await reader.login('u1@test.com', 'secret')
  expect(reader.nickname).toBe('新昵称')
  expect(localStorage.getItem('blog.readerNickname')).toBe('新昵称')
})

it('只有旧 blog.readerUsername 时不会显示为已登录昵称', () => {
  localStorage.setItem('blog.readerUsername', 'old-name')
  const reader = useReaderStore()
  expect(reader.isLoggedIn).toBe(false)
  expect(reader.nickname).toBe('')
})

it('修改昵称后更新状态和本地存储', async () => {
  // 先登录，再 mock PUT 返回 { nickname: '改后昵称' }
  // 调用 reader.updateNickname('改后昵称') 后断言 reader.nickname 和 localStorage
})
```

并补退出登录清空 `blog.readerToken`、`blog.readerNickname` 的断言。

- [ ] **Step 2: 运行测试确认失败**

Run（在 `blog-web` 目录）：`npm test -- src/api/http.test.ts src/api/register.test.ts src/stores/reader.test.ts`

Expected: FAIL（put 不接受 headers、register/login 类型无 nickname、store 无 nickname/updateNickname）。

- [ ] **Step 3: 实现前端 API 与 store**

`http.ts` 的 `put` 改为：

```ts
put: <T>(path: string, body?: unknown, headers?: Record<string, string>) =>
  request<T>(path, 'PUT', body, headers),
```

`register.ts`：

```ts
export function register(params: {
  username: string
  nickname: string
  email: string
  code: string
  password: string
}) {
  return http.post<void>('/api/auth/register', params)
}

export function login(account: string, password: string) {
  return http.post<{ token: string; username: string; email: string; nickname: string }>(
    '/api/auth/login',
    { account, password },
  )
}

export function updateNickname(nickname: string, token: string) {
  return http.put<{ nickname: string }>(
    '/api/auth/nickname',
    { nickname },
    { Authorization: `Bearer ${token}` },
  )
}
```

`stores/reader.ts`：

- 用 `NICKNAME_KEY = 'blog.readerNickname'` 初始化/保存/清除 `nickname`，不再定义或读取 `blog.readerUsername`。
- `isLoggedIn = computed(() => token.value !== '' && nickname.value !== '')`。
- `login` 保存 `result.nickname`；新增 `async function updateNickname(nextNickname: string)` 调用 API 后更新 `nickname` 和 `localStorage`；`logout` 清空 `token`、`nickname` 及两个新键。

- [ ] **Step 4: 运行测试确认通过**

Run（在 `blog-web` 目录）：`npm test -- src/api/http.test.ts src/api/register.test.ts src/stores/reader.test.ts`

Expected: PASS。

- [ ] **Step 5: 提交**

只暂存本次改动（注意不要夹带工作区其他前端未提交修改）：

```bash
git add -- blog-web/src/api/http.ts blog-web/src/api/http.test.ts blog-web/src/api/register.ts blog-web/src/api/register.test.ts blog-web/src/stores/reader.ts blog-web/src/stores/reader.test.ts
git commit -m "feat(frontend): 读者状态与接口支持昵称"
```

---

### Task 5: 注册页新增必填昵称

**Files:**
- Modify: `blog-web/src/pages/AuthView.vue`
- Create: `blog-web/src/pages/AuthView.test.ts`

**Interfaces:**
- Consumes: Task 4 的 `register({ username, nickname, email, code, password })`。
- Produces: 注册表单包含昵称输入框，空昵称不发请求，提交携带 trim 后的昵称。

- [ ] **Step 1: 写失败测试**

创建 `AuthView.test.ts`，挂载 `AuthView.vue`（mock `../api/register` 和 router/pinia，必要时 stub Element Plus 或安装 ElementPlus 插件），至少覆盖：

- 切到注册 tab 后存在“昵称”表单项；
- 填写用户名、昵称、邮箱、验证码、密码后点击“注册”，`register` mock 被调用且参数包含 `nickname`；
- 昵称只填空白时不会调用 `register`，并显示错误提示。

关键断言示例：

```ts
await wrapper.find('input[placeholder="登录后显示的名字"]').setValue('  小明  ')
// 填写其他必填项并点击注册
expect(registerMock).toHaveBeenCalledWith(expect.objectContaining({ nickname: '小明' }))
```

- [ ] **Step 2: 运行测试确认失败**

Run（在 `blog-web` 目录）：`npm test -- src/pages/AuthView.test.ts`

Expected: FAIL（找不到昵称输入框/提交无 nickname）。

- [ ] **Step 3: 实现 AuthView 昵称输入**

在注册表单的用户名表单项之后增加：

```html
<el-form-item label="昵称">
  <el-input
    v-model="registerForm.nickname"
    :prefix-icon="User"
    placeholder="登录后显示的名字"
    maxlength="50"
    autocomplete="nickname"
  />
</el-form-item>
```

`registerForm` 增加 `nickname: ''`；`submitRegister` 在调用前校验：

```ts
const nickname = registerForm.nickname.trim()
if (!nickname) {
  error.value = '请输入昵称'
  return
}
```

注册请求参数改为 `username, nickname, email, code, password`（昵称传 `nickname`）；注册成功后回填登录账号仍使用 `registerForm.username`。

- [ ] **Step 4: 运行测试确认通过**

Run（在 `blog-web` 目录）：`npm test -- src/pages/AuthView.test.ts`

Expected: PASS。

- [ ] **Step 5: 提交**

`AuthView.vue` 工作区已有无关未提交改动，提交时需只暂存本次昵称相关改动（可用 `git apply --cached` 仅应用本次 hunk 补丁），不要 `git add` 整个文件后把无关改动带入。

```bash
git add -- blog-web/src/pages/AuthView.test.ts
# 仅暂存 AuthView.vue 中本次昵称改动对应的补丁
git apply --cached <本次生成的 AuthView 昵称补丁>
git commit -m "feat(frontend): 注册页增加必填昵称"
```

---

### Task 6: 导航栏昵称展示与修改弹窗

**Files:**
- Modify: `blog-web/src/components/NavBar.vue`
- Create: `blog-web/src/components/NavBar.test.ts`

**Interfaces:**
- Consumes: Task 4 的 `useReaderStore()`（`nickname`、`updateNickname(nextNickname)`、`logout`）。
- Produces: 导航栏昵称按钮（所有尺寸可见、截断显示），点击打开修改弹窗；保存时 trim 并校验非空，成功后关闭弹窗并刷新显示，失败提示错误。

- [ ] **Step 1: 写失败测试**

创建 `NavBar.test.ts`，挂载 `NavBar`（pinia + ElementPlus + router stub/mock），覆盖：

- 已登录时显示 `reader.nickname`，且不显示旧 `blog.readerUsername`；
- 点击昵称打开弹窗，输入新昵称点击保存后调用 `reader.updateNickname('新昵称')` 并关闭弹窗；
- 输入空白昵称不会调用 `updateNickname` 并提示错误。

关键断言示例：

```ts
expect(wrapper.text()).toContain('当前昵称')
await wrapper.find('[data-nickname-trigger]').trigger('click')
await wrapper.find('input[placeholder="请输入昵称"]').setValue('新昵称')
await wrapper.findAll('button').find((b) => b.text() === '保存')!.trigger('click')
expect(updateNicknameMock).toHaveBeenCalledWith('新昵称')
```

- [ ] **Step 2: 运行测试确认失败**

Run（在 `blog-web` 目录）：`npm test -- src/components/NavBar.test.ts`

Expected: FAIL（无昵称按钮/无修改弹窗）。

- [ ] **Step 3: 实现导航栏昵称与弹窗**

`NavBar.vue`：

- 登录态模板把原 `reader.username` 的 `span` 改为可点击按钮：

```html
<button
  type="button"
  data-nickname-trigger
  class="nickname-button"
  :title="reader.nickname"
  @click="openNicknameDialog"
>
  {{ reader.nickname || '读者' }}
</button>
```

（`'读者'` 只是昵称缺失时的通用占位，不读取旧用户名。）

- 新增 `<el-dialog v-model="nicknameDialogVisible" title="修改昵称" width="360px" append-to-body>`，内部包含 `el-input v-model="nicknameInput" maxlength="50" placeholder="请输入昵称"`，底部“取消”“保存”按钮；保存按钮绑定 `:loading="savingNickname"`。
- script 增加 `ref`、`ElMessage`、`nicknameDialogVisible`、`nicknameInput`、`savingNickname`、`openNicknameDialog()`、`async saveNickname()`：trim 后空值 `ElMessage.warning('请输入昵称')`；调用 `await reader.updateNickname(nickname)`，成功后关闭弹窗并 `ElMessage.success('昵称已更新')`；捕获错误 `ElMessage.error(e instanceof Error ? e.message : '修改失败')`；`finally` 关闭 loading。
- 样式增加 `.nickname-button`，文本截断并适配小屏；移除原 `hidden sm:inline` 隐藏行为，确保移动端也能打开修改弹窗。

- [ ] **Step 4: 运行测试确认通过**

Run（在 `blog-web` 目录）：`npm test -- src/components/NavBar.test.ts`

Expected: PASS。

- [ ] **Step 5: 提交**

`NavBar.vue` 工作区已有无关未提交改动，必须只暂存本次昵称相关补丁，不能把原有样式/结构调整混入提交：

```bash
git add -- blog-web/src/components/NavBar.test.ts
git apply --cached <本次生成的 NavBar 昵称补丁>
git commit -m "feat(frontend): 导航栏显示昵称并支持弹窗修改"
```

---

### Task 7: 评论区昵称展示、文档更新与全量验证

**Files:**
- Modify: `blog-web/src/api/posts.ts`
- Modify: `blog-web/src/api/posts.test.ts`
- Modify: `blog-web/src/components/CommentSection.vue`
- Create: `blog-web/src/components/CommentSection.test.ts`
- Modify: `docs/01-design.md`
- Modify: `docs/02-plan.md`
- Modify: `docs/03-api.md`

**Interfaces:**
- Consumes: Task 3 评论接口返回 `{ id, nickname, content, createdAt }`。
- Produces: 前端 `CommentItem.nickname`；评论区头像首字与作者名使用 `comment.nickname`。

- [ ] **Step 1: 写失败测试**

更新 `blog-web/src/api/posts.test.ts` 中评论 fixture 的 `username: '小明'` 为 `nickname: '小明'`，并补充断言评论列表解析 `nickname`。

创建 `CommentSection.test.ts`：mock `getComments` 返回 `[{ id: 'c1', nickname: '昵称甲', content: '好文', createdAt: '2026-12-19T10:00:00' }]`，挂载组件后断言作者名为“昵称甲”、头像首字为“昵”；并验证未登录时显示登录提示。

- [ ] **Step 2: 运行测试确认失败**

Run（在 `blog-web` 目录）：`npm test -- src/api/posts.test.ts src/components/CommentSection.test.ts`

Expected: FAIL（类型/渲染仍是 `username`）。

- [ ] **Step 3: 实现评论区昵称字段**

`api/posts.ts` 的 `CommentItem` 字段改为 `nickname: string`。

`CommentSection.vue` 中：

```html
<el-avatar :size="30" class="shrink-0 brand-gradient">
  {{ comment.nickname.slice(0, 1) }}
</el-avatar>
...
<span class="text-sm font-medium text-inkHeading">{{ comment.nickname }}</span>
```

- [ ] **Step 4: 更新文档**

- `docs/01-design.md` 的 user 表字段说明增加 `nickname`，说明 username 仅登录、nickname 用于展示。
- `docs/02-plan.md` 补充注册/展示/修改昵称的说明。
- `docs/03-api.md` 更新注册请求示例（增加 `nickname`）、登录响应说明、评论响应字段 `nickname`，以及新增 `PUT /api/auth/nickname` 的请求/响应/鉴权说明。

- [ ] **Step 5: 前端测试与类型检查**

Run（在 `blog-web` 目录）：`npm test -- src/api/posts.test.ts src/components/CommentSection.test.ts src/pages/AuthView.test.ts src/components/NavBar.test.ts src/api/http.test.ts src/api/register.test.ts src/stores/reader.test.ts`

Expected: PASS。

Run（在 `blog-web` 目录）：`npm run typecheck`

Expected: 无错误。

- [ ] **Step 6: 全量后端与前端验证**

Run（项目根目录）：`mvn test`

Expected: 全部后端测试通过。

Run（在 `blog-web` 目录）：`npm test`

Expected: 全部前端测试通过。

Run（在 `blog-web` 目录）：`npm run build`

Expected: 构建成功。

- [ ] **Step 7: 提交**

```bash
git add -- blog-web/src/api/posts.ts blog-web/src/api/posts.test.ts blog-web/src/components/CommentSection.vue blog-web/src/components/CommentSection.test.ts docs/01-design.md docs/02-plan.md docs/03-api.md
git commit -m "feat: 评论区展示昵称并更新昵称相关文档"
```

---

## Self-Review

- Spec coverage：数据库迁移、实体、注册必填/校验、登录返回昵称、修改昵称接口鉴权/校验、导航栏弹窗、评论昵称与历史评论实时更新、前端 store 不兼容旧本地存储、文档更新均有对应任务。
- 接口与类型一致性：`Nicknames.normalize`、`ProfileService.updateNickname(Long, String): String`、`RegisterController.LoginResponse`、`CommentItem.nickname`、前端 `updateNickname(nickname, token)` 与 `useReaderStore.updateNickname(string)` 在各任务中一致。
- 边界覆盖：已有用户回填、昵称 trim/50 字限制、空白昵称、无令牌/管理员令牌、未知用户 token、历史评论改名后展示均已有计划测试。
- 工作区保护：已注明 `NavBar.vue`、`AuthView.vue` 等已有未提交修改的文件只能暂存本次相关补丁。
