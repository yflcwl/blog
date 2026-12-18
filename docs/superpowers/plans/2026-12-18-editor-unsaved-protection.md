# 编辑器未保存保护与保存快照修正 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 博客后台编辑器的所有站内切页和退出登录都保护未保存内容；保存/发布只确认实际提交的版本，不误把请求期间的新输入标成已保存，也不丢新输入。

**Architecture:** `PostEditorView` 在操作开始时抓取一次不可变的提交请求与快照，`dirty` 由当前快照与已保存快照比较得出；用 `onBeforeRouteLeave` 统一拦截站内导航，用一个小型共享守卫注册模块让 `AdminLayout` 的退出登录先确认再清空管理员令牌。后端接口与数据结构不变。

**Tech Stack:** Vue 3、TypeScript、Vue Router、Element Plus、Vitest、Pinia（测试）

**Spec:** `docs/superpowers/specs/2026-12-18-editor-unsaved-protection-design.md`

**Checklist:** `docs/05-feature-checklist.md` 01、02

## Global Constraints

- 仅修改 `blog-web` 前端与文档；不改后端接口、数据库结构或发布流程，不新增依赖。
- 工作区有大量用户预先存在的未提交改动；**不执行 `git add`、`git commit`、`reset`、`stash`、`clean`**，只修改本计划列出的文件；全部验证通过后由用户统一处理提交。
- 离开确认文案固定：标题 `提示`，消息 `是否存草稿`，按钮 `存草稿` / `不保存`，使用 `distinguishCancelAndClose: true`，关闭/ESC 留在页面。
- 发布确认保持现有文案：`确定发布这篇文章吗？`，按钮 `发布` / `取消`。
- 保存/发布成功的提示保持 `已保存草稿` / `已发布`；有更新输入留在编辑器时用 `ElMessage.warning`，文案固定为 `保存期间有新输入尚未保存`（离开存草稿）和 `已发布，但发布期间有新输入尚未保存`（发布）。
- 保存或图片上传进行中不发起新的离开流程，不弹确认、不重复保存/创建。
- 新建文章只在没有文章编号时才 `createPost('')`，首次保存失败继续尽力删除刚创建的文章并重置编号。
- 保留现有浅蓝主题、页面布局、按钮、图片上传、标签选择与接口兼容性。
- 验证在 `blog-web` 执行：`npm run typecheck`、`npm test`、`npm run build`；不声称未实际运行的检查通过。

## Review Focus

1. 保存或图片上传进行中切换路由/退出登录：必须留在当前页，不弹第二层确认，也不触发重复保存或重复创建（Task 2 测试）。
2. 离开确认框尚未关闭时再次触发导航/退出：不叠加第二个确认框，不并发保存（Task 2 测试）。
3. 浏览器后退（history 回退）而不只是程序调用 `router.push`：同样触发守卫，放弃离开后可到达上一页（Task 2 测试）。
4. 退出登录被关闭/取消或保存失败时，不能提前调用退出接口或清空管理员令牌；选存草稿时请求仍携带有效令牌，成功后才退出（Task 2 AdminLayout 测试）。
5. 新建文章离开时选存草稿，保存期间又输入新内容：原导航被拦下后地址还要同步到 `/admin/posts/{id}/edit`，表单输入保留，刷新不丢文章编号（Task 2 测试）。
6. 有未保存修改时 `beforeunload` 才阻止默认行为，无修改时不阻止（Task 2 测试）。

---

### Task 1: 提交快照与并发保存/发布修正（清单 02）

**Files:**
- Modify: `blog-web/src/pages/admin/PostEditorView.vue`
- Modify: `blog-web/src/pages/admin/PostEditorView.test.ts`

