# 个人博客 · 实施计划

状态：执行中
最后更新：2026-12-14
依据：`docs/01-design.md`（已确认）

## 0. 怎么使用这份计划

- 本计划覆盖设计文档第 11 节的全部 16 个阶段。阶段 1 到 11 的任务已经列到文件一级；阶段 12 到 16 只列出任务方向。
- 每个阶段开工前先做两件事：
  1. 安装该阶段用到的依赖，阅读安装后的类型定义和配置项，把真实的类名、方法名写进本文件对应的任务。
  2. 把该阶段每个任务的测试用例补写完整。
  原因：Spring Boot 4、Spring Security 7、vue-router 5、pinia 4、Testcontainers 2 的大版本较新，凭记忆写出的代码可能不成立。设计文档第 2.4 节对此有同样要求。
- 每个任务按“写一个会失败的测试，写实现让测试通过，提交”的顺序完成。
- 执行中发现设计需要调整时，先修改 `01-design.md` 和本文件，再改代码。
- 每个阶段结束时：运行全部测试，提交一次，汇报结果。

## 1. 全局约定

以下内容对所有任务生效，后文不再重复。

### 1.1 名称与坐标

| 项目 | 取值 |
|---|---|
| 项目目录 | `D:/JavaProject/blog` |
| groupId | `com.blog` |
| Java 包名 | `com.blog`，后面接模块名，例如 `com.blog.api`、`com.blog.service`、`com.blog.data`、`com.blog.common` |
| 父工程 | artifactId 为 `blog-parent`，继承 `spring-boot-starter-parent` 4.2.0 |
| Java 版本 | 22 |
| 后端端口 | 8080 |
| 前端开发服务器端口 | 5173，把 `/api` 转发到 8080 |

### 1.2 目录结构

```
D:/JavaProject/blog
├── pom.xml
├── .gitignore
├── blog-common/
│   └── src/main/java/com/blog/common/        统一返回值、错误码、业务异常
├── blog-data/
│   ├── src/main/java/com/blog/data/entity/   实体
│   ├── src/main/java/com/blog/data/mapper/   Mapper 接口
│   └── src/main/resources/
│       ├── db/migration/                     Flyway 迁移脚本
│       └── mapper/                           Mapper 的 XML 文件
├── blog-service/
│   └── src/main/java/com/blog/service/       业务逻辑，每个功能一个类
├── blog-api/
│   ├── src/main/java/com/blog/
│   │   ├── BlogApiApplication.java           启动类（放在根包，扫描全部模块）
│   │   ├── controller/                       接口
│   │   ├── config/                           MyBatis-Plus、上传目录等配置
│   │   └── security/                         安全配置、令牌处理
│   ├── src/main/resources/
│   │   ├── application.yml、application-dev.yml、application-prod.yml
│   │   └── static/                           前端构建产物，由 Maven 放入
│   └── src/test/java/com/blog/it/            集成测试（连接临时 MySQL）
└── blog-web/
    ├── index.html、package.json、vite.config.ts、uno.config.ts、tsconfig.json
    ├── scripts/prerender.mjs                 预渲染脚本
    └── src/
        ├── api/                              调用后端接口
        ├── components/                       可复用组件
        ├── composables/                      可复用逻辑
        ├── layouts/                          布局
        ├── pages/                            页面
        ├── router/                           路由
        ├── stores/                           Pinia 状态
        ├── styles/                           全局样式
        ├── types/                            类型定义
        └── main.ts
```

不写测试的任务除外，每个源文件旁边放一个同名测试文件：后端在 `src/test/java` 下的同一包中，前端为 `文件名.test.ts`。

### 1.3 接口约定

- 返回格式：`{ "code": 0, "message": "ok", "data": ... }`。
- 分页数据：`{ "list": [...], "page": 1, "size": 10, "total": 0 }`。每页默认 10 条，最大 100 条。
- 参数不合法时返回 HTTP 400，并带非 0 的 `code`。
- 资源不存在时返回 HTTP 404，并带非 0 的 `code`。
- 时间字段使用 ISO 8601 格式，例如 `2026-12-12T10:30:00+08:00`。

### 1.4 验证命令

| 范围 | 命令 |
|---|---|
| 后端全部测试 | 在项目根目录执行 `mvn test` |
| 后端单个测试类 | `mvn -pl blog-api test -Dtest=类名` |
| 启动后端 | `mvn -pl blog-api spring-boot:run` |
| 前端类型检查 | 在 `blog-web` 目录执行 `npm run typecheck` |
| 前端单元测试 | 在 `blog-web` 目录执行 `npm test` |
| 前端构建 | 在 `blog-web` 目录执行 `npm run build` |

## 2. 开工前的准备

已于 2026-12-12 完成：

1. 启动 Docker Desktop。集成测试和预渲染检查都要用到 Docker。
2. MySQL 容器名为 `mysql8`，版本 8.0.45，端口 3306。已创建数据库 `blog` 和同名账号，连接信息已写入 `application-dev.yml`。测试用的临时 MySQL 使用镜像 `mysql:8.0.45`。
3. groupId 和包名使用 `com.blog`。

## 3. 阶段任务

### 阶段 1：工程骨架

完成标准：后端能启动，`http://localhost:8080/actuator/health` 返回 `"status":"UP"`。

**任务 1.1 初始化仓库**
- 文件：`.gitignore`
- 做法：在项目根目录执行 `git init`。忽略 `target/`、`node_modules/`、`blog-web/dist/`、`.idea/`、`uploads/`、`.env`。
- 验证：`git status` 只显示 `.gitignore` 和 `docs/`。

**任务 1.2 父工程**
- 文件：`pom.xml`
- 做法：父工程继承 `spring-boot-starter-parent` 4.2.0，`java.version` 设为 22，声明四个后端模块（`blog-web` 不是 Maven 模块，阶段 11 由 `blog-api` 的构建调用它），在 `dependencyManagement` 中统一设计文档第 2.2 节的依赖版本和四个后端模块的版本。
- 验证：`mvn -q validate` 无报错。

**任务 1.3 统一返回值、错误码、业务异常**
- 文件：`blog-common/pom.xml`、`blog-common/src/main/java/com/blog/common/ApiResponse.java`、`ErrorCode.java`、`BusinessException.java`，测试文件 `ApiResponseTest.java`、`ErrorCodeTest.java`（含业务异常的用例）
- 做法：`ApiResponse` 是带 `code`、`message`、`data` 三个字段的 record。`ErrorCode` 是枚举，每项包含错误码数字和对应的 HTTP 状态，分为五段：1000 段参数错误，2000 段未登录，3000 段资源不存在，4000 段冲突，5000 段服务端错误。`BusinessException` 携带一个 `ErrorCode` 和可选的说明文字。
- 验证：`ApiResponse.ok(data)` 的 `code` 为 0、`message` 为 `ok`；`ApiResponse.fail(ErrorCode.NOT_FOUND, "文章不存在")` 的 `code` 为 3000 段中的对应数字。`mvn -pl blog-common test` 通过。

**任务 1.4 数据模块与服务模块的空壳**
- 文件：`blog-data/pom.xml`、`blog-service/pom.xml`
- 做法：`blog-data` 依赖 `blog-common`、`mybatis-plus-spring-boot4-starter`、`mybatis-plus-jsqlparser`、`spring-boot-starter-flyway`、`flyway-mysql`（缺少时启动报 `Unsupported Database: MySQL 8.0`）、`spring-boot-starter-jdbc`、`mysql-connector-j`。`blog-service` 依赖 `blog-data`、`spring-boot-starter-validation`、`flexmark-all`。
- 验证：`mvn -q compile` 通过。

