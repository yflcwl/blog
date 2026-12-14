# Markdown 导入与图片上传设计

日期：2026-12-14
状态：已确认（2026-12-14）

## 1. 背景与目标

新建文章时可以直接上传 `.md` 文件，解析成文章草稿，并把文档里引用的本地图片一起上传、替换成可访问的地址。同时补上编辑器里的图片上传能力（点击按钮、粘贴、拖入图片）。

示例文档 `bolg-md/Java内存模型（JMM）.md` 的特点：

- 没有 front matter。
- 第一行是 `# Java内存模型（JMM）` 作为标题。
- 图片使用 Typora 本地绝对路径：
  `![image-20261214154202197](C:\Users\h\AppData\Roaming\Typora\typora-user-images\image-20261214154202197.png)`。
- 浏览器上传 md 时只能读取文本，无法直接读取本机 `C:\Users\...` 下的图片文件，所以图片需要用户一并选择。

目标：

1. 在后台文章列表提供“导入 Markdown”入口，解析 md 并创建草稿，随后进入编辑器由用户检查和发布。
2. 导入时检测文档里的本地图片引用，让用户选择/拖入对应图片，按文件名匹配，上传后替换为 OSS 上的公网地址。
3. 编辑器支持点击按钮、粘贴、拖拽上传图片，并在光标位置插入 Markdown 图片语法。
4. 后端图片存储通过可替换的存储接口完成，当前实现为阿里云 OSS，后续可以替换成其他存储方式。

## 2. 范围

### 2.1 本次要做

- 后端 `POST /api/admin/uploads` 上传接口。
- 可替换的图片存储接口 `ImageStorage`，当前实现为阿里云 OSS。
- 前端导入 Markdown 弹窗：选择 md、解析标题和正文、识别并匹配本地图片、上传替换、创建草稿并进入编辑器。
- 编辑器普通图片上传：按钮、粘贴、拖拽，插入 `![](OSS地址)`。
- 相关自动化测试和文档更新。

### 2.2 本次不做

- 不解析 YAML front matter；当前示例没有 front matter。若文档带 front matter，会作为正文保留。
- 不支持 zip 或整个文件夹导入（方案 C 已排除）。
- 不支持一次导入多个 md 文件。
- 不压缩图片，不提供删除已上传图片的功能，删除文章不删除 OSS 中的图片。
- 不新增图片表，不在数据库保存图片二进制或原文件名等元信息。
- 不实现本地磁盘或其他存储的具体实现；本次只留下接口和 OSS 实现。
- 不调整现有 Docker 的 `blog-uploads` 数据卷配置；它暂时不再使用，后续做本地存储时再决定去留。
- 不做自动保存（属于原计划阶段 10）。

## 3. 方案选择

### 3.1 导入交互：选择方案 A（导入弹窗）

考虑过三种方式：

- **方案 A（已选）**：选好 md 后先解析，弹窗列出检测到的本地图片；用户可一次多选或拖入图片，按文件名自动匹配，也可逐项手动指定；确认后上传并替换路径，创建草稿进入编辑器。
  - 优点：不会悄悄漏图，能处理 Typora 绝对路径，用户清楚哪些图片还没匹配。
  - 代价：多一个弹窗，前端状态和测试略多。
- 方案 B：一个多选框同时选 md 和图片，按文件名自动替换后直接导入。实现简单，但缺图、重名时用户看不到详情，容易导入出坏图。
- 方案 C：上传文件夹或 zip，按相对路径匹配。对 Typora 放在 `typora-user-images` 的绝对路径不合适，还要处理目录/zip，复杂度最高。

### 3.2 解析位置：在前端本地完成

- 选择 md 文件后由浏览器读取文本并在本地解析标题、正文和图片引用；后端只负责把图片上传到 OSS。
- 理由：解析逻辑与编辑器、导入弹窗同在前端，无需新增后端解析接口和依赖；替换后的 Markdown 通过现有 `createPost`、`saveDraft` 接口保存。
- 解析使用前端已有的 `markdown-it` token 流（不新增依赖）：标题识别基于 heading token，图片识别基于 image token，代码块/行内代码里的示例不会被当成真实图片或标题；引用式图片（`![alt][id]` + `[id]: path`）也支持识别并替换定义。
- 不用后端解析：增加一个仅做文本解析的接口收益不大，还会让前端多一次请求。

### 3.3 存储方案：接口 + OSS 实现（已选）

考虑过本地磁盘、MinIO 和 OSS：

