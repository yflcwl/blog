/**
 * 技术项目展示数据。
 *
 * 新增项目时，在 projects 数组中按期望的展示顺序追加一项，填写以下字段：
 * - slug：稳定且唯一的项目标识
 * - name：项目名称
 * - summary：一句话说明项目用途
 * - stack：技术栈数组，按声明顺序展示
 * - repoUrl（可选）：公开仓库地址，仅支持有效的 HTTP/HTTPS 地址
 * - demoUrl（可选）：在线演示地址，仅支持有效的 HTTP/HTTPS 地址
 * - relatedPostSlugs（可选）：相关文章的 slug 数组，展示时自动去重并保持配置顺序
 *
 * 修改本文件后，开发环境会自动热更新；生产环境需要重新执行 `npm run build` 并刷新/部署生成的静态资源后生效。
 *
 * 注意：本文件内容会打包进前端代码，对所有访问者公开可见。
 * 请只填写确认可以公开的资料，不要写入私有仓库地址、内部文档链接、凭据或其他敏感信息。
 */
export interface ProjectItem {
  slug: string
  name: string
  summary: string
  stack: string[]
  repoUrl?: string
  demoUrl?: string
  relatedPostSlugs?: string[]
}

export const projects: ProjectItem[] = []
