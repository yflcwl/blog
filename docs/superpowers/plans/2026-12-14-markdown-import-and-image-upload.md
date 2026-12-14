# Markdown 导入与图片上传 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 新建文章时可上传 Markdown 解析成草稿并上传文档引用的本地图片，编辑器支持按钮/粘贴/拖拽上传图片；图片通过可替换的 `ImageStorage` 接口保存，当前实现为阿里云 OSS。

**Architecture:** 后端 `UploadService` 只负责校验图片和调用 `ImageStorage`，`OssImageStorage` 使用阿里云 OSS SDK 生成 object key、上传并返回公网 URL；`POST /api/admin/uploads` 暴露给后台编辑器。前端在本地解析 Markdown、识别本地图片、按文件名匹配并调用上传接口替换路径，再复用现有 `createPost`/`saveDraft` 创建草稿进入编辑器。数据库只保存 OSS URL，不新增图片表。

**Tech Stack:** Java 22、Spring Boot 4.2.0、Maven、MyBatis-Plus、阿里云 OSS Java SDK 3.18.2、Vue 3、TypeScript、Element Plus、Vitest、Testcontainers MySQL 8.0.45。

**Spec:** `docs/superpowers/specs/2026-12-14-markdown-import-and-image-upload-design.md`

## Global Constraints

- 不新增图片数据库表，不在数据库保存图片二进制或原文件名；文章 `content_md` 只保存图片 URL。
- 支持格式：jpg、jpeg、png、gif、webp；单张不超过 5 MB；`.jpeg` 规范化为 `jpg`；必须校验文件头（魔数）。
- OSS object key 格式：`<prefix>/年/月/<UUID>.<扩展名>`，`prefix` 来自 `BLOG_OSS_PREFIX`，默认 `blog`。
- OSS 配置环境变量：`BLOG_OSS_ENDPOINT`、`BLOG_OSS_BUCKET`、`BLOG_OSS_ACCESS_KEY_ID`、`BLOG_OSS_ACCESS_KEY_SECRET`、`BLOG_OSS_PUBLIC_BASE_URL`、`BLOG_OSS_PREFIX`。AccessKey 不得进入前端或提交到仓库。
- 上传错误：缺少文件/空文件/格式不允许/内容无效/超过 5 MB 返回 HTTP 400、业务码 `PARAM_INVALID`（1000）并带中文消息；未登录 401（2000）；读者令牌 403（2003）；OSS 内部错误返回 500（5000）且不泄露细节。
- 不使用本地 `/uploads/**` 静态映射，不修改 Vite/Nginx 图片代理；图片 URL 直接指向 OSS。
- Markdown 解析在前端完成：第一个非空行是 `# 标题` 时作为标题并移除该行；否则用文件名去掉扩展名作为标题；`slug`、`excerpt`、`tags` 留空，`featured` 为 `false`；导入后只创建草稿进入编辑器，不自动发布。
- 本地图片按文件名（不区分大小写）匹配；远程 `http://`、`https://`、`//`、`data:` 图片保持原样；未匹配完不能确认导入。
- 自动测试不连接真实 OSS；后端用假的 `ImageStorage`，前端 mock `uploadImage`。
- 前端不新增 npm 依赖；后端只新增阿里云 OSS SDK 3.18.2。
- **工作区已有大量与本任务无关的未提交/已暂存改动。本计划不执行 `git add`、`git commit`、`git reset` 或任何清理工作区的命令，只修改列出的文件并运行验证命令。**

## Review Focus

1. Markdown 没有一级标题、使用 CRLF、重复引用同一张本地图片：应正确回退标题、保留正文并去重引用（Task 5 测试）。
2. 上传伪造扩展名、空文件、超过 5 MB 的文件：应在调用 OSS 前拒绝，不能把非图片内容传给存储（Task 2 测试）。
3. OSS 配置缺失或 SDK 抛异常：上传接口应返回统一 500 且响应不包含密钥、bucket 等细节（Task 1、Task 3 测试）。
4. 导入时图片上传失败、重试、多个引用共用同名文件：失败时不创建文章；成功的文件不重复上传；同一文件只上传一次（Task 6 测试）。
5. 图片上传成功但创建文章/保存草稿失败：不能留下空文章；应尽力调用 `deletePost` 清理；光标位置无效时图片语法追加到末尾（Task 5、Task 6 测试）。

---

### Task 1: 后端图片存储接口、配置与 OSS 实现

**Files:**
- Modify: `pom.xml`（新增 `<aliyun-oss.version>3.18.2</aliyun-oss.version>`，在 `dependencyManagement` 加入依赖）
- Modify: `blog-service/pom.xml`（加入 `com.aliyun.oss:aliyun-sdk-oss`，不写版本）
- Create: `blog-service/src/main/java/com/blog/service/storage/ImageStorage.java`
- Create: `blog-service/src/main/java/com/blog/service/storage/StorageProperties.java`
- Create: `blog-service/src/main/java/com/blog/service/storage/OssImageStorage.java`
- Modify: `blog-api/src/main/resources/application.yml`（用 `blog.storage` 配置替换/补充原 `blog.upload` 说明；保留原 `blog.upload.dir` 不影响运行，新增 `blog.storage.*` 及环境变量占位）
- Modify: `blog-api/src/main/resources/application-dev.example.yml`（加入 OSS 配置示例，密钥留空）
- Test: `blog-service/src/test/java/com/blog/service/storage/OssImageStorageTest.java`

