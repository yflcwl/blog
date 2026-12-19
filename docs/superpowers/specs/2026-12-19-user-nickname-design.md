# 用户昵称设计

日期：2026-12-19
状态：待确认

## 1. 背景与目标

`user` 表的 `username` 目前同时承担登录账号和展示名称两个职责。现在需要把两者拆开：

- `username` 只用于登录，保持唯一。
- 新增 `nickname`，用于读者登录后的所有展示场景。
- 注册时必须填写昵称。
- 登录后可以修改自己的昵称，入口放在顶部导航栏的昵称处，点击打开修改弹窗。
- 历史评论不需要保存作者昵称快照，按 `user` 当前昵称展示；用户修改昵称后，历史评论也显示新昵称。

当前仓库在 `V6__drop_user_nickname.sql` 中移除过 `nickname`，本设计通过新的迁移重新加回，不修改历史迁移文件。

## 2. 范围

### 2.1 必须支持

- `user` 表新增 `nickname VARCHAR(50) NOT NULL`，已有用户（包括管理员）回填为用户名。
- 读者注册接口新增必填 `nickname`。
- 读者登录接口返回 `nickname`。
- 新增修改昵称接口，只允许读者令牌访问。
- 前端读者状态保存昵称，导航栏显示昵称并支持弹窗修改。
- 评论区作者名显示用户当前昵称。
- 更新相关接口文档、设计文档和测试。

### 2.2 非目标

- 不新增独立个人资料页、头像、修改密码等功能。
- 不改变用户名登录方式，不改变管理员登录流程。
- 不要求昵称唯一。
- 不修改历史 Maven/Flyway 迁移文件。

## 3. 方案选择

### 方案 A：顶栏昵称弹窗修改（已选择）

注册页增加昵称输入框；导航栏直接显示昵称，点击昵称打开 Element Plus 弹窗修改。改动集中在现有 API、读者状态和导航栏，不增加新页面与路由，符合当前博客的轻量结构。

### 方案 B：独立个人资料页

新增 `/account` 页面，集中展示用户名、邮箱和昵称编辑表单。扩展性更好，但需要新增路由、页面、导航入口和额外测试，本次需求不需要。

### 方案 C：只支持注册时填写

无法满足“之后可以修改昵称”的要求，不采用。

## 4. 数据与接口设计

### 4.1 数据库迁移

新增 `V10__add_user_nickname.sql`：

```sql
ALTER TABLE user ADD COLUMN nickname VARCHAR(50) NULL AFTER username;
UPDATE user SET nickname = username WHERE nickname IS NULL OR nickname = '';
ALTER TABLE user MODIFY COLUMN nickname VARCHAR(50) NOT NULL;
```

- 已有 ADMIN 和 READER 账号均回填为 `username`，保证迁移不失败。
- 昵称不加唯一索引；用户名唯一约束保持不变。

### 4.2 校验规则

- 昵称必填；保存前去除首尾空白。
- 去除首尾空白后长度 1～50 个字符，与 `VARCHAR(50)` 对齐。
- 空字符串、全空白、超过 50 个字符返回 400 `PARAM_INVALID`。
- 昵称允许与其他用户重复。
- 前端输入框设置 `maxlength="50"`，并在提交前做空值提示；后端仍做完整校验。

### 4.3 接口变更

统一使用 `ApiResponse` 包装，路径保持现有风格。

| 方法 | 地址 | 请求体 | 响应 | 说明 |
|---|---|---|---|---|
| POST | `/api/auth/register` | `{ username, nickname, email, code, password }` | `null` | 新增必填 `nickname` |
| POST | `/api/auth/login` | `{ account, password }` | `{ token, username, email, nickname }` | 新增 `nickname` |
| PUT | `/api/auth/nickname` | `{ nickname }` | `{ nickname }` | 需要读者 Bearer 令牌 |

修改昵称接口：

- 从读者令牌的 subject 取当前用户 id。
- 只允许 `TYPE_reader` 令牌；管理员令牌返回 403，未登录返回 401。
- 用户不存在返回 404 `NOT_FOUND`。
- 成功后返回去首尾空白后的昵称。

### 4.4 评论接口

`CommentItem` 的展示字段从 `username` 改为 `nickname`：

```json
{
  "id": "评论编号",
  "nickname": "用户当前昵称",
  "content": "评论内容",
  "createdAt": "2026-12-19T10:00:00"
}
```

`CommentService` 查询评论时批量读取对应用户的 `nickname`；用户不存在时仍使用兜底值 `读者`。因为评论表只保存 `user_id`，历史评论会自动展示用户当前昵称。

## 5. 后端实现要点

- `User` 实体增加 `nickname` 字段和 getter/setter。
- `RegisterService.register` 增加昵称参数：trim 后校验非空和长度，写入 `user.nickname`。
- `RegisterController`：
  - `RegisterRequest` 增加昵称字段和校验；
  - `LoginResponse` 增加 `nickname`；
  - 增加 `PUT /api/auth/nickname` 接口和请求/响应记录。