**任务 1.5 接口模块与启动类**
- 文件：`blog-api/pom.xml`、`blog-api/src/main/java/com/blog/BlogApiApplication.java`、`blog-api/src/main/resources/application.yml`、`application-dev.yml`、`application-prod.yml`
- 做法：启动类放在根包 `com.blog`，这样四个模块中的组件都会被扫描到。`blog-api` 依赖 `blog-service`、`spring-boot-starter-webmvc`、`spring-boot-starter-actuator`。`application.yml` 包含站点配置（站名、作者名、关于页内容，值留空）、上传目录、令牌密钥，端口 8080。`application-dev.yml` 包含数据库连接信息，这个文件不纳入 git，仓库中提交留空的模板 `application-dev.example.yml`。不指定环境时默认使用开发环境。`application-prod.yml` 的数据库连接信息和令牌密钥从环境变量读取。
- 验证：`mvn -q compile` 通过。

**任务 1.6 启动并连接 MySQL**
- 做法：启动后端。
- 验证：`curl http://localhost:8080/actuator/health` 返回 `"status":"UP"`。提交。

### 阶段 2：数据层

完成标准：在临时 MySQL 上，所有 Mapper 的测试通过。

**任务 2.1 迁移脚本**
- 文件：`blog-data/src/main/resources/db/migration/V1__init.sql`
- 做法：按设计文档第 5 节创建七张表：`post`、`post_draft`、`category`、`tag`、`post_tag`、`post_like`、`admin_user`。字符集为 utf8mb4。索引：`post.slug` 唯一，`category.slug` 唯一，`tag.slug` 唯一，`post_tag` 联合主键，`post_like` 的 `post_id` 与 `client_id` 联合唯一，`post.published_at` 普通索引，`post_tag.tag_id` 普通索引。
- 验证：任务 2.2 的测试检查这七张表都存在。

**任务 2.2 集成测试基类**
- 文件：`blog-api/pom.xml`、`blog-api/src/test/java/com/blog/it/IntegrationTestBase.java`、`FlywayMigrationTest.java`
- 做法：`blog-api` 的测试依赖加入 `spring-boot-starter-webmvc-test`（Spring Boot 4 的 `@AutoConfigureMockMvc` 在这个 starter 带的模块中，包名是 `org.springframework.boot.webmvc.test.autoconfigure`）、`spring-boot-testcontainers` 和 `org.testcontainers:testcontainers-mysql`。容器类是 `org.testcontainers.mysql.MySQLContainer`，镜像为 `mysql:8.0.45`。容器在基类的静态初始化中启动一次并全程共用；不能使用 Testcontainers 的 JUnit 扩展，它会在每个测试类结束后停掉容器。基类在每个测试前清空全部表。
- 验证：`FlywayMigrationTest` 通过，它查询系统表确认七张表存在。

**任务 2.3 实体**
- 文件：`blog-data/src/main/java/com/blog/data/entity/` 下的 `Post`、`PostDraft`、`Category`、`Tag`、`PostTag`、`PostLike`、`AdminUser`
- 做法：主键使用雪花算法。`Post.deleted` 标记为逻辑删除字段。`created_at`、`updated_at` 为插入和更新时自动填充。
- 验证：任务 2.5 的测试覆盖每个实体。

**任务 2.4 Mapper**
- 文件：`blog-data/src/main/java/com/blog/data/mapper/` 下的七个 Mapper 接口、`blog-data/src/main/resources/mapper/PostMapper.xml`、`TagMapper.xml`
- 做法：七个接口继承 MyBatis-Plus 的基础 Mapper。XML 中写两条多表查询：文章分页（带分类名，只取已发布且未删除的文章，置顶优先，再按发布时间倒序）；每个标签的文章数（只统计已发布文章）。上一篇、下一篇、归档所需的数据用基础方法和条件构造器查询，归档的按年月分组在业务层完成。
- 验证：任务 2.5 的测试。

**任务 2.5 分页插件与自动填充配置**
- 文件：`blog-api/src/main/java/com/blog/api/config/MybatisPlusConfig.java`、`blog-data/src/main/java/com/blog/data/config/AuditFieldHandler.java`、测试 `MapperTest.java`
- 做法：注册分页插件；指定 XML 文件位置；配置自动填充当前时间。
- 验证：`MapperTest` 通过，覆盖以下用例：插入文章后 `created_at` 有值；逻辑删除后查询不到该文章，但直接按编号更新仍然可行；分页查询的 `total` 正确；置顶文章排在最前；标签文章数不统计未发布文章。

### 阶段 3：公开接口

完成标准：每个公开接口都有集成测试，`mvn test` 通过。每个任务先写接口测试，再写实现。

**任务 3.1 错误处理**
- 文件：`blog-api/src/main/java/com/blog/api/controller/GlobalExceptionHandler.java` 及测试
- 做法：把业务异常转成对应的 HTTP 状态和错误码；参数校验失败返回 400；未预期的异常返回 500，响应中不包含异常堆栈。
- 验证：三种情况各有一个测试。

**任务 3.2 文章分页**
- 文件：`blog-service/src/main/java/com/blog/service/PostQueryService.java`、`blog-api/src/main/java/com/blog/api/controller/PostController.java` 及测试
- 做法：`GET /api/posts`，可按分类地址名、标签名称筛选。返回的字段包含阅读时长（按设计文档第 5 节的规则计算）。页码或每页条数不是正整数、每页条数超过 100 时返回 400。
- 验证：测试覆盖：未发布和已删除的文章不出现；置顶文章在最前；按分类筛选、按标签筛选各自正确；页码超出范围时 `list` 为空且 `total` 正确；非法参数返回 400。

**任务 3.3 文章详情**
- 文件：`blog-service/.../PostQueryService.java`、`PostController.java` 及测试
- 做法：`GET /api/posts/{slug}`，返回文章、上一篇、下一篇。上一篇和下一篇按发布时间相邻取已发布文章。
- 验证：测试覆盖：返回的 HTML 与数据库中保存的一致；第一篇文章的上一篇为空；地址名不存在返回 404；未发布文章的地址名同样返回 404。

**任务 3.4 归档**
- 文件：`blog-service/.../ArchiveService.java`、`blog-api/.../controller/ArchiveController.java` 及测试
- 做法：`GET /api/archive`，返回按年、月分组的结果，组内和组间都按时间倒序。
- 验证：测试覆盖跨年、同月多篇文章、没有文章三种情况。

**任务 3.5 分类与标签**
- 文件：`blog-api/.../controller/CategoryController.java`、`TagController.java` 及测试
- 做法：`GET /api/categories` 返回分类，按 `sort` 排序；`GET /api/tags` 返回标签和文章数，按文章数倒序。
- 验证：测试覆盖排序规则，以及标签文章数不含未发布文章。

**任务 3.6 搜索**
- 文件：`blog-service/.../SearchService.java`、`blog-api/.../controller/SearchController.java` 及测试
- 做法：`GET /api/search?q=关键词`，匹配标题、摘要、标签名，结果最多 20 条。关键词去掉首尾空格后为空或超过 50 个字时返回空列表。
- 验证：测试覆盖：标题命中；标签命中；摘要命中；空关键词返回空列表；未发布文章不出现在结果中。

