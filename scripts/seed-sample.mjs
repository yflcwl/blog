// 本机核对页面用的样例数据（在项目根目录执行 node scripts/seed-sample.mjs，后端需已启动）：定稿原型中的 6 篇文章和 3 个分类，另加 6 篇短文用来核对翻页。
// 用法：node blog-seed.mjs   （后端需已启动）
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const BASE = 'http://localhost:8080'
const yml = readFileSync('D:/JavaProject/blog/blog-api/src/main/resources/application-dev.yml', 'utf8')
const password = yml.match(/admin:\s*\n\s*username:\s*admin\s*\n\s*password:\s*"?([^"\n]*)"?\s*\n/)[1]
const dbPassword = yml.match(/datasource:[\s\S]*?password:\s*"?([^"\n]*)"?\s*\n/)[1]

async function api(path, method = 'GET', body, token) {
  const response = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const envelope = await response.json()
  if (envelope.code !== 0) {
    throw new Error(`${method} ${path}: ${envelope.message}`)
  }
  return envelope.data
}

const { token } = await api('/api/admin/auth/login', 'POST', { username: 'admin', password })

const existing = Object.fromEntries((await api('/api/admin/categories', 'GET', undefined, token)).map((item) => [item.name, item.id]))
const categories = {}
for (const [name, slug] of [['设计', 'design'], ['前端', 'frontend'], ['随笔', 'notes']]) {
  categories[name] = existing[name] ?? (await api('/api/admin/categories', 'POST', { name, slug, sort: 0 }, token)).id
}

const code = (lang, text) => '```' + lang + '\n' + text + '\n```'

