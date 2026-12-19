# 后台接口调用说明（检查点 1）

本文用于在不打开页面的情况下验证后端。后端启动方式：在项目根目录执行 `mvn -pl blog-api spring-boot:run`。

后台账号是 `user` 表中 `role = 'ADMIN'` 的账号（通过数据库迁移带入或手工插入创建），下文用 `你的密码` 表示。

## 1. 登录并取得令牌

```bash
curl -s -X POST http://localhost:8080/api/admin/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"你的密码"}'
```

返回的 `data.token` 是令牌。下面的命令都把它放在变量 `TOKEN` 中：

```bash
TOKEN=$(curl -s -X POST http://localhost:8080/api/admin/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"你的密码"}' | python -c "import sys,json;print(json.load(sys.stdin)['data']['token'])")
```

## 2. 写一篇并发布

```bash
# 新建文章，返回 data.id
curl -s -X POST http://localhost:8080/api/admin/posts \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"title":"第一篇"}'

# 保存工作副本，把 上一步返回的编号 填进地址
curl -s -X PUT http://localhost:8080/api/admin/posts/上一步返回的编号/draft \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"第一篇","slug":"first-post","excerpt":"摘要","contentMd":"# 标题\n\n正文","tags":"Java, 随笔","featured":false}'

# 发布
curl -s -X POST http://localhost:8080/api/admin/posts/上一步返回的编号/publish \
  -H "Authorization: Bearer $TOKEN"
```

保存工作副本后、发布之前，读者访问不到这篇文章。`featured` 为 `true` 时发布后置顶。

后台文章列表的 `state` 可选值为 `UNPUBLISHED`（未发布）、`PUBLISHED`（已发布且一致）和 `PUBLISHED_WITH_CHANGES`（已发布后修改）。不传或空白表示全部；其他值（含 `ALL`）返回 HTTP 400、业务错误码 1000。筛选先匹配全部文章再分页，返回的 `total` 是匹配条件的总数；状态判定覆盖标题、摘要、正文、置顶、有效地址名和无序标签（仅标签顺序不同不算修改）。

## 3. 查看

```bash
# 后台文章列表，每项的 state 是 UNPUBLISHED、PUBLISHED 或 PUBLISHED_WITH_CHANGES
curl -s "http://localhost:8080/api/admin/posts?page=1&size=10" -H "Authorization: Bearer $TOKEN"

# 按状态先筛选再分页（可选 state；按“全部”查询时不传该参数）
curl -s "http://localhost:8080/api/admin/posts?page=1&size=10&state=UNPUBLISHED" -H "Authorization: Bearer $TOKEN"

# 读取工作副本
curl -s http://localhost:8080/api/admin/posts/文章编号/draft -H "Authorization: Bearer $TOKEN"

# 以下接口不需要登录
curl -s http://localhost:8080/api/posts
curl -s "http://localhost:8080/api/posts?tag=Java"
curl -s http://localhost:8080/api/posts/first-post
curl -s http://localhost:8080/api/archive
curl -s http://localhost:8080/api/tags
curl -s "http://localhost:8080/api/search?q=标题"
curl -s http://localhost:8080/api/site
curl -s http://localhost:8080/api/posts/文章编号/comments
```

点赞和发表评论需要读者登录，请求头带读者令牌：

```bash
curl -s -X POST http://localhost:8080/api/posts/文章编号/like -H "Authorization: Bearer $READER_TOKEN"
curl -s http://localhost:8080/api/posts/文章编号/like -H "Authorization: Bearer $READER_TOKEN"
curl -s -X POST http://localhost:8080/api/posts/文章编号/comments \
  -H "Authorization: Bearer $READER_TOKEN" -H "Content-Type: application/json" -d '{"content":"评论内容"}'
```

