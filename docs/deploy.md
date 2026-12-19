# 博客部署指南（1Panel + Docker · 本地打包只传成品）

本文档说明如何把博客项目部署到服务器上。架构为前后端分离：

- **前端** `blog-web`（Vue 3 + Vite）→ 本地 `npm run build` 产出 `dist`，Nginx 托管
- **后端** `blog-api`（Spring Boot 4 + Java 22）→ 本地 `mvn package` 产出 jar，Docker 运行
- **数据库** MySQL 8（复用 1Panel 已安装的 MySQL 容器）

> 本方案的核心思路：**在本地完成编译打包，服务器上只放成品 + Dockerfile，不传源码、不需要 Maven/Node 环境。**

---

## 一、前置准备

1. 服务器已安装 **1Panel**，并在其中安装好 **MySQL 8**（容器版）。
2. 确认 1Panel MySQL 容器的**容器名**（本项目用 `blog-mysql8`）和**网络名**（默认 `1panel-network`）。
   - 可在 1Panel「容器」页面查看，或 SSH 执行 `docker ps` 与 `docker network ls`。
3. 本地已装好 **Java 22**（含 Maven）和 **Node 22**，能正常 `mvn` / `npm`。
4. 已准备好阿里云 OSS Bucket 和 RAM 子账号 AccessKey（配置方法见「五、填写环境变量」中的 OSS 说明）。

---

## 二、准备数据库

后端使用 Flyway 自动建表，你只需先创建数据库和账号：

1. 进入 1Panel「数据库」→「MySQL」，新建数据库 `blog`。
2. 新建一个数据库用户（如 `blog`），授权 `blog` 库的全部权限。
3. 记下数据库名、用户名、密码，稍后填入环境变量。

> 字符集建议 `utf8mb4`。表结构会在后端首次启动时由 Flyway 自动迁移，无需手动建表。

---

## 三、本地打包成品

### 1. 打包后端 jar

在项目根目录执行：

```bash
mvn -pl blog-api -am clean package -DskipTests
```

产物在 `blog-api/target/blog-api-0.0.1-SNAPSHOT.jar`（带版本号，Dockerfile 用通配符匹配，无需改名）。

### 2. 构建前端 dist

```bash
cd blog-web
npm install
npm run build
```

产物在 `blog-web/dist/` 目录。

---

## 四、上传到服务器

在服务器创建目录结构（例如 `/opt/blog`）：

```
/opt/blog/
├── docker-compose.yml          ← 上传
├── blog-api/
│   ├── Dockerfile              ← 上传
│   └── blog-api-*.jar          ← 上传本地打的 jar
└── blog-web/
    ├── Dockerfile              ← 上传
    ├── nginx.conf              ← 上传
    └── dist/                   ← 上传本地构建的 dist（整个目录）
```

**只需上传这些成品文件，`src/`、`pom.xml`、`package.json`、`node_modules/` 等源码一律不用传。**

---

## 五、填写环境变量

`docker-compose.yml` 中的 OSS 配置使用 `${BLOG_OSS_*}` 占位符读取环境变量。部署时可以用以下任意一种方式提供真实值（不要把真实密钥提交到 git）：

1. 直接编辑 `docker-compose.yml`，把 `${BLOG_OSS_*}` 占位符替换成真实值；
2. 在宿主机通过环境变量导出后再执行 `docker compose`；
3. 在与 `docker-compose.yml` 同目录放置 `.env` 文件（`docker compose` 会自动读取），示例（均为占位符，请替换成真实值，并把 `.env` 排除在 git 之外）：

```dotenv
BLOG_OSS_ENDPOINT=https://oss-cn-hangzhou.aliyuncs.com
BLOG_OSS_BUCKET=your-bucket-name
BLOG_OSS_ACCESS_KEY_ID=your-access-key-id
BLOG_OSS_ACCESS_KEY_SECRET=your-access-key-secret
BLOG_OSS_PUBLIC_BASE_URL=https://your-bucket-name.oss-cn-hangzhou.aliyuncs.com
BLOG_OSS_PREFIX=blog
BLOG_SITE_BASE_URL=https://your-domain.com
```

其他变量也可以按同样方式提供。变量说明：

