# 后台标签管理 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为后台增加完整标签管理（查看全部标签及文章数、新建、改名、删除），同步维护草稿标签文本，并让文章编辑器使用后台标签列表。

**Architecture:** 后端在 `TagMapper` 增加包含零文章标签的统计查询，新增 `TagAdminService` 处理标签 CRUD 与草稿 `tags` 文本同步，`AdminTagController` 暴露 `/api/admin/tags`（沿用 `/api/admin/**` 管理员令牌规则）。前端新增标签管理页面并挂到后台导航与路由，编辑器标签下拉改读后台标签接口；公开 `/api/tags` 保持不变。

**Tech Stack:** Java 22、Spring Boot 4.2.0、MyBatis-Plus、Testcontainers MySQL 8.0.45、Vue 3、TypeScript、Element Plus、Vitest。

**Spec:** `docs/superpowers/specs/2026-12-14-admin-tag-management-design.md`

## Global Constraints

- 后台标签接口路径 `/api/admin/tags`，使用统一 `ApiResponse` 包装；仅管理员令牌可访问，未登录 401（2000）、读者令牌 403（2003）。
- 标签名 trim 后不能为空，最长 50 字；为空返回 400 `PARAM_INVALID`，消息固定为 `请输入标签名称`；超过 50 字返回 400 `PARAM_INVALID`，消息固定为 `标签名称不能超过 50 字`；重名返回 409 `CONFLICT`，消息固定为 `标签已存在`；标签不存在返回 404 `NOT_FOUND`，消息固定为 `标签不存在`。
- 后台标签列表返回全部标签（包括 count=0），字段 `{ id, name, count }`；count 只统计已发布且未删除的文章；排序按 count 倒序、name 升序。
- 改名/删除标签必须同步更新 `post_draft.tags`：按英文/中文逗号拆分、trim、匹配标签名忽略大小写、去重后按 `", "` 重新拼接；仅更新有变化的草稿的 `tags` 字段，不修改文章/草稿的其他字段。
- 删除标签：删除 `post_tag` 关联和 `tag` 行，文章本身保留，草稿中移除该标签名。
- 公开 `GET /api/tags` 行为不变（仍只返回有已发布文章的标签）。
- 前端编辑器标签下拉改读 `GET /api/admin/tags`，使 count=0 的新标签可选。
- 前端不新增 npm 依赖；后端不新增依赖。
- **工作区已有大量无关的未提交/已暂存改动。各任务不执行 `git add`/`git commit`/`git reset`/`git stash`/`git clean`，只修改各自列出的文件；全部实现验证后再统一按逻辑分批提交。**

## Review Focus

1. 新建后没有任何文章的标签：后台列表可见（count=0），编辑器可选，但公开 `/api/tags` 不显示，直到有已发布文章（Task 1、Task 3 测试）。
2. 改名标签时大小写不同/中文逗号分隔/重复标签的草稿：旧名被替换、去重、其他标签和字段不变，文章通过 tag_id 自动显示新名称（Task 1 测试）。
3. 删除正在被已发布文章和草稿使用的标签：关联删除、草稿清理、文章与其他标签保留；重复删除/不存在 id 返回 404（Task 1 测试）。
4. 名称为空、全空格、超 50 字、与现有标签重名（含改名成自己允许）：返回正确状态码和中文消息（Task 1、Task 2 测试）。
5. 前端删除取消不调用接口、确认删除后刷新；接口失败时显示后端消息且不破坏列表；未登录/读者令牌无法访问后台标签接口（Task 1、Task 2 测试）。

---

### Task 1: 后端后台标签接口、统计查询与草稿同步

**Files:**
- Modify: `blog-data/src/main/java/com/blog/data/mapper/TagMapper.java`
- Modify: `blog-data/src/main/resources/mapper/TagMapper.xml`
- Create: `blog-service/src/main/java/com/blog/service/post/TagAdminService.java`
- Create: `blog-api/src/main/java/com/blog/api/tag/AdminTagController.java`
- Test: `blog-api/src/test/java/com/blog/it/AdminTagApiTest.java`

