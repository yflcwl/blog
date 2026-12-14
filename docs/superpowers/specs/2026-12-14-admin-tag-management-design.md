# 后台标签管理设计

日期：2026-12-14
状态：已确认（2026-12-14）

## 1. 背景与目标

后台目前只有文章管理和 Markdown 导入/图片上传，没有标签管理页面。标签只在文章发布时按草稿中的标签名自动创建，且公开接口 `GET /api/tags` 只返回有已发布文章的标签；后台编辑器的标签下拉也使用这个公开接口，因此新建但还没有发布文章的标签无法在编辑器中选择。

目标：

1. 后台提供标签管理页面：查看全部标签及文章数，新建标签、改名、删除标签。
2. 后台编辑器从后台标签接口读取全部标签（包括暂时没有文章的标签）。
3. 标签改名/删除时同步维护草稿 `post_draft.tags` 文本，避免草稿保留旧标签名，导致重新发布时重建旧标签或文章被误判为“有未发布的修改”。
4. 公开标签接口 `GET /api/tags` 行为保持不变：只展示有已发布文章的标签。

## 2. 范围与决策

### 2.1 本次要做

- 后端 `/api/admin/tags` 的查询、新建、改名、删除接口，仅管理员令牌可访问（沿用 `/api/admin/**` 权限规则）。
- 标签管理页面（`/admin/tags`）和后台导航“标签”入口。
- 编辑器标签下拉改用后台标签接口。
- 后端集成测试、前端接口/页面测试、文档更新。

### 2.2 本次不做

- 不增加标签排序、颜色、别名、slug 等字段（`tag` 表仍只有 `id`、`name`）。
- 不改变公开标签页 `/tags` 和文章列表按标签筛选的展示逻辑。
- 不改文章发布时自动创建新标签的逻辑。
- 不做批量合并标签、批量删除或拖拽排序。

### 2.3 关键决策

- **删除行为（已确认）**：删除标签时移除 `post_tag` 关联并从草稿 `tags` 文本中移除该标签名；文章本身保留，其他标签不受影响。
- **改名行为**：更新 `tag.name`，同时把草稿 `tags` 文本中的旧标签名替换为新标签名；`post_tag` 通过 `tag_id` 关联无需改动。
- **重名规则**：标签名去掉首尾空格后不能为空，最长 50 字（对应 `tag.name VARCHAR(50)`）；新建或改名与现有标签重名返回 409（`CHECK` 数据库唯一约束与业务查询双重保证）。
- **文章数口径**：后台列表显示每个标签关联的**已发布且未删除**文章数；没有文章的标签也返回，count 为 0。
- **编辑器标签来源**：`PostEditorView` 改为调用 `GET /api/admin/tags`，这样刚创建且未发布文章的标签也能被选中。

## 3. 接口设计

统一使用现有 `ApiResponse` 包装：`{ code, message, data }`。

| 方法 | 地址 | 说明 |
|---|---|---|
| GET | `/api/admin/tags` | 返回全部标签：`[{ id, name, count }]`，按标签编号倒序（新增的排最前）；包含 count=0 的标签 |
| POST | `/api/admin/tags` | 请求 `{ "name": "Java" }`，返回 `{ "id": "..." }` |
| PUT | `/api/admin/tags/{id}` | 请求 `{ "name": "Java 开发" }`，返回 `null` |
| DELETE | `/api/admin/tags/{id}` | 删除标签及关联，返回 `null` |

错误规则：

- 名称为空/全是空白/超过 50 字：400 `PARAM_INVALID`，中文提示。
- 新建或改名重名：409 `CONFLICT`，提示标签已存在。
- 标签 id 不存在或格式非法：404 `NOT_FOUND`。
- 未登录 401、读者令牌 403：沿用现有安全配置。

## 4. 实现要点

### 4.1 后端

- `TagMapper` 新增查询全部标签及已发布文章数的 SQL（LEFT JOIN `post_tag`、`post`），现有 `selectTagCounts()` 保留给公开接口使用。
- 新增 `TagAdminService`（或扩展现有 `TaxonomyService`，按现有 service 分包放 `com.blog.service.post`）：
  - 列表、创建、改名、删除均使用事务（写操作加 `@Transactional`）。
  - 创建/改名时 trim 名称、校验非空与长度、检查重名（排除自身）；使用数据库唯一约束兜底。
  - 改名/删除时读取所有 `post_draft`，按与 `DraftRequest.splitTagNames` 相同的规则（英文/中文逗号分隔、trim、去重）解析 `tags`，替换/移除匹配名称后按 `", "` 重新拼接并更新有变化的草稿。名称匹配采用与数据库唯一约束一致的忽略大小写比较（若现有草稿标签大小写不同也视为同一标签）。
  - 删除标签：先删除 `post_tag` 关联，再删除 `tag`，最后更新草稿。
