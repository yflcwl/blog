# 后台接口调用说明（检查点 1）

本文用于在不打开页面的情况下验证后端。后端启动方式：在项目根目录执行 `mvn -pl blog-api spring-boot:run`。

后台账号和密码在 `blog-api/src/main/resources/application-dev.yml` 的 `blog.admin` 中，下文用 `你的密码` 表示。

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
  -d '{"title":"第一篇","slug":"first-post","excerpt":"摘要","contentMd":"# 标题\n\n正文","tags":"Java, 随笔","featured":false,"categoryId":"分类编号"}'

# 发布
curl -s -X POST http://localhost:8080/api/admin/posts/上一步返回的编号/publish \
  -H "Authorization: Bearer $TOKEN"
```

保存工作副本后、发布之前，读者访问不到这篇文章。`featured` 为 `true` 时发布后置顶，`categoryId` 可以不填。

## 3. 查看

```bash
# 后台文章列表，每项的 state 是 UNPUBLISHED、PUBLISHED 或 PUBLISHED_WITH_CHANGES
curl -s "http://localhost:8080/api/admin/posts?page=1&size=10" -H "Authorization: Bearer $TOKEN"

# 读取工作副本
curl -s http://localhost:8080/api/admin/posts/文章编号/draft -H "Authorization: Bearer $TOKEN"

# 以下接口不需要登录
curl -s http://localhost:8080/api/posts
curl -s "http://localhost:8080/api/posts?category=java"
curl -s "http://localhost:8080/api/posts?tag=Java"
curl -s http://localhost:8080/api/posts/first-post
curl -s http://localhost:8080/api/archive
curl -s http://localhost:8080/api/categories
curl -s http://localhost:8080/api/tags
curl -s "http://localhost:8080/api/search?q=标题"
curl -s http://localhost:8080/api/site
curl -s -X POST http://localhost:8080/api/posts/文章编号/like -H "Content-Type: application/json" -d '{"clientId":"any-id"}'
```

## 4. 分类

```bash
curl -s -X POST http://localhost:8080/api/admin/categories \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"name":"Java","slug":"java","sort":0}'
curl -s -X PUT http://localhost:8080/api/admin/categories/分类编号 \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"name":"Java 开发","slug":"java","sort":1}'
curl -s -X DELETE http://localhost:8080/api/admin/categories/分类编号 -H "Authorization: Bearer $TOKEN"
```

分类的地址名只能使用小写字母、数字和连字符。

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
| 404 | 文章或分类不存在 |
| 409 | 冲突，例如分类重名、地址名已被使用 |
| 429 | 登录失败次数过多 |
| 500 | 服务端错误，详细信息看后端日志 |