**Interfaces:**
- Consumes: 现有 `createPost(title: string): Promise<{ id: string }>`、`saveDraft(postId: string, draft: DraftRequest): Promise<DraftResponse>`、`publishPost(postId: string): Promise<void>`、`deletePost(postId: string): Promise<void>`、`getDraft`，以及现有 `ElMessage` / `ElMessageBox`。
- Produces（均只在 `PostEditorView.vue` 内部使用）：
  - `captureSubmission(): { request: DraftRequest; snapshot: string }`：同步抓取一次表单，返回请求体与同源快照字符串；
  - `saveDraftRequest(request: DraftRequest): Promise<string>`：仅在需要时创建文章再保存草稿，失败时对刚创建的文章做删除补偿；
  - `syncNewPostRoute(id: string): Promise<void>`：仅在 `route.name === 'admin-post-new'` 时把地址替换为 `admin-post-edit`；
  - `savedSnapshot` 只在成功提交后设为 `submission.snapshot`，`dirty` 由当前快照与 `savedSnapshot` 比较计算；
  - 固定提示文案：`保存期间有新输入尚未保存`、`已发布，但发布期间有新输入尚未保存`。

- [ ] **Step 1: 写失败的测试**

在 `PostEditorView.test.ts` 顶部加通用延迟 Promise 辅助：

```ts
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}
```

在现有 `describe('文章编辑器图片上传', ...)`（或新增同级 `describe('文章编辑器未保存保护', ...)`，复用同一套 mount/mock/beforeEach 设置）加入以下用例：

```ts
it('保存请求进行中继续输入时，只把实际提交的内容标记为已保存', async () => {
  const pending = deferred<never>()
  saveDraftMock.mockReturnValueOnce(pending.promise)
  const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('close')
  const w = await mountEditor('A')

  await actionButton(w, '保存草稿').trigger('click')
  await flushPromises()
  expect(saveDraftMock).toHaveBeenCalledWith('post-1', expect.objectContaining({ contentMd: 'A' }))

  await contentTextarea(w).setValue('B')
  pending.resolve({} as never)
  await flushPromises()
  expect(contentValue(w)).toBe('B')

  await w.find('[data-editor-back]').trigger('click')
  await flushPromises()
  expect(confirmSpy).toHaveBeenCalledTimes(1) // B 仍算未保存，必须弹确认

  // 关闭确认框留在编辑器后，再保存应提交 B
  await actionButton(w, '保存草稿').trigger('click')
  await flushPromises()
  expect(saveDraftMock).toHaveBeenLastCalledWith('post-1', expect.objectContaining({ contentMd: 'B' }))
})

it('新建文章首次保存请求进行中继续输入时，提交点击时的内容且不重复创建', async () => {
  const creating = deferred<{ id: string }>()
  createPostMock.mockReturnValueOnce(creating.promise)
  const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('close')
  const w = await mountNewEditor()
  await contentTextarea(w).setValue('A')

  await actionButton(w, '保存草稿').trigger('click')
  await w.vm.$nextTick()
  expect(createPostMock).toHaveBeenCalledTimes(1)

  await contentTextarea(w).setValue('B')
  creating.resolve({ id: 'new-1' })
  await flushPromises()
  expect(saveDraftMock).toHaveBeenCalledWith(
    'new-1',
    expect.objectContaining({ contentMd: 'A' }),
  )
  expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new-1/edit')

  await w.find('[data-editor-back]').trigger('click')
  await flushPromises()
  expect(confirmSpy).toHaveBeenCalledTimes(1)

  await actionButton(w, '保存草稿').trigger('click')
  await flushPromises()
  expect(createPostMock).toHaveBeenCalledTimes(1)
  expect(saveDraftMock).toHaveBeenLastCalledWith(
    'new-1',
    expect.objectContaining({ contentMd: 'B' }),
  )
})

it('返回确认选择存草稿时若保存期间继续输入则留在编辑器', async () => {
  const pending = deferred<never>()
  saveDraftMock.mockReturnValueOnce(pending.promise)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  const warningSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => undefined as never)
  const w = await mountEditor('初始内容')
  await contentTextarea(w).setValue('A')

  await w.find('[data-editor-back]').trigger('click')
  await flushPromises()
  expect(saveDraftMock).toHaveBeenCalledWith('post-1', expect.objectContaining({ contentMd: 'A' }))

  await contentTextarea(w).setValue('B')
  pending.resolve({} as never)
  await flushPromises()

  expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/post-1/edit')
  expect(contentValue(w)).toBe('B')
  expect(warningSpy).toHaveBeenCalledWith('保存期间有新输入尚未保存')
})

it('发布过程中继续输入时留在编辑器并提示新输入尚未保存', async () => {
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  const saving = deferred<never>()
  saveDraftMock.mockReturnValueOnce(saving.promise)
  const warningSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => undefined as never)
  const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
  const w = await mountNewEditor()
  await contentTextarea(w).setValue('A')

  await actionButton(w, '发布').trigger('click')
  await flushPromises()
  expect(saveDraftMock).toHaveBeenCalledWith('new-1', expect.objectContaining({ contentMd: 'A' }))

  await contentTextarea(w).setValue('B')
  saving.resolve({} as never)
  await flushPromises()

  expect(publishPostMock).toHaveBeenCalledWith('new-1')
  expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new-1/edit')
  expect(contentValue(w)).toBe('B')
  expect(warningSpy).toHaveBeenCalledWith('已发布，但发布期间有新输入尚未保存')
  expect(successSpy).not.toHaveBeenCalledWith('已发布')
})
```