| 变量 | 说明 | 示例 |
|---|---|---|
| `BLOG_DB_URL` | 数据库连接串，`blog-mysql8` 是 MySQL 容器名 | `jdbc:mysql://blog-mysql8:3306/blog?useUnicode=true&characterEncoding=UTF-8&useSSL=false&serverTimezone=Asia/Shanghai` |
| `BLOG_DB_USERNAME` | 数据库用户名 | `blog` |
| `BLOG_DB_PASSWORD` | 数据库密码 | 你的密码 |
| `BLOG_JWT_SECRET` | JWT 签名密钥（生产必换随机串） | 一串随机字符 |
| `SMTP_HOST/PORT/USERNAME/PASSWORD` | 邮件（注册验证码用），可选 | QQ 邮箱 SMTP |
| `BLOG_OSS_ENDPOINT` | OSS 服务端上传 endpoint，服务器在阿里云内网时可用内网 endpoint | `https://oss-cn-hangzhou.aliyuncs.com` |
| `BLOG_OSS_BUCKET` | 存放图片的 OSS Bucket 名称 | `my-blog-images` |
| `BLOG_OSS_ACCESS_KEY_ID` | RAM 子账号 AccessKey ID（必填，只放服务器环境变量） | 你的 AccessKey ID |
| `BLOG_OSS_ACCESS_KEY_SECRET` | RAM 子账号 AccessKey Secret（必填，只放服务器环境变量） | 你的 AccessKey Secret |
| `BLOG_OSS_PUBLIC_BASE_URL` | 浏览器访问图片的前缀，不能用 `/` 结尾；可用 Bucket 域名、自定义域名或 CDN 域名 | `https://my-blog-images.oss-cn-hangzhou.aliyuncs.com` |
| `BLOG_OSS_PREFIX` | object key 公共前缀，可选，默认 `blog` | `blog` |
| `BLOG_SITE_BASE_URL` | 站点对外根地址，用于 RSS、站点地图、robots 和文章分享链接；不能以 `/` 结尾，不能依赖请求 Host | `https://your-domain.com` |
| `BLOG_WEB_INDEX_TEMPLATE` | 构建后的 `index.html` 模板位置，可选；Compose 中默认挂载为 `/app/web-template/index.html` | `/app/web-template/index.html` |
| `BLOG_STATS_TIME_ZONE` | 阅读统计使用的站点时区，可选，默认 `Asia/Shanghai` | `Asia/Shanghai` |

> **重要**：`BLOG_JWT_SECRET` 必须换成你自己的随机长字符串，不要用开发环境的值。`BLOG_SITE_BASE_URL` 未配置时分发接口和分享页会返回 503；本地联调可用环境变量临时设置。`blog-web/dist` 会同时挂载给后端读取 `index.html` 分享模板，因此更新前端构建产物后需要同时让后端读取同版模板（重启/重建容器）。

### OSS 准备

1. 在阿里云 OSS 创建 Bucket，读写权限设置为**公共读**（允许匿名读取图片，不开放匿名写入和列举）。如果使用自定义域名或 CDN，`BLOG_OSS_PUBLIC_BASE_URL` 填对应域名，不要以 `/` 结尾。注意：把 Bucket 设为公共读只表示对象可以被匿名读取，**并不自动保证匿名 `ListObjects`（列举 Bucket 内容）被拒绝**；请检查 Bucket Policy 和阻止公共访问（Block Public Access）等权限设置，确认匿名列举请求会被拒绝，避免 Bucket 文件列表被公开。（可再用未签名请求访问 Bucket 根路径或带 `list-type=2` 的地址验证返回 403。）
2. 在 RAM 创建一个子账号，只授予目标 Bucket 的 `PutObject` 权限（最小权限），不要使用主账号 AccessKey。
3. 把子账号的 AccessKey ID / Secret 只填到服务器的 `docker-compose.yml` 环境变量或 1Panel 环境变量中，不要提交到 git，也不要放到前端代码里。`BLOG_OSS_ENDPOINT` 填服务端上传用的 endpoint，`BLOG_OSS_PUBLIC_BASE_URL` 填浏览器访问图片用的公网前缀。
4. 未配置 OSS 时博客其他页面仍可正常启动和访问，但上传图片会返回 500 并记录日志。
5. 图片直接保存在 OSS，object key 格式为 `<BLOG_OSS_PREFIX>/年/月/<UUID>.<扩展名>`，数据库只保存返回的 URL。现有 `docker-compose.yml` 中的 `blog-uploads` 卷仅保留占位、已不再被业务使用，备份数据库时不再需要备份服务器上的上传目录 `/app/uploads`。删除文章不会删除 OSS 中的图片。