- `GET /api/posts/{id}/like` 只读当前读者对文章的点赞状态，需要读者令牌（未登录 401/2000，管理员令牌 403/2003），返回示例 `{"liked":true,"likes":3}`；`POST /api/posts/{id}/like` 仍为切换语义。文章不存在、未发布或已逻辑删除时两个接口都返回 404/3000（“文章不存在”）；个人响应带 `Cache-Control: private, no-store` 和 `Vary: Authorization`，禁止共享缓存。
- `GET /api/posts/{id}/comments` 查询前会校验文章公开性：不存在、未发布或已逻辑删除都返回 404/3000（“文章不存在”），历史评论记录保留不清理；正常文章按 `createdAt` 从旧到新返回。发表评论同样校验文章公开性。评论对象作者字段是 `nickname`（用户当前昵称；修改昵称后历史评论也按新昵称返回）。
- `GET /api/search?q=关键词` 匹配已发布未删除文章的标题、摘要、已发布正文 `content_md` 或标签名；草稿表和未发布修改不参与匹配，不返回正文内容；空白或超过 50 字的关键词返回空列表，最多返回 20 条，按发布时间倒序。

读者登录与注册（验证码通过邮件发送）：

```bash
curl -s -X POST http://localhost:8080/api/auth/register/send-code -H "Content-Type: application/json" -d '{"email":"you@example.com"}'
curl -s -X POST http://localhost:8080/api/auth/register -H "Content-Type: application/json" -d '{"username":"你的用户名","nickname":"你的昵称","email":"you@example.com","code":"验证码","password":"密码"}'
curl -s -X POST http://localhost:8080/api/auth/login -H "Content-Type: application/json" -d '{"account":"用户名或邮箱","password":"密码"}'
```

- `username` 只用于登录且唯一；`nickname` 注册时必填，去首尾空白后长度 1～50，不要求唯一。
- 读者登录响应的 `data` 包含 `{ "token": "...", "username": "...", "email": "...", "nickname": "..." }`。
- 修改当前读者昵称（需要读者令牌；管理员令牌返回 403，未登录返回 401）：

```bash
curl -s -X PUT http://localhost:8080/api/auth/nickname \
  -H "Authorization: Bearer $READER_TOKEN" -H "Content-Type: application/json" \
  -d '{"nickname":"新昵称"}'
```

成功返回 `{"code":0,"message":"ok","data":{"nickname":"新昵称"}}`；昵称为空或超过 50 字符返回 400（业务错误码 1000）。

## 4. 上传图片到 OSS

上传接口需要后台管理员令牌，请求类型为 `multipart/form-data`，文件字段名为 `file`：

```bash
curl -s -X POST http://localhost:8172/api/admin/uploads \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@/path/to/photo.png"
```