**任务 3.7 点赞**
- 文件：`blog-service/.../LikeService.java`、`PostController.java` 及测试
- 做法：`POST /api/posts/{id}/like`，请求体带浏览器标识。没有点赞记录时新增记录并把点赞数加 1，已有记录时删除记录并把点赞数减 1。整个操作在一个事务中完成。返回是否处于点赞状态和最新点赞数。
- 验证：测试覆盖：首次点赞；再次请求为取消；缺少浏览器标识返回 400；文章不存在返回 404；同一标识连续请求两次后点赞数回到原值。

**任务 3.8 站点信息**
- 文件：`blog-api/.../controller/SiteController.java` 及测试
- 做法：`GET /api/site`，返回配置文件中的站名、作者名、关于页内容。
- 验证：测试确认返回的三个字段与测试配置中的值一致。

提交。此阶段结束时公开接口全部完成。

### 阶段 4：后台认证

完成标准：未登录访问后台接口返回 401；登录、退出行为符合设计文档第 8 节。

**任务 4.1 安全配置**
- 文件：`blog-api/src/main/java/com/blog/api/security/SecurityConfig.java` 及测试
- 做法：公开接口、健康检查、上传文件的访问、前端静态文件不需要登录；`/api/admin/**` 需要登录。不使用会话，不启用跨站请求伪造防护（接口不依赖 Cookie）。安装后先核对 Spring Security 7 中配置类的写法。
- 验证：测试覆盖：未登录访问 `/api/admin/posts` 返回 401；未登录访问公开接口返回 200。

**任务 4.2 后台账号**
- 做法：后台账号由数据库迁移带入或手工插入创建。应用启动时不读取账号配置，也不自动创建账号。
- 验证：迁移后的 `user` 表中有 `role = 'ADMIN'` 的可用账号；应用启动后账号数量不变。

**任务 4.3 登录与限流**
- 文件：`blog-api/.../security/AuthController.java`、`TokenService.java`、`LoginAttemptLimiter.java` 及测试
- 做法：`POST /api/admin/auth/login`。用户名或密码错误返回 401。同一用户名在 15 分钟内失败 5 次后，15 分钟内拒绝登录。登录成功返回有效期 24 小时的令牌。令牌使用配置文件中的密钥签名。
- 验证：测试覆盖：正确登录返回令牌；密码错误；连续 5 次失败后第 6 次即使密码正确也被拒绝；用返回的令牌可以访问后台接口。

**任务 4.4 退出**
- 文件：`blog-data/src/main/resources/db/migration/V2__revoked_token.sql`、`blog-api/.../security/AuthController.java`、`TokenService.java` 及测试
- 做法：`POST /api/admin/auth/logout` 把当前令牌的编号和过期时间写入 `revoked_token`。后台请求到来时，先查这张表，命中则返回 401。
- 验证：测试覆盖：退出后同一令牌访问后台接口返回 401；未退出的令牌仍然可用。

### 阶段 5：后台接口

完成标准：登录后可以保存、发布、删除文章，管理分类。此阶段结束后是**检查点 1**。

**任务 5.1 Markdown 转 HTML**
- 文件：`blog-service/src/main/java/com/blog/service/MarkdownService.java` 及测试
- 做法：使用 flexmark-all。标题生成页面内跳转用的锚点编号，供目录使用。文章中的原始 HTML 按文字显示，不执行。代码块输出 `pre` 和带语言标记的 `code` 标签，供前端高亮。
- 验证：单元测试覆盖：二级标题生成锚点编号；表格输出为 `table` 标签；`<script>` 以文字形式出现；代码块带有语言标记。

**任务 5.2 分类管理**
- 文件：`blog-service/.../CategoryAdminService.java`、`blog-api/.../controller/admin/AdminCategoryController.java` 及测试
- 做法：分类的增删改查。地址名只允许小写字母、数字和连字符。名称重复时返回冲突错误。分类下有文章时不能删除。
- 验证：测试覆盖：新建；重名冲突；地址名不合法；删除空分类成功；删除有文章的分类返回冲突错误。

**任务 5.3 新建文章与后台文章列表**
- 文件：`blog-service/.../PostAdminService.java`、`blog-api/.../controller/admin/AdminPostController.java` 及测试
- 做法：`POST /api/admin/posts` 同时创建文章行和空的工作副本，返回文章编号。`GET /api/admin/posts` 分页返回，每项带有状态：未发布、已发布、已发布且有未发布的修改。第三种状态通过逐项比较工作副本和已发布内容判断。
- 验证：测试覆盖：新建后两张表各有一行；三种状态的判断各自正确。

**任务 5.4 读取与保存工作副本**
- 文件：`blog-api/.../controller/admin/AdminPostController.java`、`blog-service/.../PostAdminService.java` 及测试
- 做法：`GET /api/admin/posts/{id}/draft` 返回工作副本；`PUT` 同一地址保存工作副本。标题不超过 200 字，摘要不超过 500 字。地址名留空时保存为空，发布时用文章编号代替。
- 验证：测试覆盖：保存后读取的内容一致；标题超长返回 400；文章不存在返回 404；保存不影响已发布内容。

**任务 5.5 发布**
- 文件：`blog-service/.../PublishService.java` 及测试
- 做法：`POST /api/admin/posts/{id}/publish` 在一个事务中完成：把工作副本复制到文章表，生成 HTML，按名称创建不存在的标签，替换文章与标签的关联，写入发布时间。文章从未发布时写入当前时间；已经发布过时保留原来的发布时间。
- 验证：测试覆盖：首次发布后公开接口可以读到；修改后重新发布，HTML 被替换、发布时间不变；去掉一个标签后关联被删除；发布后工作副本内容不变。

**任务 5.6 删除文章**
- 文件：`blog-api/.../controller/admin/AdminPostController.java`、`blog-service/.../PostAdminService.java` 及测试
- 做法：`DELETE /api/admin/posts/{id}` 逻辑删除文章行，同时删除工作副本、标签关联和点赞记录。
- 验证：测试覆盖：删除后公开接口返回 404；后台列表中不再出现；已删除文章不在归档中出现。

提交。

### 阶段 6：前端骨架与布局

完成标准：空布局在浏览器中的显示与定稿原型一致，类型检查和单元测试通过。

**任务 6.1 前端工程**
- 文件：`blog-web/package.json`、`vite.config.ts`、`tsconfig.json`、`index.html`、`src/main.ts`
- 做法：按设计文档第 2.3 节的版本安装依赖。`package.json` 中定义 `dev`、`build`、`test`、`typecheck` 四个命令。Vite 把 `/api` 转发到 `http://localhost:8080`。
- 验证：`npm run build` 和 `npm run typecheck` 通过。安装后先核对 vue-router 5、pinia 4 的导出名。

**任务 6.2 UnoCSS**
- 文件：`blog-web/uno.config.ts`
- 做法：使用 `@unocss/preset-wind3`。主题中的字体和颜色照搬原型 `tailwind.config` 中的配置：三个字体族，五个颜色（`glacierPrimary`、`glacierSecondary`、`inkHeading`、`inkBody`、`inkMuted`）。
- 验证：构建产物中的样式文件包含 `#05A5FA`。

