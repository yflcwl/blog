# Markdown 导入弹窗拖拽上传与遮罩样式设计

日期：2026-12-14
状态：已确认（2026-12-14）

## 1. 背景与目标

Markdown 导入弹窗目前只能点击按钮选择 `.md` 文件；对话框打开时使用 Element Plus 默认的深色遮罩，页面背景发灰，与站点浅色毛玻璃视觉不协调。

目标：

1. 弹窗中只保留一个 Markdown 选择区域，替换原来的顶部按钮行，不再出现两个重复的选择入口。未选择文件时显示拖拽区域和提示“可以直接把 Markdown 文档拖到这里上传，也可以选择上传”，并保留“选择 Markdown 文件”按钮。
2. 已选择或拖入 Markdown 文件后，在同一区域显示已选文件名，并提供“删除”操作（`data-import-md-clear`）清空已选文件、解析结果、图片匹配和上传缓存，恢复到未选择状态；已选状态下不再显示重复的“选择 Markdown 文件”按钮（可继续拖入新文件替换）。
3. 将 `.md` / `.markdown` 文件拖入弹窗任意位置时，直接读取并解析为文章草稿；允许同时拖入图片并与新文档的本地图片引用自动匹配。
4. 拖入图片文件仍按现有逻辑匹配本地图片；非 Markdown/图片文件忽略，不触发上传。
5. 将弹窗遮罩从默认深灰改为符合站点风格的浅色半透明模糊遮罩，仍保持模态遮罩效果（阻止误点背景）。
6. 保留重新选择 Markdown 的请求令牌保护、上传缓存、确认导入流程和已有测试行为。

## 2. 实现要点

- `MarkdownImportDialog.vue`：
  - 顶部替换为 `data-import-md-drop` 虚线拖拽区域，包含提示文字和“选择 Markdown 文件”按钮（`data-import-md-input` 隐藏 input 不变）。
  - 抽取 `isMarkdownFile(file)`（扩展名 `.md`/`.markdown` 或 MIME `text/markdown`）与统一的 `loadMarkdownFile(file)` 逻辑（含 `mdReadGeneration` 过期保护、错误处理、重置匹配/缓存）。
  - `onDialogDrop(event)`：取 `dataTransfer.files`；若有 Markdown 文件，先加载 Markdown（取第一个），再把同批图片文件用 `applyImageFiles` 匹配到新解析的引用；没有 Markdown 文件时仅处理图片。上传中忽略拖放。
  - `el-dialog` 增加 `modal-class="markdown-import-overlay"`；组件非 scoped 样式将该遮罩设为浅色半透明 + `backdrop-filter: blur(4px)`，不使用默认深灰。
- 测试 `MarkdownImportDialog.test.ts`：
  - 拖入 `.md` 到 `data-import-md-drop` / 弹窗根节点，标题/正文解析展示，确认导入仍正常。
  - 拖入 `.md` + 同名图片，文档解析且图片自动匹配。
  - 拖入非 Markdown/非图片文件不改变状态、不调用接口。
  - 遮罩带 `markdown-import-overlay` 类。
- 更新 `docs/01-design.md`/`docs/02-plan.md` 相关说明与执行记录。

## 3. 非目标

- 不支持拖入文件夹、zip 或多个 Markdown 同时导入（只取第一个 Markdown）。
- 不修改图片上传接口、解析规则或导入确认流程。