成功时返回图片的 OSS 公网地址（`data.url`），正文中直接使用该地址：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "url": "https://example-bucket.oss-cn-hangzhou.aliyuncs.com/blog/2026/12/6f1c2d3e-4a5b-6c7d-8e9f-0a1b2c3d4e5f.png"
  }
}
```

- 只允许 jpg（jpeg 统一存为 jpg）、png、gif、webp，单张不超过 5 MB，并且会校验文件头是否为对应图片格式。
- object key 格式为 `<BLOG_OSS_PREFIX>/年/月/<UUID>.<扩展名>`，`BLOG_OSS_PREFIX` 默认为 `blog`。数据库只保存返回的 URL，不保存图片二进制或原文件名。
- 使用前需要在服务端配置 OSS 环境变量（见 `docs/deploy.md`），Bucket 需允许公开读取。

上传失败时的返回：

| HTTP 状态 | 业务错误码 | 场景与 `message` |
|---|---|---|
| 400 | 1000（`PARAM_INVALID`） | 缺少文件或空文件：`请选择图片`；格式不允许：`只支持 jpg、png、gif、webp 格式`；文件内容与格式不符：`图片内容无效`；超过 5 MB（含 multipart 超限）：`图片不能超过 5 MB` |
| 401 | 2000（`UNAUTHENTICATED`） | 未登录或令牌无效：`未登录` |
| 403 | 2003（`FORBIDDEN`） | 读者令牌访问后台接口：`没有权限` |
| 500 | 5000（`INTERNAL_ERROR`） | OSS 未配置或 OSS SDK 调用失败：`服务端错误`，具体原因只写入后端日志，不在响应中返回 |

### 4.1 Markdown 导入流程（前端）

后台文章列表的“导入 Markdown”在浏览器本地完成解析，没有单独的后端导入接口。用户确认导入后依次调用以下现有接口：

1. 对匹配到的本地图片逐张调用 `POST /api/admin/uploads`，用返回的 `data.url` 替换正文中的本地图片引用（同名文件只上传一次）。
2. 调用 `POST /api/admin/posts`（请求体 `{"title":""}`）创建文章，取得 `data.id`。
3. 调用 `PUT /api/admin/posts/{id}/draft` 保存草稿：`title` 为解析出的标题，`slug`、`excerpt`、`tags` 为空，`featured` 为 `false`，`contentMd` 为已替换图片地址的正文。
4. 跳转到 `/admin/posts/{id}/edit` 由用户检查和发布，不自动发布。若保存草稿失败，前端尽力调用 `DELETE /api/admin/posts/{id}` 清理刚创建的空文章。

## 5. 删除文章与退出

```bash
curl -s -X DELETE http://localhost:8080/api/admin/posts/文章编号 -H "Authorization: Bearer $TOKEN"
curl -s -X POST http://localhost:8080/api/admin/auth/logout -H "Authorization: Bearer $TOKEN"
```

退出后同一个令牌不能再使用。

## 6. 错误时的返回

所有接口出错时的格式相同：`{"code": 错误码, "message": "说明", "data": null}`，同时 HTTP 状态码表示错误类型。

| HTTP 状态 | 含义 |
|---|---|
| 400 | 参数不合法 |
| 401 | 未登录，或用户名、密码错误 |
| 403 | 没有权限，例如读者令牌访问后台接口 |
| 404 | 文章或接口地址不存在 |
| 405 | 请求方法不支持 |
| 409 | 冲突，例如用户名、邮箱已存在，或文章地址名已被使用 |
| 415 | 不支持的请求内容类型 |
| 429 | 登录失败次数过多 |
| 500 | 服务端错误，详细信息看后端日志 |

## 7. 后台标签管理

以下接口都需要后台管理员令牌；未登录返回 401（业务错误码 2000），读者令牌返回 403（业务错误码 2003）。

### 7.1 查看全部标签

```bash
curl -s http://localhost:8080/api/admin/tags -H "Authorization: Bearer $TOKEN"
```

返回全部标签，包括还没有已发布文章的标签。`count` 只统计已发布且未删除的文章；按标签编号倒序（新增的标签排在最前面）：

```json
{
  "code": 0,
  "message": "ok",
  "data": [
    { "id": "1844674407370955161", "name": "Java", "count": 3 },
    { "id": "1844674407370955162", "name": "新标签", "count": 0 }
  ]
}
```

公开接口 `GET /api/tags` 行为不变，只返回有已发布文章的标签。后台编辑器的标签选项使用本接口，因此文章数为 0 的标签也能选择。

### 7.2 新建标签

```bash
curl -s -X POST http://localhost:8080/api/admin/tags \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"Java"}'
```

成功返回新标签的编号（`data.id` 为字符串）：

```json
{ "code": 0, "message": "ok", "data": { "id": "1844674407370955161" } }
```

### 7.3 修改标签名称

```bash
curl -s -X PUT http://localhost:8080/api/admin/tags/标签编号 \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"Java 开发"}'
```

成功时 `data` 为 `null`。改名会更新 `tag.name`（`post_tag` 通过标签编号关联，无需改动），并同步包含该标签的草稿的 `post_draft.tags`（不含该标签的草稿不做改动）：按英文/中文逗号解析标签文本、去掉首尾空格、忽略大小写匹配旧名称并替换为新名称、去重后以 `, ` 重新拼接；只更新标签文本有变化的草稿，不改变其他字段。已发布文章通过关联读取新名称。

### 7.4 删除标签

```bash
curl -s -X DELETE http://localhost:8080/api/admin/tags/标签编号 \
  -H "Authorization: Bearer $TOKEN"
