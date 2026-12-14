# Markdown 导入弹窗拖拽上传与浅色遮罩 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Markdown 导入弹窗合并为单一拖拽/选择区域并支持移除已选文件，支持把 `.md` 文件直接拖到弹窗解析（可同时拖入图片），并将默认深灰遮罩改为浅色模糊遮罩。

**Architecture:** 在现有 `MarkdownImportDialog.vue` 内抽取统一的 Markdown 文件读取/清空函数，移除原顶部按钮行，改为一个支持拖拽和点击选择的 Markdown 区域（已选时显示文件名 + 删除，不再显示重复选择按钮）；扩展弹窗根节点 drop 处理区分 Markdown 与图片文件；通过 `el-dialog` 的 `modal-class` + 组件样式覆盖遮罩颜色。后端与导入 API 不变。

**Tech Stack:** Vue 3、TypeScript、Element Plus、Vitest。

**Spec:** `docs/superpowers/specs/2026-12-14-markdown-import-drop-zone-design.md`

## Global Constraints

- 只保留一个 Markdown 选择/拖拽区域（替换原顶部“选择 Markdown 文件”按钮行）；未选择时提示文案包含 `可以直接把 Markdown 文档拖到这里上传，也可以选择上传` 并提供“选择 Markdown 文件”按钮。
- 已选 Markdown 后在同一区域显示文件名和“删除”操作（`data-import-md-clear`）；点击删除清空文件名、解析内容、匹配、上传缓存和错误，恢复未选择状态；已选状态下不再显示重复的“选择 Markdown 文件”按钮。
- 支持拖入 `.md` / `.markdown` 文件解析；同批拖入的图片文件自动匹配新文档的本地图片引用；仅拖入图片走现有匹配逻辑；非 Markdown/图片忽略；上传中忽略拖放。
- 保留 `mdReadGeneration` 过期读取保护、上传缓存、确认导入/失败清理流程。
- 遮罩改为浅色半透明 + 模糊（不改变模态阻挡背景点击/关闭按钮行为，仍 `close-on-click-modal=false`）。
- 不新增依赖；不修改解析/上传接口；不执行 git add/commit/reset/stash/clean。
- 工作区有大量无关改动，只修改本任务文件。

## Review Focus

1. 拖入 Markdown 文件放在弹窗任意位置（根节点/拖拽区）：能解析标题和正文，旧匹配/上传缓存被清空，不调用后端直到确认导入（Task 1 测试）。
2. 同时拖入 Markdown + 同名本地图片：文档先解析，图片自动匹配；确认时图片只上传一次并替换路径（Task 1 测试）。
3. 拖入纯图片仍匹配本地图片（既有测试不回归）；拖入 txt/其他文件不改变状态、不调用接口、不抛出异常（Task 1 测试）。
4. 已选文件后显示单一选择区域（无重复“选择 Markdown 文件”按钮）+ 文件名 + 删除按钮；点击删除清空所有解析/匹配/缓存状态并恢复初始提示与选择按钮（Task 1 测试）。
5. 遮罩样式：`el-dialog` overlay 带 `markdown-import-overlay` 类且样式为浅色半透明模糊，不再默认深灰；快速连续选择/拖入旧读取不覆盖新结果（Task 1 测试/代码检查）。

---

### Task 1: 导入弹窗拖拽 Markdown 与浅色遮罩

**Files:**
- Modify: `blog-web/src/components/admin/MarkdownImportDialog.vue`
- Modify: `blog-web/src/components/admin/MarkdownImportDialog.test.ts`
- Modify: `docs/01-design.md`
- Modify: `docs/02-plan.md`

**Interfaces:**
- Consumes: 现有 `parseMarkdown`, `matchImageFiles`, `uploadImage`, `createPost`, `saveDraft`, `deletePost`；Element Plus `el-dialog` `modal-class` prop。
- Produces: 弹窗支持拖入 Markdown/图片；顶部 `data-import-md-drop` 提示区；遮罩 class `markdown-import-overlay`。

- [ ] **Step 1: 写失败的组件测试**

在 `MarkdownImportDialog.test.ts` 增加：