**Interfaces:**
- Consumes: 现有 `TagMapper`、`TagCount`（字段 `id,name,count`）、`PostTagMapper`、`PostDraftMapper`、`Ids.parse(String)`、`DraftRequest.splitTagNames(String)`、`ErrorCode`、`BusinessException`、`IdResponse`、`TagItem(String id, String name, int count)`。
- Produces:
  - `TagMapper.selectAdminTagCounts(): List<TagCount>`
  - `TagAdminService`（`@Service`，构造器注入 `TagMapper`、`PostTagMapper`、`PostDraftMapper`）：
    - `List<TagItem> list()`
    - `String create(String name)`
    - `void rename(String id, String name)`
    - `void delete(String id)`
  - `AdminTagController`（`@RestController`, `@RequestMapping("/api/admin/tags")`）：
    - `GET /api/admin/tags` → `ApiResponse<List<TagItem>>`
    - `POST /api/admin/tags` body `TagRequest(String name)` → `ApiResponse<IdResponse>`
    - `PUT /api/admin/tags/{id}` body `TagRequest` → `ApiResponse<Void>`
    - `DELETE /api/admin/tags/{id}` → `ApiResponse<Void>`

- [ ] **Step 1: 写失败的集成测试 `AdminTagApiTest`**

继承 `IntegrationTestBase`，用现有 mapper/JdbcTemplate 准备数据（参考 `AdminPostApiTest`、`TestData`）。必须覆盖：

```java
@Test
void listIncludesUnusedTagsAndCountsOnlyPublishedPosts() throws Exception {
    // tag A 无文章、tag B 有 1 篇已发布文章（post_tag 关联）、tag C 只关联未发布文章
    // GET /api/admin/tags -> 三个标签都返回；只有 B count=1，其余 0；顺序按 count desc, name asc
}

@Test
void createTagValidatesNameAndDuplicates() throws Exception {
    // 新建 "Java" -> 200，返回 $.data.id 非空，GET 列表可见 count=0
    // 再建 " Java "（trim 后重名）-> 409 code 4000 message "标签已存在"
    // 名字 "   " -> 400 code 1000 message "请输入标签名称"
    // 51 个字符 -> 400 code 1000 message "标签名称不能超过 50 字"
}

@Test
void renameTagUpdatesNameAndDraftTags() throws Exception {
    // 标签 Java 关联已发布文章；草稿1 tags="Java, Spring"，草稿2 tags="java，Vue"，草稿3 tags="Other"
    // PUT 改名 Java -> Java开发
    // 断言 GET /api/admin/tags 显示新名称且 count 不变
    // 草稿1 tags="Java开发, Spring"，草稿2 tags="Java开发，Vue"（或统一分隔后为 "Java开发, Vue"），
    // 草稿3 不变；其他字段（title/contentMd 等）未被改动
    // 改名成另一个已存在标签 -> 409 "标签已存在"；改名成自己同名/只差大小写 -> 200
    // 不存在的 id 或非法 id -> 404 code 3000 message "标签不存在"
}

@Test
void deleteTagRemovesLinksAndDraftTagButKeepsPosts() throws Exception {
    // 标签 Java 关联已发布文章，草稿 tags="Java, Spring"
    // DELETE -> 200；tag 行和 post_tag 关联删除；文章仍存在且其他标签保留；
    // 草稿 tags="Spring"；再次删除同 id -> 404 "标签不存在"
}

@Test
void tagAdminEndpointsRequireAdminToken() throws Exception {
    // 无令牌 GET/POST -> 401 code 2000
    // insertReader() + readerToken GET/POST -> 403 code 2003
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -q -pl blog-api -am test "-Dtest=AdminTagApiTest" "-Dsurefire.failIfNoSpecifiedTests=false"`
Expected: FAIL（接口 404 或控制器/服务不存在）。

- [ ] **Step 3: 实现 mapper 查询、服务与控制器**

- `TagMapper.java` 增加 `List<TagCount> selectAdminTagCounts();`。
- `TagMapper.xml` 增加查询：`tag LEFT JOIN post_tag LEFT JOIN post (published_at IS NOT NULL AND deleted = 0)`，按 `t.id, t.name` 分组，`COUNT(p.id) AS count`，`ORDER BY count DESC, t.name`。保留现有 `selectTagCounts` 和 `selectNamesByPostIds` 不动。
- `TagAdminService`：
  - `normalizeName`: trim；空 -> `BusinessException(ErrorCode.PARAM_INVALID, "请输入标签名称")`；长度 > 50 -> `BusinessException(ErrorCode.PARAM_INVALID, "标签名称不能超过 50 字")`。
  - `create`: 重名检查（`name` eq，若数据库唯一异常捕获 `DuplicateKeyException` 转 409 `标签已存在`）→ insert 后返回字符串 id。
  - `rename`: `Ids.parse(id)`；查标签不存在 -> `BusinessException(ErrorCode.NOT_FOUND, "标签不存在")`；校验名称；重名检查排除自身（`ne(Tag::getId, id)`）；更新 name；调用草稿同步替换（大小写不敏感匹配旧名，保留其他标签，去重保序，`", "` 连接，仅更新 `tags` 字段）。
  - `delete`: `Ids.parse(id)`；查标签不存在 -> 404 `标签不存在`；删除 `post_tag`（`tag_id` eq）→ 更新草稿移除该标签名（同样忽略大小写、去重保序）→ 删除 tag；写操作加 `@Transactional`。