- 新增 `ProfileService`（放在 `com.blog.service.account`）负责修改昵称，控制器保持简单。
- `SecurityConfig` 增加 `PUT /api/auth/nickname` 仅允许读者权限的匹配规则。
- `CommentItem` 字段改为 `nickname`，`CommentService` 批量查询和单条查询改用 `User::getNickname`。
- 测试中所有 `INSERT INTO user` 语句补充 `nickname` 字段，避免 `NOT NULL` 约束失败。

## 6. 前端实现要点

### 6.1 接口与状态

- `api/http.ts` 的 `http.put` 支持传入单次请求头（用于读者令牌），保持后台管理请求行为不变。
- `api/register.ts`：
  - `register` 参数增加 `nickname`；
  - `login` 返回类型增加 `nickname`；
  - 新增 `updateNickname(nickname, token)` 调用 `PUT /api/auth/nickname`。
- `stores/reader.ts`：
  - 保存并暴露 `nickname`；
  - 登录成功保存 `result.nickname` 到新的本地存储键 `blog.readerNickname`；
  - 不兼容旧的 `blog.readerUsername` 本地存储，不读取、不回退、不做旧数据迁移；旧登录态重新登录后获取昵称；
  - 增加 `updateNickname` 方法，调用接口成功后更新内存和本地存储；
  - 退出登录清空昵称相关本地存储。
- `api/posts.ts` 的 `CommentItem` 字段改为 `nickname`。

### 6.2 页面与组件

- `AuthView.vue`：注册表单新增必填“昵称”输入框（放在用户名之后），placeholder 为“登录后显示的名字”，提交时携带 `nickname`；注册成功后回填登录账号仍使用 `username`。
- `NavBar.vue`：
  - 显示 `reader.nickname`，小屏也保留可点击入口并截断过长文本；
  - 点击昵称打开 Element Plus 弹窗，输入新昵称后提交；
  - 弹窗内校验必填和长度，提交期间禁用按钮，成功后提示“昵称已更新”并关闭弹窗；失败显示接口错误信息。
- `CommentSection.vue`：头像首字符和作者名改用 `comment.nickname`。
- 不需要新增路由或页面。

## 7. 测试计划

后端集成测试：

- 注册时昵称必填，空白/超长被拒绝；合法注册后数据库保存昵称。
- 登录响应包含昵称。
- 修改昵称成功（含 trim）、空白/超长返回 400、未登录返回 401、管理员令牌返回 403、用户不存在返回 404。
- 评论列表和新增评论返回 `nickname`；修改昵称后历史评论显示新昵称。
- 迁移后已有用户昵称回填为用户名（通过迁移/数据库断言覆盖）。
- 更新所有测试中 `user` 插入语句。

前端测试：

- `http.test.ts`：`http.put` 支持单次请求头。
- `api/register.test.ts`：注册、登录、修改昵称的请求路径、方法、请求体和响应类型。
- `stores/reader.test.ts`：登录保存昵称、不读取旧的 `blog.readerUsername`、修改昵称更新本地存储、退出清空。
- `AuthView.test.ts`：注册表单包含昵称且提交时携带。
- `NavBar.test.ts`：显示昵称、点击打开弹窗、修改成功更新显示、校验失败提示。
- 更新现有评论相关测试夹具字段 `username` → `nickname`。

## 8. 涉及文件（预计）

后端：
- `blog-data/src/main/resources/db/migration/V10__add_user_nickname.sql`
- `blog-data/src/main/java/com/blog/data/entity/User.java`
- `blog-service/src/main/java/com/blog/service/account/RegisterService.java`
- `blog-service/src/main/java/com/blog/service/account/ProfileService.java`
- `blog-service/src/main/java/com/blog/service/interaction/CommentService.java`
- `blog-service/src/main/java/com/blog/service/model/CommentItem.java`
- `blog-api/src/main/java/com/blog/api/auth/RegisterController.java`
- `blog-api/src/main/java/com/blog/api/auth/SecurityConfig.java`
- 后端测试：`IntegrationTestBase.java`、`AuthApiTest.java`、`LikeApiTest.java`、`CommentApiTest.java` 等

前端：
- `blog-web/src/api/http.ts`
- `blog-web/src/api/register.ts`
- `blog-web/src/api/posts.ts`
- `blog-web/src/stores/reader.ts`
- `blog-web/src/pages/AuthView.vue`
- `blog-web/src/components/NavBar.vue`
- `blog-web/src/components/CommentSection.vue`
- 新增/更新的前端测试文件

文档：
- `docs/01-design.md`
- `docs/02-plan.md`
- `docs/03-api.md`

## 9. 手动验证

1. 注册新账号时必须填写昵称，空昵称无法提交。
2. 用用户名或邮箱登录后，导航栏显示昵称；发表评论后，评论区显示昵称。
3. 点击导航栏昵称修改为新昵称，保存后导航栏和该用户历史评论立即显示新昵称；刷新页面仍保持。
4. 退出登录后清空登录态和昵称缓存。
5. 管理员令牌调用修改昵称接口返回 403，未登录返回 401。