**任务 6.3 全局样式**
- 文件：`blog-web/src/styles/main.css`
- 做法：把原型 `<style>` 中的内容原样迁移：设计令牌、三个光斑动画、毛玻璃样式、正文排版样式 `.prose-glacier`、代码块样式。不使用原型中的 Tailwind 外链脚本。
- 验证：浏览器中打开首页，背景、光斑与原型一致。

**任务 6.4 路由**
- 文件：`blog-web/src/router/index.ts` 及测试
- 做法：按设计文档第 7.1 节定义九个路由。使用浏览器历史记录模式。切换页面时滚动到顶部。
- 验证：单元测试确认每个地址对应到正确的页面组件。

**任务 6.5 请求封装**
- 文件：`blog-web/src/api/http.ts` 及测试
- 做法：基于浏览器自带的 `fetch`。响应的 `code` 为 0 时返回 `data`，否则抛出带错误码的异常。网络错误也转成同一种异常。
- 验证：单元测试覆盖成功、业务错误、网络错误三种情况。

**任务 6.6 布局组件**
- 文件：`blog-web/src/layouts/BlogLayout.vue`、`src/components/NavBar.vue`、`PageFooter.vue`、`BackgroundOrbs.vue`、`BackToTop.vue`、`Toast.vue`、`src/stores/site.ts`
- 做法：按原型迁移导航栏（含搜索按钮和快捷键提示）、页脚、背景光斑、回到顶部按钮、轻提示。站名和作者名通过 `/api/site` 读取，为空时不显示占位文字。
- 验证：`npm run typecheck`、`npm test` 通过；浏览器中的显示与原型一致。

提交。

### 阶段 7：公开页面

完成标准：五个公开页面的数据全部来自接口，类型检查和单元测试通过，显示与原型一致。

**任务 7.1 逻辑函数**
- 文件：`blog-web/src/composables/useScrollSpy.ts`、`useReadingProgress.ts`、`useLike.ts`、`src/utils/searchHighlight.ts` 及各自的测试
- 做法：目录高亮跟随滚动；阅读进度条比例；点赞状态和浏览器标识（存在浏览器本地存储中）；搜索结果的关键词高亮，先对文字做 HTML 转义再加高亮标记。
- 验证：`npm test` 通过，每个文件至少三个用例，其中搜索高亮包含一个输入带 `<script>` 的用例，输出中不存在可执行的标签。

**任务 7.2 首页**
- 文件：`blog-web/src/pages/HomeView.vue`、`src/components/PostCard.vue`
- 做法：按原型迁移首屏、置顶文章大卡、分类筛选、两列文章网格。文章卡片显示标题、摘要、阅读时长、标签、日期、点赞数。列表末尾提供上一页和下一页，样式沿用原型的按钮风格（原型中没有分页，这是新增的部分）。
- 验证：浏览器中首页与原型一致；点击分类后列表更新。

**任务 7.3 文章页**
- 文件：`blog-web/src/pages/PostView.vue`、`src/components/TableOfContents.vue`、`src/components/CodeBlock.vue`
- 做法：按原型迁移顶部进度条、返回按钮、阅读区域、点赞按钮、上下篇导航、悬浮目录。正文来自接口返回的 HTML。代码高亮在浏览器中用 highlight.js 完成，颜色使用原型的浅色代码块样式，不引入深色主题。
- 验证：浏览器中文章页与原型一致；目录点击可以跳转；滚动时目录高亮变化；复制代码按钮可用。

**任务 7.4 归档、标签、关于**
- 文件：`blog-web/src/pages/ArchiveView.vue`、`TagsView.vue`、`AboutView.vue`
- 做法：按原型迁移三个页面。关于页的内容来自 `/api/site`。
- 验证：浏览器中三个页面与原型一致；点击标签跳转到对应的筛选结果。

**任务 7.5 搜索弹窗**
- 文件：`blog-web/src/components/SearchModal.vue`
- 做法：按原型迁移。快捷键或按钮打开，输入后请求搜索接口，结果中高亮关键词，点击结果跳转到文章页。
- 验证：单元测试覆盖打开、关闭、选择结果；浏览器中显示与原型一致。

**任务 7.6 页面标题**
- 文件：`blog-web/src/router/index.ts`
- 做法：切换页面时更新浏览器标签页的标题。
- 验证：文章页的标题为文章标题。

提交。

### 阶段 8：后台页面

完成标准：可以登录、写文章、手动保存、发布文章。此阶段结束后是**检查点 2**。

**任务 8.1 登录状态**
- 文件：`blog-web/src/stores/auth.ts`、`src/api/auth.ts`、`src/router/index.ts` 及测试
- 做法：登录成功后把令牌存入浏览器本地存储；请求封装在访问后台接口时带上令牌；收到 401 时清除令牌并跳转到登录页；路由守卫阻止未登录用户进入后台页面。
- 验证：单元测试覆盖带令牌的请求和收到 401 后的处理。

**任务 8.2 登录页与后台布局**
- 文件：`blog-web/src/pages/admin/LoginView.vue`、`src/layouts/AdminLayout.vue`
- 做法：登录页包含用户名、密码、登录按钮和错误提示。后台布局包含退出登录入口，样式从简。
- 验证：浏览器中可以登录；错误密码显示提示。

**任务 8.3 文章列表**
- 文件：`blog-web/src/pages/admin/AdminPostsView.vue`
- 做法：分页列表，显示标题、状态、更新时间；可按三种状态筛选；删除前弹出确认。
- 验证：浏览器中三种状态显示正确；删除后列表更新。

**任务 8.4 编辑器**
- 文件：`blog-web/src/pages/admin/PostEditorView.vue`、`src/components/admin/MarkdownPreview.vue`
- 做法：表单包含标题、地址名、摘要、分类、标签。左侧为 Markdown 输入框，右侧为实时预览，预览使用 markdown-it。提供手动保存按钮和发布按钮，有未保存内容时离开页面给出提示。
- 验证：浏览器中新建文章、保存、发布的流程可以走通；预览中的表格和代码块显示正确。

**任务 8.5 分类管理页**
- 文件：`blog-web/src/pages/admin/AdminCategoriesView.vue`
- 做法：分类的列表、新建、改名、删除，冲突时显示后端返回的说明。
- 验证：浏览器中增删改查可用；删除有文章的分类时显示提示。

提交。

### 阶段 9：图片上传

完成标准：三种上传方式可用，图片在文章中正常显示。

**任务 9.1 上传接口**
- 文件：`blog-api/src/main/java/com/blog/api/controller/admin/AdminUploadController.java`、`blog-service/.../UploadService.java`、`blog-api/.../config/UploadProperties.java` 及测试
- 做法：`POST /api/admin/uploads`，接收一个文件。后端检查扩展名、大小（不超过 5 MB），保存为 `年/月/随机文件名.扩展名`，返回图片地址。未登录时返回 401。
- 验证：测试覆盖：上传成功并返回地址；不允许的格式被拒绝；超过 5 MB 被拒绝；未登录返回 401。

**任务 9.2 提供图片访问**
- 文件：`blog-api/src/main/java/com/blog/api/config/StaticResourceConfig.java` 及测试
- 做法：`/uploads/**` 映射到上传目录，响应带长缓存时间。无法通过地址访问到上传目录以外的文件。
- 验证：测试覆盖：上传后可以通过地址取回文件；带 `..` 的地址取不到目录以外的文件。