```

成功时 `data` 为 `null`。删除会移除该标签的 `post_tag` 关联和 `tag` 行，并从包含该标签的草稿的 `post_draft.tags` 中移除该标签名（同样忽略大小写、去重后以 `, ` 拼接；不含该标签的草稿不做改动）；文章本身保留，其他标签不受影响。删除后公开接口和文章详情不再显示该标签。

### 7.5 校验与错误

标签名去掉首尾空格后不能为空且不超过 50 字，新建或改名与现有标签重名（忽略大小写）时拒绝。

| HTTP 状态 | 业务错误码 | 场景与 `message` |
|---|---|---|
| 400 | 1000（`PARAM_INVALID`） | 名称为空或全是空白：`请输入标签名称`；超过 50 字：`标签名称不能超过 50 字`；请求体不是合法 JSON：通用参数错误（`参数不合法`） |
| 401 | 2000（`UNAUTHENTICATED`） | 未登录或令牌无效：`未登录` |
| 403 | 2003（`FORBIDDEN`） | 读者令牌访问后台接口：`没有权限` |
| 404 | 3000（`NOT_FOUND`） | 标签不存在或编号格式非法：`标签不存在` |
| 409 | 4000（`CONFLICT`） | 新建或改名重名：`标签已存在` |

## 8. 知识专栏

专栏用于把已发布文章按学习顺序编排，不复制正文，同一篇文章可以出现在多个专栏中；原标签和文章地址不变。

### 8.1 公开接口

```bash
curl -s http://localhost:8080/api/series
curl -s http://localhost:8080/api/series/java-concurrency
```

- `GET /api/series` 返回公开且可读章节数大于 0 的专栏摘要数组，按 `sort_order ASC, id ASC` 排序：`{ "id": "…", "name": "Java 并发", "slug": "java-concurrency", "intro": "…", "chapterCount": 2 }`。
- `GET /api/series/{slug}` 返回 `{ "name", "slug", "intro", "chapterCount", "chapters": [{ "id", "slug", "title" }] }`；章节只包含已发布且未逻辑删除的文章，按专栏编排顺序返回，标题和地址名只读发布版本。
- 隐藏、不存在或没有可读章节的专栏返回 HTTP 404、业务错误码 3000，`message` 为 `专栏不存在`。

### 8.2 后台接口

以下接口均需后台管理员令牌（读者令牌返回 403）。

```bash
# 分页列表，包含隐藏专栏
curl -s "http://localhost:8080/api/admin/series?page=1&size=10" -H "Authorization: Bearer $TOKEN"

# 编辑回填
curl -s http://localhost:8080/api/admin/series/专栏编号 -H "Authorization: Bearer $TOKEN"

# 新建（默认隐藏）
curl -s -X POST http://localhost:8080/api/admin/series \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"Java 并发","slug":"java-concurrency","intro":"按顺序理解并发基础","visible":false,"sortOrder":10,"postIds":["103","101","102"]}'