- [ ] **Step 2: 运行测试确认失败**

Run（`blog-web`）：`npm test -- src/pages/admin/PostEditorView.test.ts`
Expected: 上述用例失败（当前实现保存完成时用当前表单重算快照，且发布/离开会直接跳走）。

- [ ] **Step 3: 实现提交快照与并发保护**

修改 `PostEditorView.vue`：

1. 把 `dirty` 从 `ref(false)` 改为由当前快照与 `savedSnapshot` 比较计算；删除专门监听表单重算 `dirty` 的 `watch`，保留加载草稿时写入表单并记录 `savedSnapshot.value = snapshot()` 的逻辑。
2. 新增 `captureSubmission()`：先同步取出标题、地址名、摘要、正文、标签数组副本、置顶状态，用同一份值生成 `request`（标签 `join(',')`）和 `snapshot`（`JSON.stringify([title, slug, excerpt, contentMd, tags, featured])`）。
3. 将原 `saveDraftInternal` 拆成 `saveDraftRequest(request: DraftRequest): Promise<string>`（只负责新建补偿与保存，不做路由替换）和 `syncNewPostRoute(id: string): Promise<void>`（仅当前是 `admin-post-new` 路由时 `router.replace({ name: 'admin-post-edit', params: { id } })`）。
4. `save()`：在发请求前抓取一次 `submission`；成功后只设 `savedSnapshot.value = submission.snapshot`，再 `syncNewPostRoute(id)` 与提示 `已保存草稿`；失败提示错误，不更新快照。
5. `goBack()`：前段确认流程保持不变；确认存草稿后抓取 `submission` 保存。成功后记录 `savedSnapshot = submission.snapshot`；若 `snapshot() !== submission.snapshot`，同步编辑地址（仅新建路由）并提示 `保存期间有新输入尚未保存` 后留在编辑器；否则跳转文章列表。保存失败留在编辑器并提示错误。
6. `publish()`：确认发布后抓取 `submission` 并保存；保存成功设 `savedSnapshot = submission.snapshot` 后调用 `publishPost(id)`。发布成功后若当前快照与提交快照不同，不再跳列表，而是同步编辑地址（仅新建路由）、提示 `已发布，但发布期间有新输入尚未保存` 并留在编辑器；没有新输入才提示 `已发布` 并跳文章列表。发布失败时保留已保存的草稿快照，新建文章同步编辑地址并提示错误。
7. 首次保存失败删除刚创建文章、重置 `currentId` 的补偿逻辑保留；再次保存仍可重新创建。

