# 编辑器新建文章与发布/退出确认 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 新建文章不再预创建空文章；空白新建直接退出不保存不提示；有未保存内容返回时弹“是否存草稿”；发布前弹确认框。

**Architecture:** 前端新增 `/admin/posts/new` 路由与 `admin-post-new` 页面入口，`PostEditorView` 支持新建/编辑两种模式并延迟创建文章；返回和发布操作通过 `ElMessageBox.confirm` 增加确认交互，后端接口不变。

**Tech Stack:** Vue 3、TypeScript、Vue Router、Element Plus、Vitest；后端无需改动。

**Spec:** `docs/superpowers/specs/2026-12-14-editor-publish-exit-guard-design.md`

## Global Constraints

- 新建文章入口 `/admin/posts/new`（路由名 `admin-post-new`）不得调用 `createPost` 或 `getDraft`。
- 新建空白文章点“返回列表”：直接跳转 `/admin/posts`，不调用 `createPost`/`saveDraft`/`deletePost`，不弹确认框。
- 返回确认消息固定为 `是否存草稿`，按钮为“存草稿”“不保存”；关闭弹窗/取消留在当前页。
- 保存新文章/发布新文章时才 `createPost('')` 创建文章，再 `saveDraft`/`publishPost`；保存失败留在编辑器并提示错误。
- 发布确认消息固定为 `确定发布这篇文章吗？`，按钮“发布”“取消”；取消/关闭不调用保存/发布。
- 已有文章未修改 (`dirty === false`) 返回直接跳转；已有文章有修改返回弹“是否存草稿”。
- 图片上传期间保存/发布仍禁用；保留原有保存、发布、图片上传、标签选择逻辑。
- **工作区已有大量未提交/已暂存改动；任务不执行 git add/commit/reset/stash/clean，只修改列出的文件；全部修改验证后统一分批提交。**
- 前端不新增依赖。

## Review Focus

1. 新建空白文章返回：不产生数据库记录、无确认框、无保存/删除请求（Task 1 测试）。
2. 新建已写内容返回：确认框三选项分别对应存草稿（创建+保存+返回）、不保存（直接返回不保存）、取消（留在页面）；保存失败不跳转（Task 1 测试）。
3. 已有文章未修改 vs 有修改返回：未修改直接返回；有修改才提示，存草稿/不保存行为正确（Task 1 测试）。
4. 发布确认：取消/关闭不调用接口；确认后已有文章直接保存发布，新建文章先创建再保存发布；失败显示错误不跳转（Task 1 测试）。
5. 新建文章第一次保存草稿后文章 id/URL 状态正确，后续再次保存不会重复创建文章（Task 1 测试）。

---

### Task 1: 新建文章延迟创建、返回确认与发布确认

**Files:**
- Modify: `blog-web/src/router/index.ts`（新增 `admin-post-new` 路由和类型）
- Modify: `blog-web/src/pages/admin/AdminPostsView.vue`（`create()` 改为跳转新路由，移除未使用的 `createPost` 导入）
- Modify: `blog-web/src/pages/admin/PostEditorView.vue`
- Modify: `blog-web/src/pages/admin/PostEditorView.test.ts`
- Create/Modify: `blog-web/src/pages/admin/AdminPostsView.test.ts`（如已有则修改；当前无则创建）

**Interfaces:**
- Consumes: 现有 `createPost(title: string): Promise<{ id: string }>`、`getDraft`、`saveDraft`、`publishPost`、`ElMessageBox.confirm`、现有路由 `admin-posts`、`admin-post-edit`。
- Produces:
  - 路由 `admin-post-new` 路径 `/admin/posts/new`，meta `{ title: '新建文章', admin: true }`。
  - `PostEditorView` 新建模式支持空白初始化、首次保存/发布时创建文章、`goBack()` 返回确认、`publish()` 发布确认。

- [ ] **Step 1: 写失败的测试**

`PostEditorView.test.ts`（在现有 memory router 增加路由 `/admin/posts/new` name `admin-post-new` component Stub；mock `ElMessageBox.confirm` 用 `vi.spyOn(ElMessageBox, 'confirm')`）新增用例：

```ts
it('新建空白文章直接返回不保存不创建也不弹确认', async () => {
  // 打开 /admin/posts/new，点击返回（[data-editor-back]）
  // 断言跳转到 /admin/posts；createPost/saveDraft/deletePost 未调用；ElMessageBox.confirm 未调用
})

it('新建已写内容返回选择存草稿时创建文章并保存后返回', async () => {
  // /admin/posts/new 输入正文；ElMessageBox.confirm mockResolvedValue('confirm')
  // 点击返回 -> 断言 confirm 调用 message 包含 "是否存草稿"，confirmButtonText "存草稿"，cancelButtonText "不保存"
  // createPost('') 返回 { id: 'new-1' }；saveDraft 收到 { contentMd: '写了内容', ... }
  // 跳转 /admin/posts
})

it('新建已写内容返回选择不保存时直接返回', async () => {
  // ElMessageBox.confirm mockRejectedValue('cancel')；点击返回后跳转 /admin/posts，createPost/saveDraft 未调用
})

it('返回确认关闭弹窗时留在编辑器', async () => {
  // ElMessageBox.confirm mockRejectedValue('close')；点击返回后仍在 /admin/posts/new，无接口调用
})

it('已有文章未修改返回不弹确认直接返回', async () => {
  // 打开 /admin/posts/post-1/edit，不修改；点击返回 -> 跳转 /admin/posts，无 confirm、无保存
})

it('已有文章有修改返回确认后存草稿', async () => {
  // 修改正文；confirm mockResolvedValue('confirm')；点击返回 -> saveDraft('post-1', ...) 后跳转
})

it('点击发布取消时不保存不发布', async () => {
  // ElMessageBox.confirm mockRejectedValue('cancel')；点击发布 -> confirm 消息 "确定发布这篇文章吗？"
  // saveDraft/publishPost 未调用，仍在当前页
})

it('确认发布已有文章保存并发布后返回列表', async () => { /* confirm resolve -> saveDraft + publishPost 调用，跳转列表 */ })

it('确认发布新建文章先创建文章再保存发布', async () => {
  // /admin/posts/new 输入内容；confirm resolve；createPost('') 返回 {id:'new-1'}
  // 断言调用顺序 createPost -> saveDraft('new-1', ...) -> publishPost('new-1')，跳转 /admin/posts
})

it('新建文章保存草稿后再次保存不会重复创建文章', async () => {
  // 新建输入内容，点击保存草稿 -> createPost 1 次；再修改再点击保存草稿 -> createPost 仍 1 次，saveDraft 使用同一 id
})
```