- **OSS（已选）**：云厂商托管，不需要自己维护存储服务；图片由 OSS 直接提供访问，不占用博客服务器带宽和磁盘；对个人博客的图片量成本通常很低。
- **MinIO**：自建 S3 兼容存储，但只部署在同一台博客服务器上时，可靠性和本地磁盘差不多，反而多一个要维护、监控和备份的服务。
- **本地磁盘**：实现最简单，但和这台服务器绑定，后续要接 CDN 或换机器时需要迁移图片。

为了让以后换存储方式时不改上传业务代码，后端定义 `ImageStorage` 接口；本次只实现 `OssImageStorage`，以后新增 MinIO、本地磁盘等实现即可。

## 4. 图片存储与访问

### 4.1 可替换的存储接口

- 在 `blog-service` 中定义接口：

  ```java
  public interface ImageStorage {
      /** 保存图片，返回可直接访问的公网 URL。object key 和 URL 由具体存储实现生成。 */
      String store(byte[] content, String extension, String contentType);
  }
  ```

- 本次只提供 `OssImageStorage` 实现，使用阿里云 OSS Java SDK。
- `UploadService` 只依赖 `ImageStorage` 接口，负责校验图片并调用存储。以后新增 MinIO、本地磁盘或其他实现时，只需实现接口并切换配置。
- 配置中的 `blog.storage.type` 用于选择实现，当前只支持 `oss`。

### 4.2 OSS 配置

配置项通过环境变量提供，AccessKey 不写进前端，也不提交到仓库：

```yaml
blog:
  storage:
    type: oss
    oss:
      endpoint: ${BLOG_OSS_ENDPOINT:}
      bucket: ${BLOG_OSS_BUCKET:}
      access-key-id: ${BLOG_OSS_ACCESS_KEY_ID:}
      access-key-secret: ${BLOG_OSS_ACCESS_KEY_SECRET:}
      public-base-url: ${BLOG_OSS_PUBLIC_BASE_URL:}
      prefix: ${BLOG_OSS_PREFIX:blog}
```

- `endpoint`：服务端上传使用的 OSS endpoint，可以使用内网 endpoint 以节省流量。
- `bucket`：存放图片的 Bucket。
- `access-key-id` / `access-key-secret`：只放服务器环境变量或本地不纳入 git 的配置文件中。建议使用只授予目标 Bucket `PutObject` 权限的 RAM 子账号，不要使用主账号 AccessKey。
- `public-base-url`：浏览器访问图片使用的前缀，例如 `https://bucket.oss-cn-hangzhou.aliyuncs.com`，也可以配置自定义域名或 CDN 域名。不要以 `/` 结尾。
- `prefix`：object key 的公共前缀，默认 `blog`，避免和 Bucket 里的其他文件混在一起。

若 OSS 配置缺失，上传时应返回明确的服务器错误并写日志，不影响博客其他页面启动和访问。

### 4.3 存储规则

- **object key**：由 OSS 实现生成 `<prefix>/年/月/<随机 UUID>.<扩展名>`，例如 `blog/2026/12/6f1c...png`。
- **允许格式**：jpg、jpeg、png、gif、webp。单张不超过 5 MB。除扩展名外还校验文件头（魔数），不是合法图片内容时拒绝。`.jpeg` 统一存为 `.jpg`。
- **Content-Type 与缓存**：上传时按扩展名设置正确的 `Content-Type`，并设置较长的 `Cache-Control`（图片文件名带随机 UUID，可以长期缓存）。
- **访问权限**：Bucket 或上传对象需要允许公开读取，博客才能直接展示 OSS 地址；只开放读取，不开放列举、写入等权限给匿名用户。后续也可以在 OSS 前接 CDN。
- **数据库**：不新增图片表，不保存图片二进制，不保存原文件名、大小、上传时间等元信息。文章 `content_md` 直接保存完整 URL，例如 `![](https://bucket.oss-cn-hangzhou.aliyuncs.com/blog/2026/12/xxx.png)`；发布时 `content_html` 生成后也包含该地址。
- **上传接口**：`POST /api/admin/uploads`，`multipart/form-data`，字段名 `file`，需要后台管理员令牌（现有 `/api/admin/**` 规则自动覆盖）。成功返回 `{ "url": "https://.../blog/年/月/xxx.png" }`。
- **错误处理**：
  - 缺少文件、空文件、格式不允许、超过 5 MB：返回 400，业务错误码 `PARAM_INVALID`，消息说明具体原因。
  - 未登录/读者令牌：沿用现有 401/403。
  - 调整 Spring multipart 限制（单文件 5 MB，请求略大于 5 MB），并处理超限异常，避免落到 500。
  - OSS SDK 异常：记录日志，返回 `INTERNAL_ERROR`，不把 AccessKey、Bucket 内网地址等细节返回给前端。