- [ ] **Step 4: 运行定向测试确认通过**

Run（`blog-web`）：`npm test -- src/pages/admin/PostEditorView.test.ts`
Expected: 新增用例与原有编辑器用例全部 PASS。

---

### Task 2: 统一站内离开保护与退出登录时序（清单 01）

**Files:**
- Create: `blog-web/src/composables/useLeaveGuard.ts`
- Modify: `blog-web/src/pages/admin/PostEditorView.vue`
- Modify: `blog-web/src/layouts/AdminLayout.vue`
- Modify: `blog-web/src/pages/admin/PostEditorView.test.ts`
- Create: `blog-web/src/layouts/AdminLayout.test.ts`

**Interfaces:**
- Consumes: Task 1 产生的 `captureSubmission`、`saveDraftRequest`、`syncNewPostRoute`、`savedSnapshot`、`snapshot()`、`dirty`；现有 `ElMessageBox.confirm`、`useAuthStore().logout()`、`router`。
- Produces:
  - `useLeaveGuard.ts`：
    - `export type LeaveGuard = () => Promise<boolean>`
    - `export function registerLeaveGuard(guard: LeaveGuard): () => void`（登记当前活动页面的离开检查函数，返回注销函数，只注销自己登记的函数）
    - `export async function runActiveLeaveGuard(): Promise<boolean>`（没有登记时返回 `true`，否则等待并返回已登记守卫的结果）
  - `PostEditorView` 内部 `LeaveDecision = { allow: boolean; syncNewPostRouteId?: string }`、`confirmLeave(): Promise<LeaveDecision>`、`onBeforeRouteLeave` 守卫、退出登录守卫登记；
  - `AdminLayout.logout()`：先 `await runActiveLeaveGuard()`，返回 `false` 直接 return；允许后才 `auth.logout()` 与跳转 `admin-login`。

- [ ] **Step 1: 写失败的测试**

**1.1 改造 `PostEditorView.test.ts` 的挂载方式**，让 `onBeforeRouteLeave` 有活动的路由记录：

```ts
import { defineComponent, h } from 'vue'
import { RouterView, createMemoryHistory, createRouter } from 'vue-router'

const RouterViewHost = defineComponent({
  setup() {
    return () => h(RouterView)
  },
})

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/posts', name: 'admin-posts', component: Stub },
      { path: '/admin/posts/new', name: 'admin-post-new', component: PostEditorView },
      { path: '/admin/posts/:id/edit', name: 'admin-post-edit', component: PostEditorView },
      { path: '/admin/tags', name: 'admin-tags', component: Stub },
    ],
  })
}

// mountAt 中改为挂载 RouterViewHost（其余 attachTo/global.plugins 不变）
const mounted = mount(RouterViewHost, {
  attachTo: document.body,
  global: { plugins: [ElementPlus, router] },
})
```

确保原有全部编辑器测试在此挂载方式下仍通过。

**1.2 新增路由离开与退出登录相关用例**：