# 全量更新；postIds 为 null 时保留现有章节（用于隐藏而不覆盖章节）
curl -s -X PUT http://localhost:8080/api/admin/series/专栏编号 \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"Java 并发","slug":"java-concurrency","intro":"按顺序理解并发基础","visible":true,"sortOrder":10,"postIds":["103","101","102"]}'
```

- `GET /api/admin/series` 返回 `PageResult`，每项包含 `id`、`name`、`slug`、`intro`、`visible`、`sortOrder`、`chapterCount`（总关联数）和 `readableCount`（当前可读数），按 `sort_order ASC, id ASC` 排序。
- `GET /api/admin/series/{id}` 返回 `{ "id", "name", "slug", "intro", "visible", "sortOrder", "postIds": [...], "chapters": [{ "id", "title", "slug", "state", "readable" }] }`。`chapters` 与 `postIds` 均按章节顺序排列；`state` 为 `UNPUBLISHED`、`PUBLISHED`、`PUBLISHED_WITH_CHANGES`、`DELETED`（逻辑删除）或 `MISSING`（文章记录不存在）；失效章节 `readable` 为 `false`，标题规则与后台文章列表一致。
- `POST /api/admin/series` 返回 `{ "id": "…" }`，省略 `visible` 时默认隐藏；创建后 `slug` 固定不可修改。`PUT /api/admin/series/{id}` 返回 `data: null`；`postIds` 为 `null` 时保留现有章节，传入数组时按数组顺序整体替换。`visible=true` 时至少需要一章已发布可读文章；空隐藏专栏允许保存。新加入不存在或已逻辑删除文章、重复章节 ID、非法 slug 或重复 slug 会被拒绝；历史已关联但后来失效的文章允许保留或移出。
- 校验错误：`name`、`slug` 去首尾空白后必填，`name` 最长 100 字，`slug` 最长 120 字且仅允许小写字母、数字和单连字符分段，`intro` 最长 500 字；参数错误返回 400/1000，重复 `slug` 返回 409/4000（`专栏地址名已存在`），专栏不存在返回 404/3000（`专栏不存在`）。

## 9. 评论可见性与后台管理

- 公开展示：`GET /api/posts/{id}/comments` 仍先校验文章公开性，并且只返回 `visible = true` 的评论；发表评论默认 `visible=true`。历史评论升级后默认可见，隐藏评论不删除记录。
- 后台接口均需管理员令牌（读者令牌 403、未登录 401）：

```bash
# 分页查询评论；postId、visible 均可选
curl -s "http://localhost:8080/api/admin/comments?page=1&size=10&postId=文章编号&visible=false" -H "Authorization: Bearer $TOKEN"

# 按目标状态隐藏或恢复评论
curl -s -X PUT http://localhost:8080/api/admin/comments/评论编号/visibility \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"visible":false}'
```

- `GET /api/admin/comments` 返回 `PageResult`，按 `created_at DESC, id DESC` 排序，先过滤再分页。每项字段：`{ "id", "postId", "postTitle", "postSlug", "nickname", "content", "createdAt", "visible", "postReadable" }`。`postReadable` 仅当关联文章已发布且未逻辑删除时为 `true`，此时才返回 `postSlug`；文章失效时 `postReadable=false`、`postSlug=null`，避免生成失效链接。`postId` 非数字或 `visible` 非布尔返回 400/1000。
- `PUT /api/admin/comments/{id}/visibility` 接收 `{"visible":true|false}`，重复请求结果一致，成功 `data:null`；评论不存在或编号非法返回 404/3000（`评论不存在`），`visible` 缺失返回 400/1000。恢复评论不会让失效文章重新可读。

## 10. 阅读统计与后台看板

```bash
# 文章正文成功展示且页面可见后上报；visitorId 为随机浏览器标识
curl -s -X POST http://localhost:8080/api/posts/文章编号/views \
  -H "Content-Type: application/json" -d '{"visitorId":"随机浏览器标识"}'