**任务 9.3 编辑器接入**
- 文件：`blog-web/src/api/upload.ts`、`src/components/admin/ImageUploader.ts`、`PostEditorView.vue` 及测试
- 做法：粘贴图片、拖入图片、点击按钮选择图片三种方式都调用上传接口，成功后在光标位置插入 `![](图片地址)`。上传期间显示进行中的状态，失败时显示提示。
- 验证：单元测试覆盖：粘贴图片后插入了 Markdown；非图片文件的粘贴不触发上传；上传失败时不插入内容。浏览器中三种方式可用。

提交。

### 阶段 10：自动保存

完成标准：停止输入 3 秒后内容保存到服务器，刷新页面后不丢失。

**任务 10.1 自动保存逻辑**
- 文件：`blog-web/src/composables/useAutosave.ts` 及测试
- 做法：监听内容变化，停止输入 3 秒后保存。同一时刻只有一个保存请求在进行；请求期间内容又有变化时，请求结束后再保存一次。没有变化时不保存。离开页面前，如果存在未保存的内容，用浏览器的后台请求方式保存一次。
- 验证：单元测试使用模拟时间，覆盖：停止输入 3 秒后保存；连续输入只保存一次；请求期间再次输入会再次保存；没有变化时不保存；离开页面前保存。

**任务 10.2 编辑器接入与状态显示**
- 文件：`blog-web/src/pages/admin/PostEditorView.vue`、`src/components/admin/SaveStatus.vue` 及测试
- 做法：编辑器接入自动保存。显示三种状态：保存中、已保存、保存失败。保存失败时内容保留在输入框中，并提供重试按钮。手动保存与自动保存共用同一个接口。
- 验证：单元测试覆盖三种状态的显示。浏览器中输入后刷新页面，内容还在；断开后端后显示保存失败，恢复后重试成功。

提交。

### 阶段 11：预渲染、打包、镜像

完成标准：一条命令完成打包并生成镜像，镜像启动后可以访问。此阶段结束后是**检查点 3**。

**任务 11.1 Maven 调用前端构建**
- 文件：`blog-api/pom.xml`
- 做法：加入 frontend-maven-plugin 2.0.2：下载本机相同版本的 Node，执行依赖安装和构建，把构建产物复制到 `blog-api` 的静态资源目录。首次使用时确认它与 Maven 3.9.6、JDK 22 兼容；不兼容时改用 `exec-maven-plugin` 直接调用本机的 npm，并把这一变更写入本文件。
- 验证：在项目根目录执行 `mvn -pl blog-api -am package -DskipTests` 后，jar 包中包含前端的入口文件。

**任务 11.2 页面分发**
- 文件：`blog-api/src/main/java/com/blog/api/config/StaticResourceConfig.java` 及测试
- 做法：访问某个地址时，如果存在该地址对应的预渲染页面就返回它；不存在时返回前端入口文件。`/api` 和 `/uploads` 不参与这个规则。
- 验证：测试覆盖：有预渲染页面的地址返回该页面；没有的地址返回入口文件；`/api` 开头的未知地址返回 404。

**任务 11.3 预渲染脚本**
- 文件：`blog-web/scripts/prerender.mjs`
- 做法：用 puppeteer 实现，步骤见设计文档第 7.4 节。文章地址列表通过文章分页接口逐页读取。渲染完成后移除只在浏览器中出现的元素（进度条、目录高亮）留下的中间状态。
- 验证：先启动后端，再执行 `node scripts/prerender.mjs`。生成的首页 HTML 包含文章标题；每篇已发布文章对应一个 HTML 文件，其中包含文章标题和正文文字。

**任务 11.4 发布后移除过期的静态页面**
- 文件：`blog-service/.../PublishService.java`、`blog-api/src/main/java/com/blog/api/service/PrerenderedPageRemover.java` 及测试
- 做法：发布文章时删除该文章地址对应的静态页面。地址名发生过修改时，新旧两个地址的页面都删除。
- 验证：测试覆盖：发布后对应的静态页面文件不存在。

**任务 11.5 镜像与部署配置**
- 文件：`docker/Dockerfile`、`docker/compose.yml`、`docs/03-deploy.md`
- 做法：Dockerfile 分两步：用 Maven 构建，再把 jar 包放入 Java 22 的运行镜像。compose 文件启动应用并把上传目录挂载为数据卷，数据库连接和密码通过环境变量传入。`.dockerignore` 排除 `application-dev.yml`，避免本机的数据库密码进入镜像。部署文档写明启动步骤，以及备份数据库和上传目录的命令。基础镜像的版本在开工时查 Docker Hub 后写入本文件。
- 验证：`docker build` 成功；启动容器后可以访问首页和一篇文章。

提交。

### 阶段 12：订阅与收录

做法开工前补充到设计文档。

- 订阅源：提供一个地址返回符合 RSS 2.0 的文件，内容为全部已发布文章。标题和摘要中的特殊字符需要转义。
- 站点地图：提供一个地址返回站点地图文件，列出固定页面和全部已发布文章。
- robots 文件：允许搜索引擎抓取，并写明站点地图的地址。
- 分享信息：每篇预渲染页面的头部写入标题和摘要，供社交平台显示。
- 验证：三种文件各有一个集成测试；预渲染后的文章页面头部包含标题。

### 阶段 13：代码规范检查与持续集成

做法开工前补充到设计文档。

- 后端：加入格式检查和静态检查工具，检查不通过时构建失败。
- 前端：加入 ESLint 和 Prettier，检查不通过时构建失败。
- 持续集成：每次提交后自动执行后端测试、前端类型检查和前端测试。
- 验证：故意写入一处不合规的代码，构建失败。

### 阶段 14：访问统计

做法开工前补充到设计文档。

- 记录每篇文章的访问次数，读者打开文章页时计数。
- 后台文章列表显示访问次数。
- 验证：集成测试确认访问三次后次数为 3。

### 阶段 15：全文检索

做法开工前补充到设计文档。需要先比较两种方式：使用 MySQL 自带的全文索引，或接入独立的搜索引擎。比较后由你选择。

- 搜索范围扩大到文章正文。
- 验证：只出现在正文中的词可以搜到文章。

### 阶段 16：评论

做法开工前补充到设计文档。需要先比较两种方式：自建评论功能，或接入第三方评论服务。比较后由你选择。

- 读者可以在文章下留言，站主可以审核和删除留言。
- 验证：集成测试覆盖留言、审核、删除。

## 4. 检查点

以下四个节点暂停，由你验收后再继续。

| 检查点 | 位置 | 你验收的内容 |
|---|---|---|
| 1 | 阶段 5 之后 | 后端接口齐全，附带一份用 curl 调用的说明 |
| 2 | 阶段 8 之后 | 可以登录后台，写一篇文章并发布，在首页看到它 |
| 3 | 阶段 11 之后 | 一条命令打包出镜像，容器启动后网站可以访问 |
| 4 | 阶段 12 之后 | 订阅源和站点地图可以通过地址访问 |

阶段 13 到 16 每完成一个阶段汇报一次。

## 5. 执行记录

### 2026-12-13：阶段 1 到 5 完成，到达检查点 1