**Interfaces:**
- Consumes: 无（本任务定义接口）。
- Produces:
  - `ImageStorage.store(byte[] content, String extension, String contentType): String`
  - `StorageProperties(String type, Oss oss)`，`StorageProperties.Oss(String endpoint, String bucket, String accessKeyId, String accessKeySecret, String publicBaseUrl, String prefix)`
  - `OssImageStorage implements ImageStorage`，Spring Bean，`@ConditionalOnProperty(name = "blog.storage.type", havingValue = "oss", matchIfMissing = true)`；包级构造器 `OssImageStorage(StorageProperties properties, OSS ossClient)` 供测试注入 mock；public 构造器仅供 Spring 注入 `StorageProperties`。

- [ ] **Step 1: 写失败的 `OssImageStorageTest`**

测试内容：

```java
package com.blog.service.storage;

import com.aliyun.oss.OSS;
import com.aliyun.oss.model.ObjectMetadata;
import org.junit.jupiter.api.Test;

import java.io.InputStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

class OssImageStorageTest {

    @Test
    void uploadsObjectWithMetadataAndReturnsPublicUrl() {
        OSS oss = mock(OSS.class);
        StorageProperties properties = new StorageProperties("oss",
                new StorageProperties.Oss("https://oss-cn-hangzhou-internal.aliyuncs.com",
                        "my-bucket", "ak", "sk", "https://cdn.example.com", "blog"));
        OssImageStorage storage = new OssImageStorage(properties, oss);

        String url = storage.store(new byte[]{1, 2, 3}, "png", "image/png");

        org.mockito.ArgumentCaptor<String> keyCaptor = org.mockito.ArgumentCaptor.forClass(String.class);
        org.mockito.ArgumentCaptor<ObjectMetadata> metaCaptor = org.mockito.ArgumentCaptor.forClass(ObjectMetadata.class);
        verify(oss).putObject(eq("my-bucket"), keyCaptor.capture(), any(InputStream.class), metaCaptor.capture());
        assertThat(keyCaptor.getValue()).matches("blog/\\d{4}/\\d{2}/[0-9a-f-]{36}\\.png");
        assertThat(url).isEqualTo("https://cdn.example.com/" + keyCaptor.getValue());
        assertThat(metaCaptor.getValue().getContentType()).isEqualTo("image/png");
        assertThat(metaCaptor.getValue().getCacheControl()).isEqualTo("public, max-age=31536000, immutable");
    }

    @Test
    void missingConfigurationFailsBeforeCallingOss() {
        OSS oss = mock(OSS.class);
        StorageProperties properties = new StorageProperties("oss",
                new StorageProperties.Oss("", "", "", "", "", "blog"));
        OssImageStorage storage = new OssImageStorage(properties, oss);

        assertThatThrownBy(() -> storage.store(new byte[]{1}, "png", "image/png"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("OSS");
        verifyNoInteractions(oss);
    }
}
```

- [ ] **Step 2: 运行测试确认失败（编译失败）**

Run: `mvn -q -pl blog-service -am test -Dtest=OssImageStorageTest -Dsurefire.failIfNoSpecifiedTests=false`
Expected: FAIL，提示 `ImageStorage`、`StorageProperties`、`OssImageStorage` 不存在。

- [ ] **Step 3: 实现接口、配置和 OSS 实现**

- `ImageStorage`：单方法 `String store(byte[] content, String extension, String contentType);`，Javadoc 说明 object key 和 URL 由实现生成。
- `StorageProperties`：`@ConfigurationProperties(prefix = "blog.storage") public record StorageProperties(String type, Oss oss)`，嵌套 `Oss` record 字段顺序为 `endpoint, bucket, accessKeyId, accessKeySecret, publicBaseUrl, prefix`。
- `OssImageStorage`：
  - public 构造器加 `@Autowired`，保存 `StorageProperties`；包级构造器接收 mock `OSS` 和配置。
  - `store` 调用前检查 `oss` 配置必填项非空（否则抛 `IllegalStateException("OSS 存储未配置")`）。首次使用时用 `new OSSClientBuilder().build(endpoint, accessKeyId, accessKeySecret)` 创建客户端；`@PreDestroy` 关闭自己创建的客户端。
  - 生成 key：`prefix` 去首尾 `/` 后为空时用 `blog`，`LocalDate.now()` 生成 `年`（四位）和 `月`（两位），加 `"/" + UUID.randomUUID() + "." + extension`。
  - `ObjectMetadata` 设置 `contentType` 和 `cacheControl("public, max-age=31536000, immutable")`，调用 `putObject(bucket, key, new ByteArrayInputStream(content), metadata)`。
  - 返回拼接 URL：去掉 `publicBaseUrl` 尾部 `/` 后加 `"/" + key`；若 `publicBaseUrl` 为空则抛配置异常。
- `application.yml` 增加：

```yaml
  servlet:
    multipart:
      max-file-size: 5MB
      max-request-size: 6MB
```

（放到 `spring:` 下）以及 `blog.storage` 配置：

```yaml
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

- `application-dev.example.yml` 增加同样结构的 OSS 配置占位（示例 endpoint/bucket/public-base-url，AccessKey 留空）。
- `pom.xml`、`blog-service/pom.xml` 加入 OSS SDK 3.18.2 依赖。

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -q -pl blog-service -am test -Dtest=OssImageStorageTest -Dsurefire.failIfNoSpecifiedTests=false`
Expected: PASS。

---

### Task 2: UploadService 校验与调用存储接口

**Files:**
- Create: `blog-service/src/main/java/com/blog/service/storage/UploadService.java`
- Test: `blog-service/src/test/java/com/blog/service/storage/UploadServiceTest.java`