```ts
it('有未保存内容时通过站内路由离开会确认，选择不保存后离开', async () => {
  const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('cancel')
  const w = await mountNewEditor()
  await contentTextarea(w).setValue('未保存内容')

  await activeRouter!.push('/admin/tags')
  await flushPromises()

  expect(confirmSpy).toHaveBeenCalledWith('是否存草稿', '提示', {
    confirmButtonText: '存草稿',
    cancelButtonText: '不保存',
    distinguishCancelAndClose: true,
    type: 'warning',
  })
  expect(activeRouter!.currentRoute.value.path).toBe('/admin/tags')
  expect(createPostMock).not.toHaveBeenCalled()
  expect(saveDraftMock).not.toHaveBeenCalled()
})

it('路由离开选择存草稿时保存后直接到达原目标，不在中途跳编辑地址', async () => {
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  const w = await mountNewEditor()
  await contentTextarea(w).setValue('要保存的内容')

  await activeRouter!.push('/admin/tags')
  await flushPromises()

  expect(createPostMock).toHaveBeenCalledTimes(1)
  expect(saveDraftMock).toHaveBeenCalledWith('new-1', expect.objectContaining({ contentMd: '要保存的内容' }))
  expect(activeRouter!.currentRoute.value.path).toBe('/admin/tags')
})

it('浏览器后退时保护未保存内容，选择不保存可回到上一页', async () => {
  const router = createTestRouter()
  activeRouter = router
  await router.push('/admin/posts')
  await router.push('/admin/posts/new')
  await router.isReady()
  const w = mount(RouterViewHost, {
    attachTo: document.body,
    global: { plugins: [ElementPlus, router] },
  })
  wrapper = w
  await flushPromises()
  await contentTextarea(w).setValue('后退前的内容')
  const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('cancel')

  router.back()
  await flushPromises()

  expect(confirmSpy).toHaveBeenCalledTimes(1)
  expect(router.currentRoute.value.path).toBe('/admin/posts')
})

it('离开确认未结束时再次导航不会重复弹窗', async () => {
  const pendingConfirm = deferred<never>()
  const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockReturnValue(pendingConfirm.promise as never)
  const w = await mountNewEditor()
  await contentTextarea(w).setValue('内容')

  const first = activeRouter!.push('/admin/tags')
  await flushPromises()
  expect(confirmSpy).toHaveBeenCalledTimes(1)

  const second = activeRouter!.push('/admin/posts')
  await flushPromises()
  expect(confirmSpy).toHaveBeenCalledTimes(1)

  pendingConfirm.reject('close')
  await Promise.allSettled([first, second])
  await flushPromises()
  expect(contentValue(w)).toBe('内容')
})

it('保存进行中切换路由被阻止且不弹离开确认', async () => {
  const pending = deferred<never>()
  saveDraftMock.mockReturnValueOnce(pending.promise)
  const confirmSpy = vi.spyOn(ElMessageBox, 'confirm')
  const w = await mountEditor('初始内容')
  await contentTextarea(w).setValue('保存中')
  await actionButton(w, '保存草稿').trigger('click')
  await w.vm.$nextTick()

  await activeRouter!.push('/admin/tags')
  await flushPromises()

  expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/post-1/edit')
  expect(confirmSpy).not.toHaveBeenCalled()

  pending.resolve({} as never)
  await flushPromises()
})

it('新建文章保存后地址替换与保存后再离开都不会重复弹窗', async () => {
  const confirmSpy = vi.spyOn(ElMessageBox, 'confirm')
  const w = await mountNewEditor()
  await contentTextarea(w).setValue('保存一次')

  await actionButton(w, '保存草稿').trigger('click')
  await flushPromises()
  expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new-1/edit')
  expect(confirmSpy).not.toHaveBeenCalled()

  await w.find('[data-editor-back]').trigger('click')
  await flushPromises()
  expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
  expect(confirmSpy).not.toHaveBeenCalled()
})

it('新建文章离开存草稿期间继续输入时留在编辑器并把地址同步为编辑页', async () => {
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  const pending = deferred<never>()
  saveDraftMock.mockReturnValueOnce(pending.promise)
  const w = await mountNewEditor()
  await contentTextarea(w).setValue('A')

  await activeRouter!.push('/admin/tags')
  await flushPromises()
  await contentTextarea(w).setValue('B')
  pending.resolve({} as never)
  await flushPromises()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await flushPromises()

  expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new-1/edit')
  expect(contentValue(w)).toBe('B')
})

it('有未保存修改时 beforeunload 阻止默认行为，无修改时不阻止', async () => {
  const w = await mountNewEditor()
  const cleanEvent = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(cleanEvent)
  expect(cleanEvent.defaultPrevented).toBe(false)

  await contentTextarea(w).setValue('未保存')
  const dirtyEvent = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(dirtyEvent)
  expect(dirtyEvent.defaultPrevented).toBe(true)
})
```