后端 62 个测试全部通过，并用真实请求对开发数据库走通了“登录、新建、保存、发布、读取、删除、退出”的流程。接口的调用方法见 `docs/03-api.md`。

执行中与原计划不同的地方：

- 认证相关的类都放在 `blog-api` 的 `com.blog.api.security` 包中（令牌签发、登录限流、退出时的撤销表检查），没有再单独写 `AdminUserService`。登录接口本身不要求登录，其余后台接口都要求。
- 工作副本表增加“是否置顶”字段。原设计只能读取置顶状态，没有地方可以设置它。`V1__init.sql` 在应用到任何长期使用的数据库之前做了这次修改。
- 文章标题的锚点使用顺序编号（`h-1`、`h-2`……），因为中文标题无法生成有意义的英文锚点。
- 标签表没有地址名字段，筛选时直接使用标签名称。
- 文章的编号在接口中以字符串返回，因为雪花编号超出了 JavaScript 能精确表示的整数范围。
- `spring-boot-starter-webmvc-test` 取代 `spring-boot-starter-test` 作为接口模块的测试依赖，原因见任务 2.2。

### 2026-12-13：阶段 6 和 7 完成

五个公开页面和搜索弹窗的数据全部来自接口，样式与定稿原型一致。前端 67 个单元测试、类型检查和构建通过；后端全部测试通过。在浏览器中核对了：首页（首屏、置顶文章、分类筛选、翻页）、文章页（目录跳转和跟随滚动、代码高亮与复制、点赞和取消、返回列表）、归档、标签、关于、搜索弹窗。

执行中与原计划不同的地方：

- 文章卡片按原型只显示分类、标题、摘要、日期和阅读时长，没有加标签和点赞数（任务 7.2 原来写了要显示）。
- 按长期有效的页面文案规则，原型中以下内容没有迁移：首屏的“N 篇文章、N 个分类”计数，标签页的“全部 N 篇文章”说明，关于页的兴趣标签、邮箱和 GitHub 按钮、“近期在读、在听”两张卡片，置顶大卡插图上的“SEA SALT · 01”字样，页脚的站名。站主自己填写的内容都留了位置。
- 首屏的标题和说明是站主填写的内容，所以站点配置增加了 `blog.site.tagline` 和 `blog.site.intro` 两项。两项都为空时首页不显示首屏。
- 代码块没有做成独立的组件：正文是接口返回的整段 HTML，所以用逻辑函数 `useCodeBlocks` 在正文显示后给代码上色并加上标题栏。
- 目录除了二级标题也列出三级标题，三级标题缩进显示。
- 没有关键词时搜索弹窗列出最新的文章，与原型一致；接口对空关键词返回空列表，所以这时改用文章列表接口。
- 归档接口返回的文章项增加了发布时间和分类名称，原型在每行显示这两项。归档改用单独的 `ArchivePost`，上一篇和下一篇仍然使用 `PostBrief`。
- 翻页区域显示页码（上一页、页码、下一页），页数很多时只列出第一页、最后一页和当前页附近的页码。
- 页脚只显示“© 年份”，不显示站名。

阶段 7 核对时发现并修复了阶段 5 的两个问题：

- 保存工作副本的请求没有“置顶”字段，后台无法把文章设为置顶。请求中已加入 `featured`。
- 后台文章列表用“已发布的标签和工作副本中的标签是否相同”判断有没有新修改，但比较时依赖顺序，而查询标签时按名称排序。有两个以上标签的文章一发布就显示成“已发布且有未发布的修改”。现在不看顺序。

本机启动后端时要注意：`mvn -pl blog-api spring-boot:run` 使用的是 Maven 本地仓库中已安装的 `blog-service` 等模块，修改这些模块后需要先执行 `mvn install -DskipTests` 再启动，否则运行的仍是旧代码。

本机开发库中写入了 12 篇样例文章（原型中的 6 篇和 6 篇短文）和 3 个分类，用于核对页面。正式使用前可以删除这些数据。`application-dev.yml` 中的站名、首屏标题和说明、关于页内容取自原型，请改成你自己的。

### 下一步

开始阶段 8（后台页面）。在阶段 8 完成之前，新建和发布文章只能通过接口操作，方法见 `docs/03-api.md`。

### 2026-12-13：阶段 8 完成

后台页面全部完成，可以在浏览器里登录、写文章、发布、管理分类。前端 84 个单元测试、类型检查和构建通过；后端全部测试通过。在浏览器中核对了：登录（未登录访问后台会跳转到登录页，登录后进入文章列表）、文章列表（标题、状态、按三种状态筛选、翻页）、文章编辑器（标题、地址名、分类、摘要、标签、置顶、左侧 Markdown 右侧预览、保存草稿、发布）、分类管理（列表、新建、改名、删除）。

执行中与原计划不同的地方：

- 后台没有现成的原型设计，按前台的海盐冰川视觉风格自行设计：同样的渐变背景、毛玻璃卡片、蓝色渐变按钮和胶囊导航。
- 后台文章列表接口没有按状态筛选，这个筛选在浏览器里完成，因为个人博客文章量不大。
- 编辑器的预览用 `markdown-it` 在浏览器里渲染；正文发布后的正式渲染仍由后端的 flexmark 完成，两者对 Markdown 的支持基本一致。
- 离开编辑器时若有未保存的修改，通过浏览器的 `beforeunload` 提示，避免误关页面丢内容。
- 新建文章先创建一个空文章并进入编辑器，标题等字段在编辑器里填写。

### 2026-12-13：分类移除与用户表合并

- `V7__drop_category.sql` 删除文章和草稿的 `category_id`，并删除 `category` 表；后端分类实体、Mapper、服务、接口、前端分类筛选和管理页面同步移除。
- `V8__merge_admin_user_into_user.sql` 把 `admin_user` 合并到 `user`：`user` 增加 `role`（`ADMIN` / `READER`），允许 `email` 为空，复制后台账号后删除 `admin_user`。
- 后台登录改为查 `user` 表 `role = 'ADMIN'` 的账号；读者注册和登录限定 `role = 'READER'`。
- 读者账号不再有 `nickname`，展示统一使用 `username`（2026-12-19 已通过 `V10` 重新加回 `nickname`，`username` 只用于登录，昵称用于展示）。
- 后端 75 个测试、前端 85 个测试通过。

### 2026-12-14：Markdown 导入与图片上传（阿里云 OSS）