- **备份与清理**：图片由 OSS 保存，不再需要备份服务器上传目录；删除文章不删除 OSS 中的图片，第一版无清理机制。

### 4.4 不再需要的本地图片访问配置

- 不再实现 `/uploads/**` 静态文件映射。
- 不需要修改 Vite 或 Nginx 代理图片请求；浏览器直接访问 OSS 地址。
- 现有 Docker 的 `blog-uploads` 数据卷和 `blog.upload.dir` 配置暂时保留但不再被业务使用，后续实现本地存储时再决定是否恢复使用。

## 5. 前端上传封装

- 扩展现有请求封装以支持 `FormData`：上传时不设置 `Content-Type: application/json`，由浏览器生成 multipart boundary；继续携带全局 `Authorization` 头，错误仍转换为 `ApiError`。
- 新增 `blog-web/src/api/upload.ts`，导出 `uploadImage(file: File): Promise<{ url: string }>`，调用 `POST /api/admin/uploads`。

## 6. 编辑器图片上传

入口仍为编辑器正文区域：

- **点击按钮**：编辑器工具栏增加“上传图片”按钮，触发隐藏的 `<input type="file" accept="image/*">`，可选择图片文件（支持多选时逐个上传，按顺序插入）。
- **粘贴**：在正文文本框粘贴时，如果剪贴板包含图片文件，阻止默认粘贴并上传图片；不含图片时保持原有文本粘贴行为。
- **拖拽**：拖入图片文件到编辑区时阻止浏览器默认打开文件行为并上传；非图片文件不触发上传。
- **插入规则**：上传成功后在当前光标位置插入 `![文件名或空 alt](上传后的地址)`，更新正文并把光标放到插入内容之后；上传期间显示上传中状态，失败时提示错误且不插入内容。
- **实现注意**：Element Plus 文本域需要拿到原生 textarea 的选区位置；在未聚焦或无法取得光标位置时追加到正文末尾。

## 7. Markdown 导入弹窗

### 7.1 入口

后台文章列表页标题旁增加“导入 Markdown”按钮，与“新建文章”并列。导入弹窗组件独立，解析/匹配逻辑抽成纯函数工具便于测试。

### 7.2 解析规则

选择 `.md` / `.markdown` 文件后在前端读取文本：

- **标题**：取第一个非空行，如果是 Markdown 一级标题（`# 标题`），则标题为去掉 `#` 后的文本，并从正文中移除这一行；如果没有一级标题，标题使用文件名去掉扩展名，正文保持原样。
- **正文**：去掉标题行后的剩余 Markdown，去掉开头多余空行。其余内容（包括代码块、引用、二级及以下标题）原样保留。
- **其他字段**：`slug`、`excerpt`、`tags` 为空，`featured` 为否。
- **图片引用识别**：基于 `markdown-it` token 流的 image token 识别行内图片 `![alt](target)`（支持 `target` 用尖括号包裹及可选 title）和引用式图片 `![alt][id]` + `[id]: target`。代码块、围栏代码和行内代码中的图片示例不参与识别。以下地址视为远程/已可用，不处理：
  - `http://`、`https://`、`//` 开头；
  - `data:` 开头。
  其余视为本地图片引用，包括 Windows 绝对路径（反斜杠）和相对路径；替换时引用式图片会同步替换其定义行的 target。