**1.3 新建 `blog-web/src/layouts/AdminLayout.test.ts`**，用真实 `PostEditorView` 作为 `RouterView` 子路由测试顶部导航和退出登录（mock `../../api/admin`、`../../api/adminTags`、`../../api/upload`、`../../api/auth`；使用 `setActivePinia(createPinia())` 和 `localStorage.setItem('blog.adminToken', 'admin-token')`）：

```ts
it('有未保存内容时点击顶部导航会先确认，关闭则留在编辑器', async () => {
  // 挂载 AdminLayout + router，当前路由 /admin/posts/new，带 Pinia 与 ElementPlus
  // 输入正文；ElMessageBox.confirm mockRejectedValue('close')
  // 点击文本为“标签”的 RouterLink
  // 断言 confirm 调用“是否存草稿/提示/存草稿/不保存”，路径仍为 /admin/posts/new，正文保留
})

it('退出登录关闭或取消时保留登录状态与输入', async () => {
  // 输入正文；confirm mockRejectedValue('close')
  // 点击“退出登录”按钮
  // 断言 logout API 未调用、localStorage 仍有 'blog.adminToken'、仍在 /admin/posts/new、正文保留
})

it('退出登录被放弃时直接退出并跳转登录页', async () => {
  // 输入正文；confirm mockRejectedValue('cancel')
  // 点击“退出登录”
  // 断言 createPost/saveDraft 未调用，logout 已调用，路径 /admin/login
})

it('退出登录选择存草稿时先带着有效令牌保存成功，再调用退出并跳转登录页', async () => {
  // 输入正文；confirm mockResolvedValue('confirm')
  // saveDraft mockImplementation 中断言 localStorage.getItem('blog.adminToken') === 'admin-token' 并返回 {}
  // 点击“退出登录”
  // 断言 createPost -> saveDraft -> logout 顺序，提示不再二次弹 confirm，路径 /admin/login
})

it('退出登录时保存失败不调用退出接口且保留输入和令牌', async () => {
  // saveDraft mockRejectedValue(new Error('保存失败'))；confirm mockResolvedValue('confirm')
  // 点击“退出登录”
  // 断言 ElMessage.error('保存失败')，logout 未调用，localStorage 令牌仍在，路径/正文保留
})

it('非编辑器页面退出登录不弹确认直接退出', async () => {
  // 初始路由 /admin/posts（Stub 组件），无离开守卫登记
  // 点击“退出登录”
  // 断言 confirm 未调用，logout 已调用，路径 /admin/login
})
```

- [ ] **Step 2: 运行测试确认失败**

Run（`blog-web`）：`npm test -- src/pages/admin/PostEditorView.test.ts src/layouts/AdminLayout.test.ts`
Expected: 新增用例失败（当前只有“返回列表”按钮有确认，站内路由/后退/退出登录无保护，退出登录还会先清令牌）。

- [ ] **Step 3: 实现共享守卫、路由离开确认与退出登录时序**

1. 新建 `blog-web/src/composables/useLeaveGuard.ts`：

```ts
export type LeaveGuard = () => Promise<boolean>

let activeGuard: LeaveGuard | null = null

export function registerLeaveGuard(guard: LeaveGuard): () => void {
  activeGuard = guard
  return () => {
    if (activeGuard === guard) {
      activeGuard = null
    }
  }
}

export async function runActiveLeaveGuard(): Promise<boolean> {
  if (!activeGuard) return true
  return activeGuard()
}
```