- 新增 `AdminTagController`（`com.blog.api.site` 或新建 `com.blog.api.tag` 包；与现有 controller 分包一致即可），路径 `/api/admin/tags`，请求体 `{ name }` 做校验（`@NotBlank`、`@Size(max = 50)` 或服务层校验，统一返回中文消息）。
- 返回模型复用/新增 `TagItem`（已有 `id, name, count`）和 `TagRequest(name)`、`IdResponse`。`TagItem` 的 `id` 为字符串，与现有接口一致。

### 4.2 前端

- `api/admin.ts` 或新建 `api/adminTags.ts`（按现有 api 组织选一个）新增：
  - `listAdminTags()`：GET `/api/admin/tags` → `TagItem[]`（`count` 字段）。
  - `createTag(name)`：POST `/api/admin/tags` → `{ id }`。
  - `renameTag(id, name)`：PUT `/api/admin/tags/{id}`。
  - `deleteTag(id)`：DELETE `/api/admin/tags/{id}`。
- 新增 `pages/admin/AdminTagsView.vue`：
  - 标题“标签”+“新建标签”按钮；列表展示标签名和“N 篇文章”；有加载失败/空状态（复用 `LoadState`）。
  - 新建/改名共用弹窗或行内表单：输入框 placeholder“标签名称”，校验空值显示后端/前端中文错误，提交期间禁用按钮。
  - 删除前用二次确认（`ElMessageBox.confirm` 或现有风格），提示“删除后相关文章会移除该标签，文章本身保留”。
  - 操作成功 `ElMessage.success` 并刷新列表。
- 路由 `router/index.ts` 新增 `/admin/tags`（name `admin-tags`，meta `{ title: '标签', admin: true }`），`AdminLayout.vue` 导航增加“标签”入口，`isActive` 高亮当前页。
- `PostEditorView.vue` 的标签下拉改为调用后台标签列表接口（保留现有无标签/加载失败时为空的行为，不影响文章编辑保存）。

### 4.3 测试

后端集成测试 `AdminTagApiTest`：

- 管理员查询全部标签包含 count=0 的标签，文章数只统计已发布未删除文章。
- 新建标签成功并返回 id；空白/超长/重名被拒绝（400/409）。
- 改名成功、重名/不存在被拒绝；改名后已发布文章标签显示新名称，草稿中的旧标签名被替换，列表 count 保持。
- 删除标签后 `post_tag` 关联被移除、草稿中该标签名被移除、文章仍存在且其他标签保留；不存在 id 返回 404。
- 未登录 401、读者令牌 403。

前端测试：

- 标签 API 测试：路径、方法、请求体和响应解析。
- `AdminTagsView.test.ts`：展示列表/count、空状态、加载失败重试、新建成功/失败提示、改名、删除确认/取消/成功后刷新。
- `PostEditorView.test.ts` 更新标签来源 mock（从新接口取全部标签）并验证标签选项正常加载/选择保存。

## 5. 涉及文件（预计）

后端：
- `blog-data/src/main/java/com/blog/data/mapper/TagMapper.java`
- `blog-data/src/main/resources/mapper/TagMapper.xml`
- `blog-service/src/main/java/com/blog/service/post/TagAdminService.java`（新建，或按实现放同包）
- `blog-service/src/main/java/com/blog/service/model/TagRequest.java`（如需要）
- `blog-api/src/main/java/com/blog/api/tag/AdminTagController.java`（新建）
- 测试：`blog-api/src/test/java/com/blog/it/AdminTagApiTest.java`

前端：
- `blog-web/src/api/admin.ts`（或新建 `api/adminTags.ts`）
- `blog-web/src/pages/admin/AdminTagsView.vue`
- `blog-web/src/pages/admin/AdminTagsView.test.ts`
- `blog-web/src/api/adminTags.test.ts`（若独立 api 文件）
- `blog-web/src/layouts/AdminLayout.vue`
- `blog-web/src/router/index.ts`
- `blog-web/src/pages/admin/PostEditorView.vue` 及测试

文档：`docs/01-design.md`、`docs/02-plan.md`、`docs/03-api.md` 补充后台标签接口和页面说明。

## 6. 手工验收

1. 后台登录后导航出现“标签”，进入 `/admin/tags`。
2. 新建一个没有文章的标签，返回编辑器能在标签下拉中看到并选中，保存文章并发布后标签页显示该标签及文章。
3. 对已有文章的标签改名，前台标签页/文章标签显示新名称，草稿刷新无旧标签残留。
4. 删除标签后关联文章仍在且不再显示该标签；标签管理页不再显示该标签。
5. 未登录/读者令牌无法访问 `/api/admin/tags` 写接口。