- **本地图片标识**：从引用路径提取文件名（basename），处理 `\`、`/`、`%20` 等 URL 编码、以及路径后的查询参数/锚点（如有）。按原始引用路径展示列表并去重。

### 7.3 匹配与替换

- 弹窗展示解析出的标题和本地图片列表，每项显示引用路径、目标文件名、匹配状态。
- 用户可以一次多选图片或直接拖入弹窗，按**文件名（不区分大小写）**自动匹配到同名目标；也可以在单行手动选择/替换图片。
- 一个匹配文件只上传一次，被多个相同文件名的引用共用结果。
- 没有匹配到图片的本地引用必须在确认前解决；存在未匹配项时确认按钮不可用并提示缺少哪些图片。未被任何引用使用的选中文件会被忽略。
- 远程图片、`data:`、已有可访问的 http(s) 地址保持原样。
- 确认后：
  1. 逐个上传已匹配的图片（同一文件复用上传结果），得到 OSS 公网地址；用上传地址替换正文中对应的本地图片路径（保留 alt 文本和已有 title）。
  2. 所有图片上传成功后，调用现有 `createPost('')` 创建文章，再调用 `saveDraft(id, { title, slug: '', excerpt: '', contentMd, tags: '', featured: false })` 保存草稿。
  3. 关闭弹窗并跳转到 `/admin/posts/{id}/edit` 编辑器页面，由用户检查后保存或发布。不自动发布。
- 失败处理：
  - 某张图片上传失败时停止后续上传，弹窗保留，显示失败原因；已成功的上传结果在本次弹窗会话内缓存，重试时不重复上传已成功的图片。
  - 创建文章或保存草稿失败时提示错误；如果文章已创建但保存失败，尽力调用 `deletePost(id)` 清理空文章。OSS 中的图片无法删除（第一版无删除接口），可能留下未引用文件，属于可接受代价。
  - 取消弹窗不会创建文章；确认前不会上传图片。
- 标题超过后端 200 字限制等校验错误直接展示后端返回的消息。

## 8. 涉及文件（预计）

后端：

- `blog-service/pom.xml`（阿里云 OSS Java SDK）
- `blog-service/.../storage/ImageStorage.java`
- `blog-service/.../storage/OssImageStorage.java`
- `blog-service/.../storage/StorageProperties.java`
- `blog-service/.../post/UploadService.java`（或跟随现有 service 子包结构）
- `blog-api/.../post/admin/AdminUploadController.java`（包名跟随现有结构）
- `blog-api/.../support/GlobalExceptionHandler.java`（multipart 超限/缺失处理）
- `blog-api/src/main/resources/application.yml`（multipart 限制和 `blog.storage.*` 配置）
- `blog-api/src/main/resources/application-dev.example.yml`（OSS 配置模板）
- 相关测试（用假的 `ImageStorage`，不连接真实 OSS）

前端：

- `blog-web/src/api/http.ts`（FormData 支持）、`src/api/upload.ts`
- `blog-web/src/utils/markdownImport.ts` 及测试
- `blog-web/src/components/admin/MarkdownImportDialog.vue` 及测试
- `blog-web/src/pages/admin/AdminPostsView.vue`（导入入口）
- `blog-web/src/pages/admin/PostEditorView.vue`（按钮/粘贴/拖拽上传）
- 相关组件测试

文档：更新 `docs/01-design.md`、`docs/02-plan.md`、`docs/03-api.md`、`docs/deploy.md`（OSS 环境变量和 Bucket 配置说明）。

## 9. 测试与验证

后端测试：

- 管理员上传合法图片成功：`UploadService` 校验后把内容、规范扩展名和 Content-Type 交给存储接口，接口返回的 OSS URL 原样响应。
- `OssImageStorage` 生成正确的 object key（`prefix/年/月/随机名.扩展名`）、Content-Type 和缓存头。
- 格式不允许、内容不是图片、空文件、超过 5 MB、缺少文件被拒绝并返回正确错误码，且不会调用存储接口。
- 未登录或读者令牌上传被拒绝。
- `OssImageStorage` 的 URL 拼接、object key 前缀和异常包装通过单元测试或 mock OSS 客户端验证，测试不连接真实 OSS。
- Controller 集成测试使用假的 `ImageStorage` Bean，验证接口响应和 401/403，不产生真实上传。

前端测试：

- 解析：首行一级标题提取并移除；无一级标题用文件名；本地图片识别（Windows 绝对路径、相对路径、远程地址忽略、去重）。
- 匹配：多选/拖入按文件名匹配；未匹配时不能确认；手动指定；同名复用上传结果。
- 导入流程：确认后上传并替换路径、创建文章、保存草稿、跳转编辑器；上传失败不创建文章；保存失败清理空文章。
- 编辑器上传：粘贴图片在光标处插入 Markdown；非图片粘贴不触发上传；上传失败不插入；按钮/拖拽调用上传接口。
- 上传 API 使用 FormData、携带令牌、正确解析响应与错误。
- `npm run typecheck`、`npm test`。

手工验证：

- 在编辑器用三种方式上传图片，图片上传到 OSS，预览和文章页都能显示 OSS 地址。
- 用示例 md 导入，选择 Typora 图片后路径被替换成 OSS 地址，进入编辑器可保存和发布。
- 确认 OSS Bucket 的公开读取权限、`public-base-url` 和服务器环境变量配置正确。

## 10. 待确认/已确认

- 已确认：选择方案 A（导入弹窗）。
- 已确认：图片存储通过 `ImageStorage` 接口解耦，当前使用阿里云 OSS；数据库只保存 OSS 公网 URL，不新增图片表。
- 已确认：后续可以新增其他存储实现，不影响上传业务代码。
- 默认决定：标题取首个 `#` 并移除该行；其他字段留空；导入后进入编辑器不自动发布。
- 默认决定：图片按文件名匹配，支持多选/拖入和逐项手动指定。