const posts = [
  {
    slug: 'seasalt-glacier-notes', category: '设计', featured: true, tags: '毛玻璃, 海盐冰川, 浅色美学', date: '2026-12-06',
    title: '海盐冰川配色手记：浅色毛玻璃如何兼顾通透与可读性',
    excerpt: '纯蓝色界面容易显得单调，而将荧光蓝与蒂芙尼蓝以 70/20/10 的比例融入浅色磨砂玻璃，既保留清澈的呼吸感，又让长文阅读毫不费力。',
    content: `## 为什么浅色毛玻璃需要“双色光晕”

在浅色系网页设计中，玻璃材质本身是无色的，它的灵动感完全来自于底层透出的光线层次。如果底层只有单一的蓝色，磨砂玻璃很快就会显得发闷、缺乏变化。

引入蒂芙尼蓝（\`#66D4C8\`）作为柔和的氛围底色，再以荧光蓝（\`#05A5FA\`）精准点亮交互焦点，整张画布就像阳光照在果冻海面上一样，层次自然舒展。

> 真正的通透感不是把所有元素都做成半透明，而是让 70% 的纯净留白去托起 30% 的微光细节。

## 三层空间纵深与不透明度策略

为了让页面既有玻璃质感又不影响阅读，我将整站划分为三个清晰的深度层级：底层固定不动的弥散光斑、中层 65% 不透明度的文章卡片，以及独立阅读页中高达 84% 不透明度的纯白磨砂纸页。

${code('css', ':root {\n  --color-primary: #05A5FA;\n  --color-secondary: #66D4C8;\n  --glass-bg: rgba(255, 255, 255, 0.65);\n  --glass-reading: rgba(255, 255, 255, 0.84);\n}')}

### 各层的取值

| 层级 | 不透明度 | 用途 |
|---|---|---|
| 卡片 | 65% | 列表中的文章卡片 |
| 纸页 | 84% | 文章正文 |

## 克制的微交互与移动端适配

卡片悬浮时只需轻盈上浮 4px，并将边框柔和过渡到半透明荧光蓝，避免夸张的缩放和跳动。在手机端则适当收窄光斑范围、隐藏右侧悬浮目录，确保小屏幕依然清爽流畅。`,
  },
  {
    slug: 'intersection-observer-toc', category: '前端', tags: 'JavaScript, 性能优化, 交互细节', date: '2026-11-21',
    title: '用原生 IntersectionObserver 实现零卡顿的阅读目录跟随',
    excerpt: '文章详情页的悬浮目录（TOC）如果直接绑定高频滚动计算，很容易引起重排掉帧。分享一种轻量、顺滑且支持平滑定位的实现思路。',
    content: `## 传统 scroll 监听的痛点

早期我们习惯在 \`window.onscroll\` 里遍历所有标题并调用 \`getBoundingClientRect()\`，每次滚动都会触发同步布局计算，在长文章里非常容易产生微妙的卡顿。

## 更优雅的滚动高亮逻辑

通过合理的节流或观察器，只在标题穿过视口上方 20% 阈值线时切换激活态，同时配合 CSS 的 \`scroll-margin-top\`，点击目录跳转时标题不会被顶部悬浮导航栏遮挡。

${code('js', "const headings = document.querySelectorAll('.prose-glacier h2');\nheadings.forEach((el, idx) => {\n  el.id = 'sec-' + idx;\n});")}

> 好的交互细节就像空气，读者不会特意注意到它，却会在整个阅读过程中感到无比顺手。

## 与顶部阅读进度条协同工作

将目录高亮与顶部 2px 渐变进度条结合，读者既能直观感知全文进度，又能随时在不同章节之间自由穿梭，这正是独立文章页远胜于侧边小抽屉的地方。`,
  },
  {
    slug: 'chinese-longform-typography', category: '设计', tags: '排版, 浅色美学, 阅读体验', date: '2026-10-18',
    title: '中文长文排版微调：行高、字宽与浅色代码块的平衡',
    excerpt: '为什么有些博客打开就想静下心读完，而有些却让人感到压迫？聊聊 740px 阅读容器、1.8 倍行高与浅冰灰代码块背后的视觉心理学。',
    content: `## 控制单行字数，减少视线折行疲劳

在宽屏显示器上，如果正文不限制最大宽度，读者眼球需要大幅度左右扫视，很容易在换行时读串行。将主阅读纸页控制在 \`740px\` 左右，每行恰好容纳 36 至 42 个汉字，是中文阅读最舒适的黄金区间。

## 为什么浅色博客更适合浅灰代码块

很多浅色网站会在正文里直接嵌入一块纯黑背景的代码块，强烈的明暗反差会瞬间打断阅读节奏。改用浅冰灰磨砂底色配深蓝灰代码文字，整页的视觉温度会统一得多。

> 排版是对读者最温柔的礼貌，它让文字自己说话，而不是用花哨装饰去抢夺注意力。`,
  },
  {
    slug: 'minimal-blog-architecture', category: '前端', tags: '极简, 架构, JavaScript', date: '2026-09-05',
    title: '告别过度工程化：个人博客架构的极简主义思考',
    excerpt: '折腾过复杂的微服务和重型脚手架之后，最终还是回到了轻量、纯粹、打开即写的静态架构。把时间还给真正值得记录的内容。',
    content: `## 写博客的初心是表达，而不是运维

我曾经花过整整两周时间给个人博客搭建 Docker 容器、数据库和后台管理系统，结果上线后半年只写了三篇文章，因为每次更新都要先处理依赖升级和证书续期。

## 单一数据源带来的清晰感

当所有页面视图都由一份干净的状态对象驱动时，无论是首页筛选、标签聚合还是独立文章页切换，代码都像散文一样容易维护：

${code('js', 'function openArticle(id) {\n  state.previousTab = state.activeTab;\n  state.activeTab = "article";\n  state.currentArticleId = id;\n  renderApp();\n  window.scrollTo({ top: 0, behavior: "smooth" });\n}')}`,
  },
  {
    slug: 'winter-seaside-walk', category: '随笔', tags: '慢生活, 海盐冰川, 日常', date: '2025-12-14',
    title: '冬日海边散步与一杯微咸的海盐拿铁',
    excerpt: '十二月的海风比想象中清澈，没有夏日的喧闹人群，只有浅蓝色的天际线和缓慢退去的潮水。记录一个彻底放空的周末午后。',
    content: `## 冬天的海比夏天更像一面镜子

午后两点走到栈道尽头，阳光斜斜地洒在海面上，近处的海水泛着淡淡的蒂芙尼青，远处则融入清亮的浅蓝天空。这也是我给这个博客取名“海盐冰川”的灵感来源。

## 给生活留出一点“无用”的空白

在海边小店点了一杯温热的海盐拿铁，没有带笔记本电脑，只是安静地看了半小时潮起潮落。有时候，最好的灵感恰恰诞生在什么都不想的瞬间。

> 慢下来并不是停滞不前，而是为了听清自己内心真正的节奏。`,
  },
  {
    slug: '2025-year-in-review', category: '随笔', tags: '年终总结, 慢生活, 阅读体验', date: '2025-11-02',
    title: '2025 年终回顾：在代码与设计之间寻找自己的节奏',
    excerpt: '回望过去一整年读过的书、写过的页面与走过的弯路。学会对不必要的焦虑说再见，专注于打磨真正让自己心动的小作品。',
    content: `## 从追求“炫技”到追求“耐看”

这一年最大的审美转变，是不再盲目追逐暗黑赛博风或复杂的 3D 动效，而是开始欣赏克制、明亮、经得起反复打开的浅色界面。

## 新年的三个小约定

第一，保持每月至少写两篇认真打磨的长文；第二，多读纸质书，少刷碎片化的信息流；第三，继续把这座海盐冰川数字花园照顾得干净、温暖、常青。`,
  },
]

for (let i = 1; i <= 6; i++) {
  const names = ['设计', '前端', '随笔']
  posts.push({
    slug: `sample-${i}`,
    category: names[i % 3],
    tags: '示例',
    date: `2025-0${i}-15`,
    title: `示例文章 ${i}`,
    excerpt: '用来核对列表翻页、归档分组和分类筛选的示例文章。',
    content: `## 第一节\n\n这是第 ${i} 篇示例文章的正文。\n\n## 第二节\n\n正文结束。`,
  })
}

const sql = []
for (const post of posts) {
  const { id } = await api('/api/admin/posts', 'POST', { title: post.title }, token)
  await api(`/api/admin/posts/${id}/draft`, 'PUT', {
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    contentMd: post.content,
    categoryId: categories[post.category],
    tags: post.tags,
    featured: Boolean(post.featured),
  }, token)
  await api(`/api/admin/posts/${id}/publish`, 'POST', undefined, token)
  sql.push(`UPDATE post SET published_at = '${post.date} 10:00:00' WHERE id = ${id};`)
}

// 发布时间统一是“现在”，按文章原来的日期改回去，归档页才能看到跨年分组
execFileSync('docker', ['exec', 'mysql8', 'mysql', '-ublog', `-p${dbPassword}`, 'blog', '-e', sql.join('\n')], { stdio: ['ignore', 'ignore', 'ignore'] })

await api('/api/admin/auth/logout', 'POST', undefined, token)
console.log(`已写入 ${posts.length} 篇文章`)