- `AdminTagController` 调服务返回统一 `ApiResponse`；`TagRequest` 为控制器内 record `(String name)`；不额外做校验注解，由服务校验并返回固定中文消息。

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -q -pl blog-api -am test "-Dtest=AdminTagApiTest" "-Dsurefire.failIfNoSpecifiedTests=false"`
Expected: PASS。

---

### Task 2: 前端后台标签 API、管理页面、路由与导航

**Files:**
- Create: `blog-web/src/api/adminTags.ts`
- Test: `blog-web/src/api/adminTags.test.ts`
- Create: `blog-web/src/pages/admin/AdminTagsView.vue`
- Test: `blog-web/src/pages/admin/AdminTagsView.test.ts`
- Modify: `blog-web/src/router/index.ts`
- Modify: `blog-web/src/layouts/AdminLayout.vue`

**Interfaces:**
- Consumes: 现有 `http.get/post/put/delete`、`useFetch`、`LoadState`、Element Plus `ElMessage`/`ElMessageBox`。
- Produces:
  - `export interface AdminTagItem { id: string; name: string; count: number }`
  - `listAdminTags(): Promise<AdminTagItem[]>` → `GET /api/admin/tags`
  - `createTag(name: string): Promise<{ id: string }>` → `POST /api/admin/tags` body `{ name }`
  - `renameTag(id: string, name: string): Promise<void>` → `PUT /api/admin/tags/${id}` body `{ name }`
  - `deleteTag(id: string): Promise<void>` → `DELETE /api/admin/tags/${id}`
  - 路由 `admin-tags`：`/admin/tags`，meta `{ title: '标签', admin: true }`
  - `AdminLayout` 导航增加“标签”链接

- [ ] **Step 1: 写失败的 API 与页面测试**

`adminTags.test.ts` 覆盖四个函数的路径、HTTP 方法、请求体（`{ name }`）和响应解析（列表/错误抛出 `ApiError`）。

`AdminTagsView.test.ts`（mock `../../api/adminTags`，挂载 ElementPlus，使用 `flushPromises`）覆盖：

1. 列表加载成功：显示每个标签名称与 `{{ count }} 篇文章`；空列表显示空状态；加载失败显示失败状态且点击重试重新调用 `listAdminTags`。
2. 点击新建标签（`[data-tag-create]`）打开弹窗，输入名称后提交（`[data-tag-name-input]`、`[data-tag-submit]`）调用 `createTag('Java')`，成功后关闭弹窗、显示成功提示并刷新列表；后端失败时显示错误消息且不关闭弹窗/不刷新（或保留弹窗）。
3. 点击某行改名（`[data-tag-edit]`）带入原名称，修改后提交调用 `renameTag(id, newName)` 并刷新。
4. 点击删除（`[data-tag-delete]`）弹确认框：取消不调用 `deleteTag`；确认后调用 `deleteTag(id)` 并刷新；失败显示错误提示。
5. 空名称/前端校验（若前端校验）显示提示且不调用接口；后端返回的中文错误原样显示。

- [ ] **Step 2: 运行测试确认失败**

Run（工作目录 `blog-web`）：`npm test -- src/api/adminTags.test.ts src/pages/admin/AdminTagsView.test.ts`
Expected: FAIL，模块/组件不存在。

- [ ] **Step 3: 实现 API、页面、路由和导航**

- `adminTags.ts` 四个函数；`AdminTagItem.count` 为 number。
- `AdminTagsView.vue`：
  - 标题“标签”和“新建标签”按钮（`data-tag-create`），列表用 glass-card 样式显示名称与 `{{ tag.count }} 篇文章`，行操作“改名”（`data-tag-edit`）和“删除”（`data-tag-delete`）。
  - 新建/改名共用 `el-dialog` 表单（标题“新建标签”/“改名”，输入框 `data-tag-name-input`，提交按钮 `data-tag-submit`，显示错误信息，提交中禁用）。
  - 删除用 `ElMessageBox.confirm` 提示“删除后相关文章会移除该标签，文章本身保留。确定删除标签「xxx」吗？”；成功后 `ElMessage.success` 并 `tags.reload()`。
  - 加载失败/空列表用 `LoadState`（失败可重试，空显示“还没有标签”）。
- `router/index.ts` 在 article 后添加 `/admin/tags` 路由；`AdminLayout.vue` 导航增加“标签” RouterLink，使用 `isActive('admin-tags')` 高亮。

- [ ] **Step 4: 运行测试确认通过**

Run（工作目录 `blog-web`）：`npm test -- src/api/adminTags.test.ts src/pages/admin/AdminTagsView.test.ts`
Expected: PASS。

---

### Task 3: 编辑器标签下拉改用后台标签接口

**Files:**
- Modify: `blog-web/src/pages/admin/PostEditorView.vue`
- Modify: `blog-web/src/pages/admin/PostEditorView.test.ts`

**Interfaces:**
- Consumes: `listAdminTags()` from `../../api/adminTags`。
- Produces: 编辑器标签选项来自 `GET /api/admin/tags`（包含 count=0 的标签），保存/发布时仍提交逗号分隔的标签名。

- [ ] **Step 1: 更新失败的测试**

`PostEditorView.test.ts` 将原 `../../api/taxonomy` 的 mock 替换为 `../../api/adminTags` 的 `listAdminTags` mock；保留并更新已有断言。新增断言：`listAdminTags` 返回一个 count=0 的新标签（如 `{ id: 't9', name: '新标签', count: 0 }`）和一个已有标签时，选项包含新标签，且选择后保存提交的 `tags` 包含该名称。

- [ ] **Step 2: 运行测试确认失败**

Run（工作目录 `blog-web`）：`npm test -- src/pages/admin/PostEditorView.test.ts`
Expected: FAIL（仍 mock 旧接口/新标签不出现）。

- [ ] **Step 3: 修改 `PostEditorView.vue`**

- 将 `import { getTags } from '../../api/taxonomy'` 改为 `import { listAdminTags } from '../../api/adminTags'`。
- `const tags = useFetch(() => 0, listAdminTags)`；`tagOptions` 逻辑不变（`tag.name` 作为 label/value）。
- 不改动编辑器其他上传/保存/发布逻辑。

- [ ] **Step 4: 运行测试确认通过**

Run（工作目录 `blog-web`）：`npm test -- src/pages/admin/PostEditorView.test.ts`
Expected: PASS。

---

### Task 4: 文档更新与全量验证

**Files:**
- Modify: `docs/01-design.md`（数据模型/接口/后台页面/功能清单补充标签管理）
- Modify: `docs/02-plan.md`（追加 2026-12-14 后台标签管理执行记录）
- Modify: `docs/03-api.md`（新增 `/api/admin/tags` 接口与示例、草稿同步说明）

- [ ] **Step 1: 更新文档**

按设计文档同步后台标签接口、页面入口、删除/改名对草稿的影响、编辑器标签来源；在 `docs/02-plan.md` 追加执行记录与测试结果。

- [ ] **Step 2: 运行全量验证**

Run（根目录）：`mvn test`
Expected: BUILD SUCCESS，全部后端测试通过（包含新增 `AdminTagApiTest`）。

Run（`blog-web`）：

```bash
npm run typecheck
npm test
npm run build
```

Expected: 全部通过（新增 `AdminTagsView`/`adminTags` 测试，既有测试无回归）。

Run（根目录）：`git diff --check`
Expected: 无输出。

- [ ] **Step 3: 不执行 git 提交**

本任务只完成验证；全部功能完成后，按仓库现有改动统一规划分批提交。

---

## 手工验收

1. 后台登录后导航出现“标签”，进入 `/admin/tags`。
2. 新建一个无文章标签，回到文章编辑器下拉能看到并选择；发布文章后前台标签页显示该标签及数量。
3. 修改已有标签名称，文章标签与草稿无旧名称残留；删除标签后文章保留、不再显示该标签。
4. 未登录/读者令牌无法访问 `/api/admin/tags` 写接口。