**Interfaces:**
- Consumes: `ImageStorage.store(byte[] content, String extension, String contentType): String`
- Produces: `UploadService.upload(String originalFilename, byte[] content): String`（返回存储实现返回的 URL；校验失败抛 `BusinessException(ErrorCode.PARAM_INVALID, 中文消息)`）。

- [ ] **Step 1: 写失败的 `UploadServiceTest`**

测试至少覆盖：

```java
class UploadServiceTest {
    private final ImageStorage storage = mock(ImageStorage.class);
    private final UploadService service = new UploadService(storage);
    private static final byte[] PNG = {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1};

    @Test
    void passesValidImageToStorage() {
        when(storage.store(any(), anyString(), anyString()))
                .thenReturn("https://cdn.example.com/blog/2026/12/a.png");
        assertThat(service.upload("photo.PNG", PNG))
                .isEqualTo("https://cdn.example.com/blog/2026/12/a.png");
        verify(storage).store(eq(PNG), eq("png"), eq("image/png"));
    }

    @Test
    void normalizesJpegExtensionToJpg() { /* 使用 ff d8 ff 魔数，断言 extension=jpg, contentType=image/jpeg */ }

    @Test
    void acceptsGifAndWebpByMagicBytes() { /* 分别断言 gif/webp 的 extension 和 contentType */ }

    @Test
    void rejectsEmptyOrMissingContent() { /* null 和空数组都返回 PARAM_INVALID，消息 "请选择图片" */ }

    @Test
    void rejectsUnsupportedOrMissingExtension() { /* a.txt、无扩展名返回 PARAM_INVALID，消息 "只支持 jpg、png、gif、webp 格式" */ }

    @Test
    void rejectsContentWhoseMagicDoesNotMatchExtension() { /* photo.png 的内容是文本，消息 "图片内容无效" */ }

    @Test
    void rejectsImageLargerThan5Mb() { /* 5 * 1024 * 1024 + 1 字节，消息 "图片不能超过 5 MB" */ }

    @Test
    void doesNotCallStorageWhenValidationFails() { /* 校验失败后 verifyNoInteractions(storage) */ }
}
```

魔数：PNG `89 50 4E 47 0D 0A 1A 0A`；JPEG `FF D8 FF`；GIF `GIF87a`/`GIF89a`；WebP 长度 >= 12 且前 4 字节 `RIFF`、8..11 字节 `WEBP`。

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -q -pl blog-service -am test -Dtest=UploadServiceTest -Dsurefire.failIfNoSpecifiedTests=false`
Expected: FAIL，`UploadService` 不存在。

- [ ] **Step 3: 实现 `UploadService`**

- `@Service`，构造器注入 `ImageStorage`。
- `upload` 校验顺序：内容为空 -> 大小超过 `5 * 1024 * 1024` -> 扩展名（小写，`jpeg` 变 `jpg`）不在 `jpg/png/gif/webp` -> 文件头与扩展名不匹配。
- 校验通过后调用 `imageStorage.store(content, extension, contentType)`，返回其结果；不吞掉存储抛出的异常。
- 错误消息固定为：`请选择图片`、`图片不能超过 5 MB`、`只支持 jpg、png、gif、webp 格式`、`图片内容无效`。

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -q -pl blog-service -am test -Dtest=UploadServiceTest -Dsurefire.failIfNoSpecifiedTests=false`
Expected: PASS。

---

### Task 3: 上传接口、异常处理与集成测试

**Files:**
- Create: `blog-api/src/main/java/com/blog/api/upload/AdminUploadController.java`
- Modify: `blog-api/src/main/java/com/blog/api/support/GlobalExceptionHandler.java`
- Modify: `blog-api/src/test/java/com/blog/api/support/GlobalExceptionHandlerTest.java`
- Test: `blog-api/src/test/java/com/blog/it/UploadApiTest.java`

**Interfaces:**
- Consumes: `UploadService.upload(String originalFilename, byte[] content): String`
- Produces: `POST /api/admin/uploads`（multipart 字段 `file`）→ `ApiResponse<UploadResponse>`，`UploadResponse(String url)`；错误响应遵循全局格式。

- [ ] **Step 1: 写失败的集成测试 `UploadApiTest`**

测试结构：继承 `IntegrationTestBase`，用 `@Import(UploadApiTest.FakeStorageConfig.class)` 注入假的 `@Primary ImageStorage`（实现 `store` 记录 `content/extension/contentType`、可配置返回 URL 或抛出异常，并在每个测试前清空记录）。使用 `MockMvc` 的 `multipart("/api/admin/uploads")` 和 `MockMultipartFile`。

必须覆盖：

```java
@Test
void adminUploadsImageAndGetsOssUrl() throws Exception {
    // MockMultipartFile("file", "Photo.PNG", "image/png", PNG_BYTES)
    // Authorization: adminToken()
    // 断言 200, $.data.url = "https://cdn.example.com/blog/2026/12/a.png"
    // 断言 fake 收到 PNG_BYTES、extension "png"、contentType "image/png"
}

@Test
void rejectsUnsupportedContentAndOversizeAndMissingFile() throws Exception {
    // txt -> 400 code 1000 message "只支持 jpg、png、gif、webp 格式"
    // 文本内容伪装 png -> 400 message "图片内容无效"
    // 5MB+1 字节 png -> 400 message "图片不能超过 5 MB"
    // 没有 file 字段 -> 400 message "请选择图片"
    // 每个请求都带管理员令牌，fake 调用次数为 0
}

@Test
void uploadRequiresAdminToken() throws Exception {
    // 无令牌 -> 401 code 2000
    // insertReader() + readerToken -> 403 code 2003
}

@Test
void storageFailureReturnsGeneric500WithoutDetails() throws Exception {
    // fake.failure = new IllegalStateException("oss-secret-bucket")
    // 断言 500 code 5000 message "服务端错误"，响应文本不包含 "oss-secret-bucket"
}
```