`AdminPostsView.test.ts`（mock `../../api/admin`、`vue-router` 或使用 memory router + ElementPlus，mock `MarkdownImportDialog` 可 stub）新增用例：点击“新建文章”跳转到 `/admin/posts/new`，且 `createPost` 未被调用。

- [ ] **Step 2: 运行测试确认失败**

Run（`blog-web`）：`npm test -- src/pages/admin/PostEditorView.test.ts src/pages/admin/AdminPostsView.test.ts`
Expected: FAIL（路由/按钮不存在、仍调用 `createPost` 等）。

- [ ] **Step 3: 实现路由与页面逻辑**

- `router/index.ts`：
  - `RouteName` 增加 `'admin-post-new'`。
  - 在 `/admin/posts` 后、`/admin/posts/:id/edit` 前加入 `{ path: '/admin/posts/new', name: 'admin-post-new', component: AdminPostEditorView, meta: { title: '新建文章', admin: true } }`。
- `AdminPostsView.vue`：
  - `create()` 改为 `await router.push({ name: 'admin-post-new' })`；移除未使用的 `createPost` 导入；保留“导入 Markdown”行为。
- `PostEditorView.vue`：
  - 判断新建模式：`route.name === 'admin-post-new'`；新建时当前文章 id 为 `null`，不调用 `getDraft`，使用空白草稿对象初始化（`postId: ''`、标题/地址名/摘要/正文/标签为空、`featured: false`、`updatedAt: null`）。
  - 抽取 `saveDraftInternal()`：新建模式先 `createPost('')` 得到 id，再 `saveDraft(id, buildRequest())`；编辑模式直接 `saveDraft(postId, ...)`。成功后记录当前 id（新建保存后应更新为返回的 id，可通过 `router.replace({ name: 'admin-post-edit', params: { id } })` 或本地 id 状态；需保证再次保存不再 `createPost`，且刷新已保存的新文章可从编辑地址恢复）。失败向上抛出由调用方提示。
  - `save()` 调用 `saveDraftInternal()` 并更新 snapshot/dirty/提示。
  - `goBack()`：空白新建 -> 直接 `router.push({ name: 'admin-posts' })`；`!dirty` -> 直接返回；否则 `ElMessageBox.confirm('是否存草稿', '提示', { confirmButtonText: '存草稿', cancelButtonText: '不保存', distinguishCancelAndClose: true, type: 'warning' })`：
    - resolve（存草稿）：`saving` 期间防重复；调用 `saveDraftInternal()` 成功后返回列表；失败 `ElMessage.error` 且不跳转。
    - reject `'cancel'`（不保存）：直接返回列表。
    - reject `'close'`（关闭/ESC）：留在编辑器。
    - 上传中/saving 时忽略返回点击或按合理保护，避免与保存并发。
  - 顶部“返回列表”由 `<RouterLink>` 改为 `<button type="button" data-editor-back @click="goBack">`，保持原样式。
  - `publish()`：先 `ElMessageBox.confirm('确定发布这篇文章吗？', '发布确认', { confirmButtonText: '发布', cancelButtonText: '取消', type: 'warning' })`；取消/关闭直接 return；确认后 `if (saving || uploadingImages) return; saving = true;`；新建模式先创建文章；`saveDraftInternal`（注意避免重复 create）；`publishPost(currentId)`；成功更新状态、提示已发布、跳转文章列表；失败提示错误留在编辑器。
  - `onBeforeUnload` 保留（dirty 时阻止默认）。
- 注意 `draft.data.value` 模板在新建模式下需有初始值（空白草稿），否则编辑器不渲染；加载 watcher 只对真实 `getDraft` 结果或空白初始值执行一次，新建时不产生额外 API 请求。

- [ ] **Step 4: 运行测试确认通过**

Run（`blog-web`）：`npm test -- src/pages/admin/PostEditorView.test.ts src/pages/admin/AdminPostsView.test.ts`
Expected: PASS。

---

### Task 2: 文档更新与全量验证

**Files:**
- Modify: `docs/01-design.md`（后台新建文章/退出/发布确认行为说明）
- Modify: `docs/02-plan.md`（追加 2026-12-14 执行记录和测试结果）

- [ ] **Step 1: 更新文档**

在后台写作端/页面说明中记录：新建文章不预创建空文章、空白返回不保存不提示、有修改返回“是否存草稿”、发布前确认；在 `docs/02-plan.md` 追加执行记录。

- [ ] **Step 2: 运行全量验证**

Run（根目录）：`mvn test`
Expected: BUILD SUCCESS。

Run（`blog-web`）：`npm run typecheck`、`npm test`、`npm run build`
Expected: 全部通过，`git diff --check` 无输出。

- [ ] **Step 3: 不执行 git 提交**

全部功能完成后统一规划分批提交（包含标签管理、编辑器改动及之前所有未提交功能）。