- 后端新增 `ImageStorage` 接口（`store(byte[] content, String extension, String contentType)`）与 `OssImageStorage` 实现（阿里云 OSS Java SDK 3.18.2），`UploadService` 负责校验并调用存储接口：只允许 jpg/jpeg/png/gif/webp，单张不超过 5 MB，除扩展名外校验文件头魔数，jpeg 统一存为 jpg。`POST /api/admin/uploads` 需要后台管理员令牌，multipart 字段 `file`，返回 `{ "url": "..." }`。
- OSS object key 为 `<prefix>/年/月/<UUID>.<扩展名>`，`prefix` 默认 `blog`，上传时设置 `Content-Type` 和长期缓存头；配置通过 `BLOG_OSS_ENDPOINT`、`BLOG_OSS_BUCKET`、`BLOG_OSS_ACCESS_KEY_ID`、`BLOG_OSS_ACCESS_KEY_SECRET`、`BLOG_OSS_PUBLIC_BASE_URL`、`BLOG_OSS_PREFIX` 环境变量提供，OSS 客户端在上传时惰性创建并校验配置，配置缺失返回通用 500。未实现 `/uploads/**` 本地文件映射，数据库只保存 OSS URL，不新增图片表。
- 前端后台文章列表新增“导入 Markdown”弹窗：取首个一级标题作为标题并移出正文（没有一级标题时使用文件名），识别本地图片引用（忽略 http/https、`//`、`data:`），支持多选、拖入和逐项手动选择并按文件名不区分大小写匹配；确认后上传图片并把路径替换为 OSS URL，再调用新建文章和保存草稿接口创建草稿，跳转编辑器由用户检查，不自动发布；保存草稿失败时尽力删除刚创建的空文章。编辑器支持按钮、粘贴、拖拽上传图片，并在光标位置插入 Markdown 图片语法。
- 新增测试：后端 `OssImageStorageTest` 2 个、`UploadServiceTest` 8 个、`UploadApiTest` 4 个，`GlobalExceptionHandlerTest` 增加 2 个（共 4 个）；前端测试覆盖 Markdown 解析/匹配/替换、上传封装、导入弹窗流程和编辑器图片上传。
- 验证：`mvn test` 通过，后端共 91 个测试（blog-common 8、blog-service 18、blog-api 65）；`blog-web` 的 `npm run typecheck`、`npm test`（26 个测试文件、119 个测试）和 `npm run build` 均通过。
- 文档同步更新 `docs/01-design.md`、`docs/02-plan.md`、`docs/03-api.md`、`docs/deploy.md` 和 `docker-compose.yml`（增加 OSS 环境变量占位，未写入真实密钥）。

### 2026-12-14：Markdown 导入解析改用 markdown-it token 流

- `blog-web/src/utils/markdownImport.ts` 改用已有依赖 `markdown-it` 解析：标题基于首个非空行的 h1 heading token（忽略仅有空白的标题、代码块和引用块内的 `#`），本地图片基于 image token 识别，从而忽略围栏代码、缩进代码和行内代码中的图片示例，并支持引用式图片及其定义行替换；`MarkdownImportDialog.vue` 接口不变，未新增依赖。
- 补充测试：代码块/行内代码图片示例不识别且替换时不改代码块、引用式图片识别及定义替换、代码块中的 `#` 不当作标题。
- 验证：`blog-web` 的 `npm run typecheck`、`npm test`（26 个测试文件、133 个测试）和 `npm run build` 均通过；`git diff --check` 通过。

### 2026-12-14：后台标签管理

- 后端新增 `GET/POST /api/admin/tags` 和 `PUT/DELETE /api/admin/tags/{id}`（`AdminTagController`、`TagAdminService`）：`TagMapper.selectAdminTagCounts` 用 `LEFT JOIN` 返回全部标签及已发布未删除文章数（新增标签排在最前面，包含 count=0 的标签），公开 `GET /api/tags` 保持不变。
- 标签名称去掉首尾空格后不能为空、最长 50 字，重名（忽略大小写）返回 409，不存在或编号格式非法返回 404；所有 `/api/admin/tags` 接口沿用管理员令牌规则，未登录 401、读者令牌 403。
- 改名更新 `tag.name` 并同步草稿 `post_draft.tags`；删除移除 `post_tag` 关联、草稿中的该标签名和 `tag` 行，文章本身保留。草稿标签文本按现有规则（英文/中文逗号分隔、去空格、去重）解析，忽略大小写匹配，替换或移除后以 `, ` 拼接，仅更新文本有变化的草稿且不改动其他字段和修改时间。
- 前端新增 `api/adminTags.ts`（列表、新建、改名、删除）和 `pages/admin/AdminTagsView.vue`（列表显示已发布文章数、新建/改名弹窗、删除二次确认、空状态与失败重试）；路由 `/admin/tags`（name `admin-tags`），后台导航增加“标签”入口；`PostEditorView` 的标签选项改用 `listAdminTags()`，包含 count=0 的标签。
- 新增测试：后端 `AdminTagApiTest` 5 个；前端 `adminTags.test.ts`、`AdminTagsView.test.ts`，并更新 `PostEditorView.test.ts` 的标签来源 mock 与断言。
- 验证：`mvn test` 通过，后端共 101 个测试（blog-common 8、blog-service 23、blog-api 70，含 `AdminTagApiTest` 5 个）；`blog-web` 的 `npm run typecheck`、`npm test`（28 个测试文件、154 个测试）和 `npm run build` 均通过；`git diff --check` 无输出。
- 文档同步更新 `docs/01-design.md`、`docs/02-plan.md`、`docs/03-api.md`。

### 2026-12-14：Markdown 导入弹窗支持拖入 Markdown、单一选择区与浅色遮罩

- `MarkdownImportDialog.vue` 移除原顶部独立按钮行，改为唯一的 `data-import-md-drop` 虚线区域：未选择时显示拖拽提示文案和“选择 Markdown 文件”按钮；已选择时显示文件名和 `data-import-md-clear` “删除”按钮（上传中禁用），点击调用 `clearMarkdown()` 清空文件名、解析结果、图片匹配、上传缓存和错误并恢复初始选择入口；隐藏 input 仍保留。
- 抽取 `isMarkdownFile` 和 `loadMarkdownFile`（保留 `mdReadGeneration` 过期读取丢弃逻辑），`onMdChange` 复用加载逻辑；`onDialogDrop` 支持把 `.md`/`.markdown` 拖入弹窗/拖拽区解析，同批图片在解析后通过 `applyImageFiles` 匹配新文档的本地图片，纯图片拖入保持原匹配行为，非 Markdown/图片文件忽略，上传中忽略拖拽。
- `el-dialog` 增加 `modal-class="markdown-import-overlay"`，非 scoped 样式设置 `.markdown-import-overlay.el-overlay` 为 `rgba(255, 255, 255, 0.35)` 背景和 `backdrop-filter: blur(4px)`，保持模态且禁止点击遮罩关闭。
- 新增测试：未选择时提示与入口、拖入 Markdown 解析与导入、同批 Markdown+图片自动匹配并上传、忽略其他文件、遮罩样式类、删除已选 Markdown 清空状态并需重新匹配；保留原有全部弹窗测试。
- 验证：`npm test -- src/components/admin/MarkdownImportDialog.test.ts` 通过（16 个测试）；`npm run typecheck`、`npm test`（29 个测试文件、173 个测试）和 `npm run build` 均通过；`git diff --check` 无输出。

### 2026-12-14：编辑器新建文章延迟创建、返回与发布确认