# 后台阅读看板（管理员令牌）
curl -s http://localhost:8080/api/admin/dashboard -H "Authorization: Bearer $TOKEN"
```

- `POST /api/posts/{id}/views` 无需登录；`visitorId` 仅作为匿名统计标识，格式为 16～64 位字母、数字、下划线或连字符（非法返回 400/1000）；文章不存在、未发布或已逻辑删除返回 404/3000。返回 `data: {"counted":true|false}`。
- 同一文章 + 同一 `visitorId` 距上次成功计数不足 30 分钟不重复计数，恰好 30 分钟可再计；被忽略请求不延长窗口。统计日期按 `blog.stats.time-zone`（默认 `Asia/Shanghai`）计算；去重与日汇总同事务，不记录 IP、账号或令牌。
- `GET /api/admin/dashboard` 返回：

```json
{
  "startDate": "2026-12-13",
  "todayCount": 2,
  "sevenDayCount": 6,
  "days": [
    { "date": "2026-12-13", "count": 0, "collected": true }
  ],
  "topPosts": [
    { "id": "…", "slug": "…", "title": "…", "count": 3 }
  ]
}
```

- `startDate` 为日汇总最早有数据的日期（无数据时为站点时区今日）；`days` 固定为含今日的连续 7 个自然日，无数据补 0，`collected = date >= startDate`（统计启用前日期为未采集）。今日/近七日合计包含已删除文章的历史次数；`topPosts` 只统计近 7 日且当前仍公开的前 5 篇文章，按次数降序、文章 ID 升序。接口响应带 `Cache-Control: no-store`。

## 11. RSS、站点地图与分享页

后端分发端点（供 Nginx/Vite 将根路径映射到这些地址）：

| 对外路径 | 后端端点 | Content-Type |
|---|---|---|
| `GET /rss.xml` | `GET /api/distribution/rss.xml` | `application/rss+xml;charset=UTF-8` |
| `GET /sitemap.xml` | `GET /api/distribution/sitemap.xml` | `application/xml;charset=UTF-8` |
| `GET /robots.txt` | `GET /api/distribution/robots.txt` | `text/plain;charset=UTF-8` |
| `GET /posts/{slug}` | `GET /api/distribution/posts/{slug}` | `text/html;charset=UTF-8` |

- 站点根地址来自配置 `blog.distribution.base-url`（环境变量 `BLOG_SITE_BASE_URL`），不会读取请求 Host；未配置时以上端点返回 503。`/rss.xml` 输出 RSS 2.0，最近 20 篇公开文章按发布时间倒序，包含标题、摘要、绝对链接、稳定 GUID 与发布时间；`/sitemap.xml` 输出标准 `urlset`，包含 `/`、`/archive`、`/tags`、`/series`、`/about` 及全部公开文章规范链接，排除登录、后台、查询参数、草稿和已删除文章；`/robots.txt` 返回纯文本并引用站点地图。
- 文章分享页读取构建后的 `index.html` 模板（配置 `blog.distribution.template`，Compose 默认为 `/app/web-template/index.html`），保留 Vue 挂载节点与带哈希资源，注入唯一 `title`、`description`、`canonical`、`og:title`、`og:description`、`og:url`；只读发布版本，不存在/未发布/已删除返回 404，标题摘要按 HTML 上下文转义，canonical/og:url 为 `{baseUrl}/posts/{slug}` 并忽略查询参数。站内 SPA 切换时更新或清理上述元数据，避免残留上一篇文章信息。

## 12. 读者收藏与个人中心

所有接口都需要读者令牌（未登录 401/2000，管理员令牌 403/2003），用户身份取自令牌 subject，不接受请求中传入的用户编号；个人响应带 `Cache-Control: private, no-store` 和 `Vary: Authorization`。

```bash
# 查询当前读者对公开文章的收藏状态
curl -s http://localhost:8080/api/me/favorites/文章编号 -H "Authorization: Bearer $READER_TOKEN"

# 收藏（幂等）与取消收藏（幂等）
curl -s -X PUT http://localhost:8080/api/me/favorites/文章编号 -H "Authorization: Bearer $READER_TOKEN"
curl -s -X DELETE http://localhost:8080/api/me/favorites/文章编号 -H "Authorization: Bearer $READER_TOKEN"

# 我的收藏分页（只列当前仍公开可读的文章）
curl -s "http://localhost:8080/api/me/favorites?page=1&size=10" -H "Authorization: Bearer $READER_TOKEN"
```

- `GET /api/me/favorites/{postId}` 返回 `data: {"favorited":true|false}`；`PUT` 返回 `{"favorited":true}`，重复调用不产生第二条记录且不更新原收藏时间；`DELETE` 返回 `{"favorited":false}`，重复调用幂等且不影响其他读者，对已失效文章可清理当前读者的关联。
- `GET`/`PUT` 只对已发布且未逻辑删除的文章生效，不存在/未发布/已删除返回 404/3000（`文章不存在`）；`GET /api/me/favorites` 先过滤不可读文章再分页与计数，按收藏时间倒序、文章编号倒序稳定排序，返回 `PageResult<PostSummary>`，字段与公开文章列表一致（发布版标题、摘要、地址、标签），不改变文章点赞数。