```ts
it('拖入 Markdown 文件到弹窗可直接解析', async () => {
  // mount dialog open；构造 File(['# 拖入标题\n\n正文'], 'drop.md', { type: 'text/markdown' })
  // 在 [data-import-md-drop] 或弹窗根节点派发 drop 事件，dataTransfer.files = [mdFile]，preventDefault 可断言
  // 断言页面出现「拖入标题」、正文/确认导入流程可执行，createPost 尚未调用
})

it('同时拖入 Markdown 和图片时自动匹配新文档的本地图片', async () => {
  // md = '![图](C:\\img\\pic.png)'; image File(['x'], 'pic.png', {type:'image/png'})
  // drop files [mdFile, image] -> 解析后列表显示 pic.png 已匹配；确认导入调用 uploadImage 一次并替换路径
})

it('拖入非 Markdown/非图片文件不改变状态也不报错', async () => {
  // 先不选 md，drop note.txt -> 仍无解析内容，无接口调用、无 alert 错误
})

it('弹窗遮罩带浅色样式类', async () => {
  // 打开弹窗后断言存在 .markdown-import-overlay（或 overlay 元素含该类）
})

it('已选 Markdown 后可点击删除清空状态并恢复选择入口', async () => {
  // 选择/拖入 md 后显示文件名和 [data-import-md-clear] 删除按钮；此时不显示重复的“选择 Markdown 文件”按钮
  // 点击删除后解析标题/图片列表消失、mdFileName 清空、重新显示提示文案和“选择 Markdown 文件”按钮
  // 图片匹配/上传缓存被清空（再次选同名文件需要重新匹配），无接口调用
})
```

保留既有全部弹窗测试；同时将提示文案断言加入基础渲染测试（包含“可以直接把 Markdown 文档拖到这里上传，也可以选择上传”和“选择 Markdown 文件”按钮）。

- [ ] **Step 2: 运行测试确认失败**

Run（`blog-web`）：`npm test -- src/components/admin/MarkdownImportDialog.test.ts`
Expected: FAIL（无 `data-import-md-drop` 提示区、拖入 Markdown 未解析、无遮罩 class）。

- [ ] **Step 3: 实现**

- `MarkdownImportDialog.vue` 模板：
  - 删除原顶部独立按钮行，改为唯一的 `data-import-md-drop` 虚线区域：
    - 未选择文件（`!parsed` / `!mdFileName`）：显示提示文案“可以直接把 Markdown 文档拖到这里上传，也可以选择上传”和“选择 Markdown 文件”按钮；
    - 已选择文件：显示文件名和“删除”按钮（`data-import-md-clear`，上传中禁用），不再渲染重复的“选择 Markdown 文件”按钮；隐藏 `data-import-md-input` 仍可保留用于选择，但触发按钮只在未选状态显示。
  - `el-dialog` 添加 `modal-class="markdown-import-overlay"`。
- 脚本：
  - 新增 `clearMarkdown()`：清空 `mdFileName`、`parsed`、`matches`、`uploadCache`、`error`，使在途读取失效（可复用/扩展现有 `reset()`），并清空 input value；点击删除按钮调用它。`reset()` 在关闭时同样重置。
  - `isMarkdownFile(file)`：文件名小写以 `.md`/`.markdown` 结尾或 `file.type === 'text/markdown'`。
  - 抽取 `loadMarkdownFile(file)` 统一处理 generation 校验、`file.text()`、`parseMarkdown`、`mdFileName`、清空 matches/uploadCache、错误重置和错误提示；`onMdChange` 复用它（不重复逻辑）。
  - `onDialogDrop(event)`：`if (uploading.value) return`；取 `files`；找第一个 Markdown 文件；若有则 `await loadMarkdownFile(mdFile)` 后把同批图片 `applyImageFiles(images)`；若没有 Markdown 文件则只 `applyImageFiles(files)`。忽略其他文件类型。
  - 注意 `applyImageFiles` 对 `parsed.value` 为空时不会处理，因此纯图片拖入未解析文档时保持无操作；拖入 Markdown+图片顺序先加载文档再匹配。
- 样式（组件非 scoped `<style>` 或通过全局 class）：
  ```css
  .markdown-import-overlay.el-overlay {
    background-color: rgba(255, 255, 255, 0.35);
    backdrop-filter: blur(4px);
  }
  ```
  确保遮罩仍是模态（不改为 `:modal="false"`）。
- 文档：`docs/01-design.md` 补充导入弹窗支持拖入 Markdown 与浅色遮罩；`docs/02-plan.md` 追加执行记录与测试结果。

- [ ] **Step 4: 运行测试确认通过**

Run（`blog-web`）：`npm test -- src/components/admin/MarkdownImportDialog.test.ts`、`npm run typecheck`、`npm test`、`npm run build`
Expected: 全部通过，`git diff --check` 无输出。

- [ ] **Step 5: 不执行 git 提交**

全部功能完成后统一分批提交。