2. 修改 `PostEditorView.vue`：
   - 导入 `onBeforeRouteLeave` 与 `registerLeaveGuard`。
   - 设置模块内局部标志：`allowInternalReplace`（内部地址替换放行一次）、`skipNextLeaveCheck`（退出登录已确认后放行下次路由守卫一次）、`leaveCheckPending`（确认/保存流程防重入）。
   - `syncNewPostRoute(id)` 在 `router.replace` 前设 `allowInternalReplace = true`，`finally` 中重置为 `false`。
   - 实现 `confirmLeave(): Promise<LeaveDecision>`：
     - `leaveCheckPending` 或 `saving`/`uploadingImages` 为真：返回 `{ allow: false }`，不弹确认；
     - `dirty` 为假：返回 `{ allow: true }`；
     - 弹出与现有相同参数的三选确认框；`confirm` 后抓取一次 `captureSubmission()` 保存；成功且当前快照仍等于提交快照返回 `{ allow: true }`；保存期间有更新的输入时提示 `保存期间有新输入尚未保存`，返回 `{ allow: false, syncNewPostRouteId: id }`；保存失败提示原错误，返回 `{ allow: false }`；`cancel`（不保存）返回 `{ allow: true }`；`close`/ESC 返回 `{ allow: false }`。
   - 实现 `checkLeave()`：调用 `confirmLeave()`；不允许离开且带 `syncNewPostRouteId` 时，用 `window.setTimeout(() => { void syncNewPostRoute(id) }, 0)` 在本次离开导航结束后补做内部地址替换；返回是否允许。
   - `onBeforeRouteLeave(async () => ...)`：先消费 `allowInternalReplace` 或 `skipNextLeaveCheck` 放行一次；否则返回 `await checkLeave()`。
   - 挂载时 `const unregisterLeaveGuard = registerLeaveGuard(async () => { const allowed = await checkLeave(); if (allowed) skipNextLeaveCheck = true; return allowed })`；卸载时调用注销函数，并清理 `beforeunload` 与 textarea 监听。
   - `goBack()` 简化为：进行中直接 return；否则 `await router.push({ name: 'admin-posts' })`，确认/保存全部交给路由守卫，删除原来重复的确认与保存代码。
   - 保留 `onBeforeUnload`：`dirty.value` 为真时 `event.preventDefault()`。

3. 修改 `AdminLayout.vue` 的 `logout()`：

```ts
async function logout() {
  if (!(await runActiveLeaveGuard())) return
  await auth.logout()
  await router.replace({ name: 'admin-login' })
}
```

- [ ] **Step 4: 运行定向测试确认通过**

Run（`blog-web`）：`npm test -- src/pages/admin/PostEditorView.test.ts src/layouts/AdminLayout.test.ts`
Expected: 两个文件全部 PASS。

---

### Task 3: 文档同步与全量验证

**Files:**
- Modify: `docs/01-design.md`（第 7.7 节补充站内切页/后退/退出登录保护与提交快照规则）
- Modify: `docs/02-plan.md`（追加 2026-12-18 执行记录与测试结果）
- Modify: `docs/05-feature-checklist.md`（完成并验证后勾选 01、02）

- [ ] **Step 1: 更新文档**

在 `docs/01-design.md` 第 7.7 节记录：编辑器通过路由离开守卫保护顶部导航、返回列表、浏览器后退；退出登录先经过离开守卫再清空令牌；保存/发布抓取提交瞬间的快照，请求期间的新输入仍保持未保存，发布期间有新输入不跳离编辑器。在 `docs/02-plan.md` 追加本次执行记录与实际验证结果，并在 `docs/05-feature-checklist.md` 将 01、02 标记为已完成。

- [ ] **Step 2: 运行全量验证**

Run（`blog-web`）：
- `npm run typecheck` → 无类型错误
- `npm test` → 全部测试 PASS
- `npm run build` → 构建成功

Run（根目录）：`git diff --check` → 无输出（不执行 git 提交，保留工作区现有改动与新增文件）。