---

## 六、构建并启动

在 `/opt/blog` 目录执行：

```bash
docker compose up -d --build
```

- 前端 Nginx 映射到宿主机 **8172** 端口 → 访问 `http://服务器IP:8172`
- 后端不暴露公网端口，仅通过前端 Nginx 反代 `/api` 访问

常用命令：

```bash
docker compose logs -f blog-api   # 查看后端日志
docker compose logs -f blog-web   # 查看前端日志
docker compose restart blog-api   # 重启后端
docker compose down               # 停止并移除容器
```

---

## 七、1Panel 内配置（可选，更图形化）

如果不想用命令行，也可以在 1Panel 里操作：

1. **构建镜像**：`1Panel` →「容器」→「编排」→「创建编排」，粘贴 `docker-compose.yml` 内容，点构建并启动。
2. **反向代理 / HTTPS**：`1Panel` →「网站」→「创建网站」→ 选择「反向代理」，把域名反代到 `127.0.0.1:8172`，并可在 1Panel 里一键申请 SSL 证书。

---

## 八、验证与排错

### 验证

```bash
# 在服务器上
curl http://localhost:8172/api/tags
curl -i http://localhost:8172/rss.xml
curl -i http://localhost:8172/sitemap.xml
curl -i http://localhost:8172/robots.txt
curl -s http://localhost:8172/posts/文章地址名 | head
```

应返回 JSON（可能是空数组或标签列表），而不是 404/502；`/rss.xml` 与 `/sitemap.xml` 返回可解析 XML，`/robots.txt` 返回纯文本并包含 `Sitemap:`，文章路径的原始 HTML 含标题、摘要和分享元数据。若分发路径返回 503，检查 `BLOG_SITE_BASE_URL` 是否配置。

### 常见问题

| 现象 | 原因 | 解决 |
|---|---|---|
| 后端启动报 `UnknownHostException: blog-mysql8` | MySQL 容器名或网络不对 | 核对 MySQL 容器名，改 `BLOG_DB_URL` 里的主机名；确认后端加入了 `1panel-network` |
| 后端启动报连接被拒 / 认证失败 | 数据库账号密码错 | 核对 `BLOG_DB_USERNAME` / `BLOG_DB_PASSWORD` |
| 后端启动报 `UnsupportedClassVersionError` | 本地 jar 用高版本 JDK 编译，运行镜像 JDK 版本低 | 确认本地打包用 Java 22，Dockerfile 用 `eclipse-temurin:22-jre-alpine` |
| 构建报 `COPY blog-api-*.jar` 找不到文件 | jar 没上传或放错目录 | 确认 jar 在 `blog-api/` 目录下，且文件名是 `blog-api-*.jar` |
| 前端页面 502 | 前端反代后端失败 | 确认 `blog-api` 容器已启动且健康，`nginx.conf` 里 `proxy_pass http://blog-api:8172` 正确 |
| 刷新页面 404 | history 路由未配置 fallback | 确认 `nginx.conf` 里有 `try_files $uri $uri/ /index.html` |
| 上传图片返回 500 | OSS 未配置、AccessKey 错误或 SDK 上传失败 | 查看 `docker compose logs blog-api` 中的错误日志；核对 `BLOG_OSS_*` 环境变量和 RAM 子账号 `PutObject` 权限 |
| 图片上传成功但页面无法显示 | Bucket 非公共读或 `BLOG_OSS_PUBLIC_BASE_URL` 填写错误 | 确认 Bucket 读写权限为公共读，`BLOG_OSS_PUBLIC_BASE_URL` 与 Bucket/自定义域名一致且结尾没有 `/` |
| 注册收不到验证码 | SMTP 未配或密码错 | 核对 SMTP 环境变量；QQ 邮箱需用「授权码」而非登录密码 |

---

## 九、后续更新

每次改代码后，重复「本地打包 → 上传成品 → 重建」：

```bash
# 1. 本地：后端改动就重新打 jar，前端改动就重新 build dist
mvn -pl blog-api -am clean package -DskipTests   # 后端
cd blog-web && npm run build                      # 前端

# 2. 上传新的 jar / dist 覆盖服务器上的对应文件

# 3. 服务器上重建对应服务
docker compose up -d --build blog-api    # 只更新后端
docker compose up -d --build blog-web    # 只更新前端
```