- 后台文章列表点击“新建文章”改为跳转 `/admin/posts/new`（路由名 `admin-post-new`），不再立即创建空文章；编辑器新建模式以空白草稿初始化，不调用创建或读取草稿接口（编辑器挂载时仍会加载标签）。只有首次点击“保存草稿”、返回提示中选择“存草稿”或确认发布时，才先创建文章再保存草稿/发布；首次保存成功后地址替换为 `/admin/posts/{id}/edit`，之后再次保存或发布复用同一文章编号，不重复创建。此行为取代 2026-12-13 记录中“新建文章先创建一个空文章并进入编辑器”的做法。
- 编辑器“返回列表”改为带处理逻辑的按钮：新建空白文章或已有文章未修改时直接返回文章列表，不保存、不弹提示、不调用创建/保存/删除接口（编辑器挂载时仍会加载标签）；有未保存修改（含新建已写内容或已有文章修改）时弹出 `ElMessageBox.confirm`，消息为“是否存草稿”，按钮为“存草稿”和“不保存”：选“存草稿”保存后返回（保存失败留在编辑器并提示错误），选“不保存”直接返回，关闭弹窗或按 ESC 留在编辑器。浏览器刷新或关闭页面时仍通过 `beforeunload` 提示未保存修改。
- 点击“发布”先弹出确认框“确定发布这篇文章吗？”（确认按钮“发布”、取消按钮“取消”），取消或关闭不调用保存/发布接口；确认后新建文章先创建文章，再保存草稿并发布，成功后提示“已发布”并返回文章列表，失败则留在编辑器并提示错误。
- 新增/更新测试：`PostEditorView.test.ts` 覆盖新建空白返回不调用创建/保存/删除接口且无提示、新建已写内容返回的存草稿/不保存/关闭三个分支、已有文章未修改与有修改返回、发布取消与确认（已有文章与新建文章）、保存失败与发布失败、新建保存后不重复创建；新增 `AdminPostsView.test.ts` 验证“新建文章”跳转 `/admin/posts/new` 且不调用创建接口。
- 验证：根目录 `mvn test` 通过（`BUILD SUCCESS`，后端共 101 个测试：blog-common 8、blog-service 23、blog-api 70）；`blog-web` 的 `npm run typecheck`、`npm test`（29 个测试文件、173 个测试）和 `npm run build`（仅有原有的 chunk 体积提示）均通过；`git diff --check` 无输出。
- 文档同步更新 `docs/01-design.md`（5.3 新建文章创建时机、7.1 路由表增加 `/admin/posts/new`、新增 7.7 后台编辑器新建/返回/发布确认说明）。

### 2026-12-14：终审修复（新建保存失败回滚、导入异步竞态）

- `PostEditorView.vue`：新建文章首次创建后保存草稿失败时尽力删除刚创建的文章并重置 `currentId`；重试可重新创建并在保存成功后按当前路由同步为编辑页。`publish()` 在保存草稿成功后先更新干净快照再发布，发布失败时保留已保存状态，新建路由下同步到编辑页。
- `MarkdownImportDialog.vue`：`loadMarkdownFile` 在 `file.text()` 返回后同时校验读取代次与上传状态，上传中丢弃晚到的解析结果；弹窗拖拽在解析完成后再次检查上传状态。
- 新增测试：`PostEditorView.test.ts` 覆盖新建首次保存失败清理并重试同步地址、发布失败保留保存状态、新建发布失败同步编辑地址；`MarkdownImportDialog.test.ts` 覆盖上传中晚到的 Markdown 结果不覆盖当前文档。
- 文档同步更新标签草稿同步范围与非法 JSON 错误说明，并补充编辑器挂载仍加载标签的说明。
- 验证：`mvn test` 通过（后端共 101 个测试）；`blog-web` 的 `npm run typecheck`、`npm test`（29 个测试文件、178 个测试）和 `npm run build` 均通过；`git diff --check` 无输出。

### 2026-12-18：编辑器未保存保护与保存快照修正（清单 01、02）

- `PostEditorView.vue` 新增 `captureSubmission`、`saveDraftRequest`、`syncNewPostRoute`：保存草稿、离开时存草稿和发布都在操作开始时抓取一次提交请求与快照，成功后只确认这份提交快照；请求期间继续输入仍算未保存，再次保存可提交新内容，新建文章首次保存失败继续删除补偿且不重复创建。
- 新增 `composables/useLeaveGuard.ts`，编辑器通过 `onBeforeRouteLeave` 统一拦截顶部导航、返回列表、浏览器后退等站内跳转；离开确认沿用“是否存草稿 / 存草稿 / 不保存”，关闭/ESC 或保存失败留在编辑器。保存或图片上传进行中不弹确认、不重复保存；离开确认或存草稿进行中再次导航会共享同一个决策，不叠加弹窗、不重复保存并最终到达最新目标；新建文章离开存草稿期间有更新输入时拦下导航后再同步到编辑地址。
- `AdminLayout.vue` 的退出登录先执行当前页面离开守卫，允许后才调用退出接口并跳转登录页；取消、关闭或保存失败时保留令牌和输入，选存草稿时请求仍携带有效令牌。
- 发布成功后无新输入才提示“已发布”并返回文章列表；发布期间有新输入时留在编辑器并提示未保存；内部地址替换与发布成功跳转不重复弹窗。`beforeunload` 继续使用 `dirty` 状态。
- 测试：`PostEditorView.test.ts` 增加延迟响应保存/创建/发布、路由离开三选确认、浏览器后退、确认重入与并发导航保存/离开、保存和图片上传中导航、新建地址同步与 `beforeunload` 用例；新增 `AdminLayout.test.ts` 覆盖顶部导航与退出登录（关闭、放弃、存草稿、保存失败、非编辑器页面、保存/上传中退出、确认中再次退出）。
- 验证：`blog-web` 的 `npm run typecheck` 通过；`npm test` 通过（32 个测试文件、208 个测试）；`npm run build` 通过（仅有原有的 chunk 体积提示）；`git diff --check` 无输出。
- 文档同步更新 `docs/01-design.md` 第 7.7 节与 `docs/05-feature-checklist.md`（勾选 01、02）。

### 2026-12-19：用户昵称

- 新增迁移 `V10__add_user_nickname.sql`：`user` 表增加 `nickname VARCHAR(50) NOT NULL`，已有管理员和读者账号使用 `username` 回填；`username` 保持唯一且只用于登录。
- 读者注册必须填写昵称，去首尾空白后长度 1～50、不要求唯一；读者登录响应增加 `nickname`；新增 `PUT /api/auth/nickname`（仅读者令牌可调用）修改当前读者昵称。
- 评论接口作者展示字段由 `username` 改为 `nickname`，按评论者的当前昵称查询，修改昵称后历史评论同步显示新昵称。
- 前端注册页新增必填昵称输入框；导航栏显示昵称，点击昵称弹窗修改并更新本地缓存；评论区显示昵称；读者本地存储改用新键 `blog.readerNickname`，不兼容旧 `blog.readerUsername`。
- 新增后端 `NicknameApiTest`、前端 `register.test.ts`、`reader.test.ts`、`AuthView.test.ts`、`NavBar.test.ts`、`CommentSection.test.ts`，并更新登录、评论和接口测试。

## 6. 需要你决定的事项

1. **groupId 和包名**：已按 `com.blog` 执行。
2. **字体**：已选择保持原型原样（通过 Google Fonts 加载）。以下是当初的说明：定稿原型通过 Google Fonts 加载 Inter、JetBrains Mono、Noto Sans SC、Noto Serif SC 四种字体。中国大陆访问 Google Fonts 不稳定，可能出现字体长时间加载不出来或回退到系统字体的情况。有两种处理方式，请在阶段 6 开始前选择：
   - 保持原样：显示效果与原型一致，但大陆访问时字体可能加载慢。
   - 自行托管 Inter 和 JetBrains Mono，中文使用读者设备上的系统字体：加载稳定，但中文的显示效果与原型有差异。
3. **代码托管平台**：阶段 13 的持续集成配置与平台有关（GitHub、Gitee、GitLab 等）。请在阶段 13 开始前告诉我代码托管在哪里。