`GlobalExceptionHandlerTest` 增加两个直接用例：`MaxUploadSizeExceededException` 返回 400/code 1000/`图片不能超过 5 MB`；`MissingServletRequestPartException` 返回 400/code 1000/`请选择图片`。

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -q -pl blog-api -am test -Dtest=UploadApiTest,GlobalExceptionHandlerTest -Dsurefire.failIfNoSpecifiedTests=false`
Expected: FAIL，控制器不存在或接口 404。

- [ ] **Step 3: 实现控制器和异常处理**

- `AdminUploadController`（`@RestController`, `@RequestMapping("/api/admin/uploads")`）：
  - `@PostMapping public ApiResponse<UploadResponse> upload(@RequestParam("file") MultipartFile file) throws IOException`，调用 `uploadService.upload(file.getOriginalFilename(), file.getBytes())`。
  - `public record UploadResponse(String url) {}`。
- `GlobalExceptionHandler` 新增：
  - `@ExceptionHandler(MaxUploadSizeExceededException.class)` 返回 400、`ApiResponse.fail(ErrorCode.PARAM_INVALID, "图片不能超过 5 MB")`。
  - `@ExceptionHandler(MissingServletRequestPartException.class)` 返回 400、`ApiResponse.fail(ErrorCode.PARAM_INVALID, "请选择图片")`。
- 路由权限无需改：现有 `/api/admin/**` 规则覆盖上传接口。

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -q -pl blog-api -am test -Dtest=UploadApiTest,GlobalExceptionHandlerTest -Dsurefire.failIfNoSpecifiedTests=false`
Expected: PASS。

---

### Task 4: 前端 FormData 上传封装与上传接口

**Files:**
- Modify: `blog-web/src/api/http.ts`
- Modify: `blog-web/src/api/http.test.ts`
- Create: `blog-web/src/api/upload.ts`
- Test: `blog-web/src/api/upload.test.ts`

**Interfaces:**
- Consumes: 现有 `request<T>`、`setRequestHeaders`。
- Produces: `http.upload<T>(path: string, form: FormData): Promise<T>`；`uploadImage(file: File): Promise<{ url: string }>`。

- [ ] **Step 1: 写失败的 `http.test.ts` 和 `upload.test.ts` 用例**

`http.test.ts` 增加（`afterEach` 同时调用 `setRequestHeaders({})` 清理全局头）：

```ts
it('上传 FormData 时不设置 JSON 内容类型，并保留认证头', async () => {
  const fetchMock = respondWith(200, { code: 0, message: 'ok', data: { url: 'https://cdn.example.com/a.png' } })
  vi.stubGlobal('fetch', fetchMock)
  setRequestHeaders({ Authorization: 'Bearer t-1' })
  const form = new FormData()
  form.append('file', new File(['x'], 'a.png', { type: 'image/png' }))

  await http.upload('/api/admin/uploads', form)

  const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit]
  expect(path).toBe('/api/admin/uploads')
  expect(init.method).toBe('POST')
  expect(init.body).toBe(form)
  const headers = init.headers as Record<string, string>
  expect(headers.Authorization).toBe('Bearer t-1')
  expect(headers['Content-Type']).toBeUndefined()
  setRequestHeaders({})
})
```

`upload.test.ts` 覆盖：调用 `uploadImage(file)` 时向 `/api/admin/uploads` 发 `POST`，body 是包含 `file` 的 `FormData`，返回 `{ url }`；后端 400 时抛出带后端中文消息和 code 的 `ApiError`。

- [ ] **Step 2: 运行测试确认失败**

Run（工作目录 `blog-web`）：`npm test -- src/api/http.test.ts src/api/upload.test.ts`
Expected: FAIL，`http.upload` 或 `uploadImage` 不存在。

- [ ] **Step 3: 实现 `http.ts` 和 `upload.ts`**

- `http.ts`：`body` 为 `FormData` 时设置 `payload = body`，不设置 `Content-Type: application/json`；其他非 `undefined` 请求体保持 JSON 序列化。新增 `http.upload = <T>(path, form) => request<T>(path, 'POST', form)`。
- `upload.ts`：

```ts
import { http } from './http'

export interface UploadImageResponse {
  url: string
}

export function uploadImage(file: File) {
  const form = new FormData()
  form.append('file', file)
  return http.upload<UploadImageResponse>('/api/admin/uploads', form)
}
```

- [ ] **Step 4: 运行测试确认通过**

Run（工作目录 `blog-web`）：`npm test -- src/api/http.test.ts src/api/upload.test.ts`
Expected: PASS。

---

### Task 5: Markdown 解析、图片匹配、路径替换与光标插入工具

**Files:**
- Create: `blog-web/src/utils/markdownImport.ts`
- Test: `blog-web/src/utils/markdownImport.test.ts`
- Create: `blog-web/src/utils/markdownInsert.ts`
- Test: `blog-web/src/utils/markdownInsert.test.ts`

**Interfaces:**
- Consumes: 无（纯函数，不依赖网络/DOM）。
- Produces:
  - `interface LocalImageRef { target: string; fileName: string }`
  - `interface ParsedMarkdown { title: string; contentMd: string; localImages: LocalImageRef[] }`
  - `parseMarkdown(fileName: string, source: string): ParsedMarkdown`
  - `matchImageFiles(refs: LocalImageRef[], files: File[]): Map<string, File>`（key 为 `ref.target`，文件名不区分大小写匹配）
  - `replaceLocalImages(markdown: string, urls: ReadonlyMap<string, string>): string`（替换所有本地图片目标，保留 alt 和 title；远程地址和未提供替换的保持原样）
  - `insertImageMarkdown(content: string, start: number, end: number, url: string, alt: string): { content: string; cursor: number }`（位置越界时夹到 `[0, content.length]`，插入 `![alt](url)`，`cursor` 为插入后光标位置）

- [ ] **Step 1: 写失败的工具测试**

`markdownImport.test.ts` 至少覆盖：

```ts
it('把首个一级标题作为标题并从正文移除', () => {
  const parsed = parseMarkdown('sample.md', '# Java内存模型（JMM）\r\n\r\n## 1.概念\r\n\r\n正文')
  expect(parsed.title).toBe('Java内存模型（JMM）')
  expect(parsed.contentMd).toBe('## 1.概念\n\n正文')
})

it('没有一级标题时用文件名去掉扩展名', () => {
  const parsed = parseMarkdown('我的笔记.md', '\n\n## 小标题\n\n正文')
  expect(parsed.title).toBe('我的笔记')
  expect(parsed.contentMd).toBe('## 小标题\n\n正文')
})

it('识别本地图片、忽略远程地址并去重', () => {
  const md = '![a](C:\\Users\\h\\AppData\\Roaming\\Typora\\typora-user-images\\pic.png)\n' +
    '![b](assets/%E5%9B%BE.png?raw=1)\n' +
    '![c](https://example.com/a.png)\n' +
    '![e](C:\\Users\\h\\AppData\\Roaming\\Typora\\typora-user-images\\pic.png)'
  const refs = parseMarkdown('x.md', md).localImages
  expect(refs.map((r) => r.fileName)).toEqual(['pic.png', '图.png'])
})

it('按文件名不区分大小写匹配，并为重复目标的引用复用同一个文件', () => {
  const refs = [
    { target: 'a\\pic.png', fileName: 'pic.png' },
    { target: 'b\\PIC.PNG', fileName: 'PIC.PNG' },
  ]
  const file = new File(['x'], 'Pic.Png', { type: 'image/png' })
  const matched = matchImageFiles(refs, [file, new File(['y'], 'other.png', { type: 'image/png' })])
  expect(matched.get('a\\pic.png')).toBe(file)
  expect(matched.get('b\\PIC.PNG')).toBe(file)
})

it('替换所有本地图片路径并保留 alt 和 title', () => {
  const md = '![示意图](C:\\img\\pic.png "标题") 和 ![远程](https://x.com/a.png)'
  const result = replaceLocalImages(md, new Map([['C:\\img\\pic.png', 'https://oss.example.com/blog/a.png']]))
  expect(result).toBe('![示意图](https://oss.example.com/blog/a.png "标题") 和 ![远程](https://x.com/a.png)')
})
```

`markdownInsert.test.ts` 覆盖：在选中文本中间插入时替换选区、没有选区时插入到光标、位置超过末尾时追加到末尾、返回的 cursor 位于插入内容之后。

- [ ] **Step 2: 运行测试确认失败**

Run（工作目录 `blog-web`）：`npm test -- src/utils/markdownImport.test.ts src/utils/markdownInsert.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 实现两个工具文件**

- `markdownImport.ts`：
  - 统一 CRLF 为 LF；首个非空行为 `# 标题` 时提取标题并移除该行（含后续空行），否则标题为 `fileName` 去掉最后一个扩展名，正文保持（去掉开头空行）。
  - 用行内 Markdown 图片语法匹配 `![alt](target)`，兼容 `<target>` 和可选 title；远程判断 `/^(https?:)?\/\//i` 或 `/^data:/i`；本地引用取路径（解码 URI、去掉 `?`/`#` 后缀、把 `\` 当路径分隔符）的 basename，按 `target` 去重并保持出现顺序。
  - `replaceLocalImages` 用同一图片语法匹配并只替换 `urls` 中存在的 target；title 存在时保留（如 ` "标题"`）；`<target>` 替换为无尖括号的 URL。
- `markdownInsert.ts`：按 `start`/`end` clamp 后拼接 `![alt](url)`，返回新内容和 `from + snippet.length`。

- [ ] **Step 4: 运行测试确认通过**

Run（工作目录 `blog-web`）：`npm test -- src/utils/markdownImport.test.ts src/utils/markdownInsert.test.ts`
Expected: PASS。

---

### Task 6: Markdown 导入弹窗与文章列表入口

**Files:**
- Create: `blog-web/src/components/admin/MarkdownImportDialog.vue`
- Test: `blog-web/src/components/admin/MarkdownImportDialog.test.ts`
- Modify: `blog-web/src/pages/admin/AdminPostsView.vue`

**Interfaces:**
- Consumes:
  - `parseMarkdown(fileName, text)`, `matchImageFiles(refs, files)`, `replaceLocalImages(markdown, urls)`
  - `uploadImage(file)` from `../../api/upload`
  - `createPost(title)`, `saveDraft(postId, draft)`, `deletePost(postId)` from `../../api/admin`
- Produces: `<MarkdownImportDialog v-model="open" @imported="onImported">`；`imported` 参数为新建文章 `postId: string`；`AdminPostsView` 收到后 `router.push({ name: 'admin-post-edit', params: { id } })`。

- [ ] **Step 1: 写失败的弹窗组件测试**

测试用 `vi.mock('../../api/admin', ...)` 和 `vi.mock('../../api/upload', ...)`，挂载时安装 `ElementPlus`，通过 input `files` 属性选择 md/图片文件，等待 `flushPromises`。必须覆盖：

1. 无本地图片导入：选择 `# 标题\n\n正文` 的 md，点击 `[data-import-confirm]`；断言 `createPost('')` → `saveDraft('post-1', { title:'标题', slug:'', excerpt:'', contentMd:'正文', tags:'', featured:false })`，触发 `imported` 为 `'post-1'`，弹窗关闭。
2. 本地图片导入：md 含 `![图](C:\Users\h\...\pic.png)`；未匹配图片时确认按钮 `disabled`，选择 `pic.png` 后启用；mock `uploadImage` 返回 `{url:'https://oss.example.com/blog/2026/12/pic.png'}`；确认后 `uploadImage` 只调用一次，`saveDraft` 的 `contentMd` 含 `![图](https://oss.example.com/blog/2026/12/pic.png)`。
3. 同一图片被引用两次只上传一次：md 中两个相同 target 或两个不同路径但文件名相同，选择同一文件后断言 `uploadImage` 调用一次且两处都替换。
4. 上传失败：`uploadImage` reject `new Error('上传失败')`；点击确认后 `createPost` 未调用、弹窗显示 `上传失败`；再次点击时重新调用上传并在成功后创建文章。
5. 保存失败清理：`createPost` 返回 `'p1'`、`saveDraft` reject；断言调用 `deletePost('p1')`、不触发 `imported` 且显示错误。
6. 手动指定图片：点击/选择某行的图片 input 能替换该行匹配文件（可通过 `[data-image-row-input="0"]` 触发）。

- [ ] **Step 2: 运行测试确认失败**

Run（工作目录 `blog-web`）：`npm test -- src/components/admin/MarkdownImportDialog.test.ts`
Expected: FAIL，组件不存在。

- [ ] **Step 3: 实现 `MarkdownImportDialog.vue`**

- Props `modelValue: boolean`，emits `update:modelValue`、`imported`。
- `el-dialog` 中提供：
  - 选择 `.md,.markdown,text/markdown` 文件的按钮/隐藏 input（`data-import-md-input`），读取 `file.text()`，调用 `parseMarkdown(file.name, text)`；显示解析出的标题和本地图片列表。
  - 全局多选/拖入图片区域（`data-import-image-drop`、`data-import-image-input`，accept `image/*`、multiple）：只接收 `type.startsWith('image/')` 的文件，调用 `matchImageFiles` 自动匹配；每行显示引用路径、目标文件名、匹配状态，并提供 `data-image-row-input` 手动选择。
  - 未匹配任何本地图片时 `[data-import-confirm]` 禁用；上传中禁用；错误用 `el-alert` 或文本显示。
  - 确认流程：按 `localImages` 顺序取匹配文件；用 `Map<File, string>` 缓存已成功上传 URL（失败的文件不缓存，重试会重新上传）；用 `replaceLocalImages` 生成 `contentMd`；所有上传成功后 `createPost('')`，再 `saveDraft(id, { title: parsed.title, slug: '', excerpt: '', contentMd, tags: '', featured: false })`；成功 emit `imported(id)` 并关闭；`saveDraft` 失败时尽力 `await deletePost(id).catch(() => {})` 再显示错误。关闭/重新选 md 时清空解析、匹配和上传缓存。
  - 注意同步 Vue 响应式：匹配表用 `ref<Record<string, File>>({})` 或等价可更新结构，确保按钮 disabled 状态和列表状态随匹配变化。

- [ ] **Step 4: 接入 `AdminPostsView.vue`**

- 标题右侧增加“导入 Markdown”按钮，打开 `MarkdownImportDialog`；保留现有“新建文章”行为不变。
- `@imported="(id) => router.push({ name: 'admin-post-edit', params: { id } })"`。
- 导入弹窗关闭后文章列表页无需刷新（文章在新页面编辑）。

- [ ] **Step 5: 运行测试确认通过**

Run（工作目录 `blog-web`）：`npm test -- src/components/admin/MarkdownImportDialog.test.ts src/utils/markdownImport.test.ts`
Expected: PASS。

---

### Task 7: 编辑器图片上传（按钮/粘贴/拖拽）

**Files:**
- Modify: `blog-web/src/pages/admin/PostEditorView.vue`
- Test: `blog-web/src/pages/admin/PostEditorView.test.ts`

**Interfaces:**
- Consumes:
  - `insertImageMarkdown(content, start, end, url, alt)`
  - `uploadImage(file)` from `../../api/upload`
- Produces: 编辑器正文区支持按钮选择、粘贴图片、拖入图片；上传成功后在光标位置插入 `![alt](url)`，失败提示并保持正文不变。

- [ ] **Step 1: 写失败的 `PostEditorView.test.ts`**

使用真实 memory router（路由 `/admin/posts/:id/edit` + `/admin/posts`）和 `ElementPlus` 挂载；mock `../../api/admin`（`getDraft` 返回基础草稿，`saveDraft`、`publishPost`、`createPost` 可兜底）、`../../api/taxonomy`（`getTags` 返回 []）、`../../api/upload`（`uploadImage`）。测试覆盖：

1. 粘贴图片：获取原生 `textarea`，把光标设在已有正文中间，派发带 `clipboardData.files = [图片 File]` 的 `paste` 事件；断言 `uploadImage` 收到该 File，正文插入 `![文件名](url)` 且位置在光标处。
2. 粘贴非图片文件：`clipboardData.files = [text/plain File]`；断言 `uploadImage` 未调用，正文不变。
3. 上传失败：`uploadImage` reject `new Error('上传失败')`；断言正文不变、不插入 Markdown。
4. 拖拽图片：派发 `drop` 事件带 `dataTransfer.files = [图片 File]`；断言调用 `uploadImage` 并插入图片语法。
5. 点击“上传图片”按钮：触发隐藏 file input 的点击或选择图片后调用 `uploadImage`；`preview` 为 true 时按钮禁用/隐藏（按实现保持一致）。
6. 没有当前 textarea 选区（未聚焦/选区越界）时，图片语法追加到正文末尾（由 Task 5 的 `insertImageMarkdown` 保证，并在组件测试中覆盖一次）。

- [ ] **Step 2: 运行测试确认失败**

Run（工作目录 `blog-web`）：`npm test -- src/pages/admin/PostEditorView.test.ts`
Expected: FAIL，没有图片上传入口/调用。

- [ ] **Step 3: 实现编辑器图片上传**

- 获取原生 textarea：给 `el-input` 加 ref，读取组件实例的 `textarea` 或 `$el.querySelector('textarea')`。
- 工具栏增加“上传图片”按钮、隐藏 `<input type="file" accept="image/*" multiple>`、上传中状态文本（如“图片上传中…”）；`preview` 为 true 时禁用上传按钮/粘贴拖拽仍可只处理编辑模式。
- 编辑器正文外层容器处理 `paste`、`dragover.prevent`、`drop.prevent`：
  - 从 `clipboardData.files` / `dataTransfer.files` 取文件，仅过滤 `file.type.startsWith('image/')`。
  - 有图片时调用 `event.preventDefault()`，逐个 `await uploadImage(file)`，成功用 `insertImageMarkdown` 插入（alt 取文件名，去掉 `[`/`]`），更新 `form.contentMd`，`nextTick` 后设置 textarea 光标和焦点；上传失败 `ElMessage.error(e.message || '图片上传失败')`，不修改正文。
  - 无图片文件时不做上传且不阻止普通粘贴/文本行为。
- 保留现有保存、发布、dirty 逻辑不变。

- [ ] **Step 4: 运行测试确认通过**

Run（工作目录 `blog-web`）：`npm test -- src/pages/admin/PostEditorView.test.ts`
Expected: PASS。

---

### Task 8: 文档更新与全量验证

**Files:**
- Modify: `docs/01-design.md`（6.3 图片上传改为 `ImageStorage`/OSS，配置与安全说明去掉本地上传目录，补充 Markdown 导入）
- Modify: `docs/02-plan.md`（追加本次功能执行记录）
- Modify: `docs/03-api.md`（上传接口的 OSS 返回 URL、错误说明）
- Modify: `docs/deploy.md`（OSS 环境变量、Bucket 公开读、RAM 子账号权限、去掉 `blog-uploads` 备份提示或标明不再使用）
- Modify: `docker-compose.yml`（在 `blog-api.environment` 增加 OSS 环境变量占位 `BLOG_OSS_*`，不要把真实密钥写进仓库；其余现有配置不动）

- [ ] **Step 1: 更新文档**

按上面文件逐项同步当前实现；`docs/superpowers/specs/2026-12-14-markdown-import-and-image-upload-design.md` 保持状态“已确认”。

- [ ] **Step 2: 运行后端全量测试**

Run: `mvn test`
Expected: BUILD SUCCESS，所有后端模块测试通过（包含新增 `OssImageStorageTest`、`UploadServiceTest`、`UploadApiTest`、`GlobalExceptionHandlerTest`）。

- [ ] **Step 3: 运行前端类型检查、测试和构建**

Run（工作目录 `blog-web`）：

```bash
npm run typecheck
npm test
npm run build
```

Expected: 全部通过，无 TypeScript 错误，测试全部 PASS，构建成功。

- [ ] **Step 4: 检查工作区只改了计划内文件**

Run: `git status --short` 和 `git diff --check`（不执行提交/还原/暂存）。
Expected: `git diff --check` 无输出；新增/修改文件均在上述列表中，未覆盖用户已有改动。

---

### Task 9: Markdown 解析改用 markdown-it token 流

**Files:**
- Modify: `blog-web/src/utils/markdownImport.ts`
- Test: `blog-web/src/utils/markdownImport.test.ts`
- Modify: `docs/01-design.md`（补充导入解析使用 `markdown-it` token 流及代码块内图片不视为引用的说明）
- Modify: `docs/02-plan.md`（追加本次调整的执行记录）

**Interfaces:**
- Consumes: 已有依赖 `markdown-it`（`markdown-it` + `@types/markdown-it` 已在 `blog-web/package.json`，不新增依赖）。
- Produces（保持现有导出和签名不变，`MarkdownImportDialog.vue` 不需要改接口）：
  - `LocalImageRef { target: string; fileName: string }`
  - `ParsedMarkdown { title: string; contentMd: string; localImages: LocalImageRef[] }`
  - `parseMarkdown(fileName: string, source: string): ParsedMarkdown`
  - `matchImageFiles(refs: LocalImageRef[], files: File[]): Map<string, File>`
  - `replaceLocalImages(markdown: string, urls: ReadonlyMap<string, string>): string`

- [ ] **Step 1: 写失败的 markdown-it 解析测试**

在现有 `markdownImport.test.ts` 增加至少：

```ts
it('代码块和行内代码里的图片示例不当作本地图片，替换时也不改代码块', () => {
  const md = '![真图](C:\\real.png)\n\n```md\n![示例](C:\\fake.png)\n```\n\n`![行内](C:\\inline.png)`'
  const parsed = parseMarkdown('x.md', md)
  expect(parsed.localImages).toEqual([{ target: 'C:\\real.png', fileName: 'real.png' }])
  const result = replaceLocalImages(md, new Map([['C:\\real.png', 'https://oss.example.com/real.png']]))
  expect(result).toContain('![真图](https://oss.example.com/real.png)')
  expect(result).toContain('![示例](C:\\fake.png)')
  expect(result).toContain('`![行内](C:\\inline.png)`')
})

it('识别引用式图片并替换其引用定义', () => {
  const md = '![示意图][pic]\n\n[pic]: C:\\img\\ref.png "标题"'
  const parsed = parseMarkdown('x.md', md)
  expect(parsed.localImages).toEqual([{ target: 'C:\\img\\ref.png', fileName: 'ref.png' }])
  const result = replaceLocalImages(md, new Map([['C:\\img\\ref.png', 'https://oss.example.com/ref.png']]))
  expect(result).toContain('![示意图][pic]')
  expect(result).toContain('[pic]: https://oss.example.com/ref.png "标题"')
})

it('代码块里的井号不会被当成文章标题', () => {
  const parsed = parseMarkdown('笔记.md', '```md\n# 不是标题\n```\n\n正文')
  expect(parsed.title).toBe('笔记')
  expect(parsed.contentMd).toBe('```md\n# 不是标题\n```\n\n正文')
})
```

同时保留现有全部测试通过的语义（Windows 反斜杠路径、尖括号路径、可选 title、`%23`/`%3F`/`%2F` 文件名解码、坏编码回退、远程图片忽略、去重、替换保留 alt/title、尖括号去掉）。

- [ ] **Step 2: 运行测试确认新用例失败**

Run（工作目录 `blog-web`）：`npm test -- src/utils/markdownImport.test.ts`
Expected: FAIL，代码块图片被识别/引用式图片未识别/代码块标题被误判。

- [ ] **Step 3: 用 markdown-it token 流重写解析**

- 模块内创建 `new MarkdownIt({ html: false, linkify: false, breaks: false })`。
- 解析前统一 CRLF 为 LF。通过 `md.parse(normalized)` 的 token 流：
  - **标题**：找第一个非空行索引；仅当 token 流有 `heading_open`（`tag === 'h1'`，`map[0] === firstIndex`）且紧随的 `inline` token `content.trim()` 非空时，作为标题并从 `contentMd` 移除该标题行及后续空行；否则回退文件名去掉扩展名，正文从第一个非空行开始。代码块/引用里的 `#` 不会被当作标题。
  - **本地图片**：遍历 token 的 `children`，收集 `type === 'image'` 的 token（`attrGet('src')`，引用式图片由 markdown-it 解析出 src；代码块/围栏/缩进代码/行内代码不会产生 image token）。忽略 `http://`、`https://`、`//`、`data:`；按规范化解码后的 target 去重并保持顺序。
  - **target 与文件名**：`markdown-it` 会把 Windows 反斜杠规范化为 `%5C`；对 target 做安全的 `decodeURIComponent` 得到规范 target（失败保留原值），使 Windows 路径还原为 `C:\...` 并与现有测试期望一致；`fileName` 从原始 token src 计算：先去真实查询串/锚点（`?`/`#`），按 `[\\/]` 分段安全 `decodeURIComponent`（失败保留原段），再把解码出的 `\`/`/` 作为分隔符取最后一段。
  - **替换**：`replaceLocalImages` 仍基于源码文本替换，但必须利用 token 行范围排除围栏代码块/缩进代码块（代码块里的图片文本保持不变）；对行内图片语法按规范化解码后的 target 查 `urls`，保留 alt/title，去掉 `<...>`；同时支持引用式定义行 `[id]: target`（保留缩进、标签、可选 title，替换 target 为 URL）。远程或没有映射的引用保持原样。
- 不修改 `MarkdownImportDialog.vue` 的调用方式；不新增 npm 依赖；保持无 DOM/网络依赖的纯函数。

- [ ] **Step 4: 运行测试确认通过**

Run（工作目录 `blog-web`）：`npm test -- src/utils/markdownImport.test.ts src/components/admin/MarkdownImportDialog.test.ts`
Expected: PASS。

- [ ] **Step 5: 更新文档并做全量验证**

- `docs/01-design.md`：在 Markdown 导入说明中补充解析使用已有 `markdown-it` token 流、代码块/行内代码中的图片示例不作为本地图片处理，支持引用式图片。
- `docs/02-plan.md`：追加 2026-12-14 解析方式调整记录和验证结果。
- Run（工作目录 `blog-web`）：`npm run typecheck`、`npm test`、`npm run build`；Run（根目录）：`git diff --check`。
- Expected: 全部通过；不得执行 git add/commit/reset/stash/clean。

---

## 手工验收（实现完成且用户提供 OSS 配置后）

1. 配置 `BLOG_OSS_ENDPOINT`、`BLOG_OSS_BUCKET`、`BLOG_OSS_ACCESS_KEY_ID`、`BLOG_OSS_ACCESS_KEY_SECRET`、`BLOG_OSS_PUBLIC_BASE_URL`（Bucket 公开读），启动后端和前端。
2. 用 `bolg-md/Java内存模型（JMM）.md` 在后台“导入 Markdown”，选择 Typora 图片后确认，检查编辑器正文中的图片地址为 OSS URL 且预览正常。
3. 在编辑器中分别用按钮、粘贴、拖拽上传图片，保存并发布文章，打开读者文章页确认图片正常显示。
4. 验证后台上传需要登录，未登录/读者令牌无法上传。
