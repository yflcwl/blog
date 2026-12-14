# 网上很火的“圣诞树代码”调研笔记

> 调研时间：2026-12-13（圣诞节前 12 天）  
> 调研范围：2023–2026 年抖音、小红书、B站、微博、CSDN、GitHub 上传播的“圣诞树代码”  
> 调研方法：中文/英文搜索 + GitHub 仓库与 raw 文件核对 + Wayback Machine 存档 + `ffprobe` 媒体探测 + Chromium 实跑  
> 一句话结论：**“圣诞树代码”不是一个东西。它至少包括 6 种实现或伪装；其中传播最广的一类“AE 圣诞树”，代码里只有一个 `<video>`。**

---

## 0. 先给结论

1. **真正有传播度的版本，至少有三条主线**：2014 年就出现的 Canvas 2D 伪 3D 粒子树（2021–2024 年被反复包装成“抖音同款”）、Python `turtle` 分形树（2021–2023 年教学/送礼场景）、2025 年由 Gemini 3 生成的 Three.js + MediaPipe 手势粒子树（2025–2026 年 AI 创作潮）。
2. **“抖音超火 3D 圣诞树”多数不是真 3D**。2014 年那版用 200 个离屏 canvas 贴图、一个随机游走粒子云、按深度排序和绕 Y 轴旋转，就做出了“体积感”；代码压缩后只有 1KB 左右。
3. **2025 年的爆点不是“代码有多难”，而是“AI 让不会写代码的人也能做出来”**。原作者自述是“国内某厂 AI 产品经理，无 Coding 基础”，2025-11-29 凌晨 2 点用 Gemini 3 生成了一个单文件 HTML；随后二创、教程、GitHub 仓库在两周内大量出现。
4. **最典型的“视频冒充代码”案例**：CSDN《2026最新HTML圣诞树代码（含动态音效）！！》的“完整代码”只有一个 `<video>`，播放 `tianfeng.space` 上的 `1.mp4`；没有任何 `<canvas>`、`<svg>`、`AudioContext` 或 `requestAnimationFrame`。目前能追到的最早出处是 2022-12-16 的《AE圣诞树代码》。
5. **安全上，最大的风险不是 HTML，而是 exe/msi/压缩包/网盘**。公开报道里能找到借“圣诞礼物/圣诞装饰”名义传播的锁屏木马，以及同样通过 exe/压缩包传播的银狐木马、RedLine 钓鱼；我没有找到能独立核实、专门命名为“圣诞树代码”的样本，但传播链路完全一致，不能因为“只是个圣诞树”就放松警惕。

---

## 1. 为什么每年都会火

### 1.1 极低的复制成本，极高的“完成感”

这类内容最常用的话术是“新建记事本 → 粘贴 → 后缀改成 `.html` → 双击”。它把“编程”压缩成一个 30 秒的仪式，任何人都有机会复现。

- 2014 年的 Canvas 版把核心代码压缩到 1KB 左右，复制粘贴即可运行（[cnblogs](https://www.cnblogs.com/xkzy/p/3939908.html)）。
- 2021 年的掘金文章直接把步骤写成“新建文本 → 打开记事本粘贴代码 → 将后缀 txt 改为 html → 双击打开”（[掘金](https://juejin.cn/post/7044724351261769742)）。
- 2022 年的原始“AE 圣诞树”文章也是同样的四步：“新建记事本 → 粘贴 → 改后缀 → 查看效果”（[Wayback 存档](https://web.archive.org/web/20240422185527id_/https://tianfeng.space/660.html)）。

对非程序员来说，这种“我也能做一个”的参与感，比代码本身更有吸引力。

### 1.2 情绪价值：不是画树，是送礼物

“程序员的浪漫”是这类内容的核心叙事。树只是载体，真正的卖点是：

- 可以写名字/祝福语（Python `t.write("Merry Christmas")`，[阿里云文章](https://developer.aliyun.com/article/1126302)）；
- 可以放照片（2025 年手势树支持上传“memories”，[原作者仓库](https://github.com/echoezy9527/christmas-tree-generated-by-gemini-3)）；
- 可以配背景音乐（2025 年版本支持上传 BGM，同上）；
- 可以发给她/他，作为“低成本但花心思”的礼物。

这解释了为什么它总在 12 月复活：它不是技术需求，是节日社交需求。

### 1.3 短视频的“可拍摄性”

圣诞树代码天然适合拍成 10–20 秒的竖屏视频：

- 画面有强对比：黑底、金色/绿色、发光、雪花；
- 有运动：旋转、粒子聚合/散开、镜头环绕；
- 有交互：手势一抓，树炸开；再一握，树合拢；
- 有结果：最后出现“Merry Christmas”或照片。

2025 年的手势树尤其适合：摄像头前张开手，粒子散开；握拳，粒子聚成树。这个动作本身就是一个“视频钩子”，不需要解释代码。

### 1.4 信息差与引流经济

大多数人不会看源码，只看到视频里的效果。于是“视频冒充代码”成了一种稳定的流量生意：

- 文章标题写“2026最新HTML圣诞树代码”，正文放一个 `<video>`；
- 代码里塞四个悬浮按钮：微信文章、UC 网盘、迅雷网盘、微店（[CSDN 案例](https://blog.csdn.net/Xixi0864/article/details/144696051)）；
- B 站视频说“源码我已经打包好啦，三连+留言带走”（[B站 2024-12-04](https://www.bilibili.com/video/BV1Jzi2Y8EFb/)）；
- CSDN 文章写“关注博主即可阅读全文”。

这条链路里，代码只是引流素材；真正的商品是关注、私信、网盘、付费模板。

### 1.5 2025–2026：AI 把门槛降到 0，平台挑战赛再推一把

2025 年 11 月，Gemini 3 可以直接生成一个完整的单文件 WebGL 应用。原作者在 README 里写得很直白：

> “本人为国内某厂 AI 产品经理，无 Coding 基础。于北京时间 2025 年 11 月 29 日凌晨 2 点，使用 Gemini 3 手搓了此 HTML 文件……技术含量本身不高，主要是创意的分享。”  
> ——[原作者仓库 README](https://github.com/echoezy9527/christmas-tree-generated-by-gemini-3)

这句话本身就是 2025 年这波传播的最好注脚：**门槛从“会写 Three.js”降到“会写提示词”**。随后：

- B 站出现大量“Gemini 3 手势圣诞树”教程/二创，单条 3.4 万、1.5 万、1.2 万播放（[1](https://www.bilibili.com/video/BV1xkmqBKESs/)、[2](https://www.bilibili.com/video/BV181qeBgE9Q/)、[3](https://www.bilibili.com/video/BV1n5SbBgEKZ/)）；
- GitHub 上同题材仓库在 2025-12-03 至 2025-12-06 密集出现（[electronicminer](https://github.com/electronicminer/gesture-Christmas_tree-3d_with_photo)、[Timo8848](https://github.com/Timo8848/gesture-Christmas_tree-3d_with_photo)）；
- 2026 年，B 站“AI 创造公开赛”直接把“送你一颗圣诞树”做成挑战赛；其中“B站圣诞树，每播放一次多一片叶子”拿到 18.2 万播放（[B站 2026-12-02](https://www.bilibili.com/video/BV1F9kezWETX/)）。

2026 年的玩法更进一步：**树的叶子数 = 视频播放量**。你每看一次，Toy 里的树就多一片叶子。这把“看视频”变成了“养树”，传播闭环非常强。

### 1.6 年度仪式：同一套内容，每年改个年份

最典型的证据是那篇 CSDN 文章：

- 2024-12-24 首次发布；
- 2026-11-24 修改，当前标题是《2026最新HTML圣诞树代码（含动态音效）！！》；
- 正文代码一行没变，仍然是 2022 年的 `<video>`。

（[文章页面](https://blog.csdn.net/Xixi0864/article/details/144696051)）

每年 11–12 月，搜索量上来，旧文章改个年份就能再吃一波流量。GitHub 上也能看到同样的周期：2026-11-21 至 2026-12-06 仍有多个 `christmas-tree-v17.6` 仓库创建（[1](https://github.com/Hwescon/christmas-tree-v17.6)、[2](https://github.com/laylay-m/christmas-tree-v17.6)、[3](https://github.com/XINDONGZHIWEI798/christmas-tree-v17.6)）。

---

## 2. 爆火版本盘点

先给一张速查表。星数/播放量均为 2026-12-13 页面显示，会随时间变化。

| 版本 | 时间 | 技术/形态 | 传播证据 | 一手来源 |
|---|---|---|---|---|
| Canvas 伪 3D 粒子树（“抖音同款”） | 2014 起，2021–2024 反复翻红 | HTML5 Canvas 2D + 200 个离屏贴图 + 深度排序 | cnblogs 4.17 万阅读；掘金 1,990 阅读；B站 6,423 播放；CSDN 9.6k 阅读 | [cnblogs](https://www.cnblogs.com/xkzy/p/3939908.html) |
| Python turtle 分形树 | 至少 2021-12 起 | Python 3 + `turtle`（tkinter） | 2021-12-17 CSDN；2021-12-23 掘金；2023-01 阿里云 | [阿里云](https://developer.aliyun.com/article/1126302) |
| SVG + GSAP 线稿树 | 2022-12 | SVG + GSAP 3.11 + MorphSVG/DrawSVG/MotionPath/Physics2D | GitHub 65 star / 16 fork | [SakuraLQY/MerryChristmas](https://github.com/SakuraLQY/MerryChristmas) |
| Gemini 3 手势 3D 粒子树 | 2025-11-29 起 | Three.js + MediaPipe Hands + Bloom | 原作者 178 star；同题材 514 star、1.3k star；B站多个万级播放 | [原作者仓库](https://github.com/echoezy9527/christmas-tree-generated-by-gemini-3) |
| “AE-圣诞树”视频冒充代码 | 2022-12-16 起，2024/2026 翻新 | 一个 `<video>` 播放 9 秒 mp4 | 2024 版约 1 万 / 8.5k 阅读；2026 年仍在更新 | [CSDN 案例](https://blog.csdn.net/Xixi0864/article/details/144696051) |
| B站“每播放一次多一片叶子”Toy | 2026-12-02 | B站 Toy + 播放量联动（具体实现未公开，至少我没找到源码） | 18.2 万播放 | [B站](https://www.bilibili.com/video/BV1F9kezWETX/) |
| 双螺旋 11 行圣诞树 | 2013-12-25 | Canvas 2D + 参数方程 + 透视投影 | GitHub 2.5k star / 244 fork | [anvaka/atree](https://github.com/anvaka/atree) |
| C/C++ EasyX 圣诞树 | 长期存在 | EasyX / Win32 GDI / 控制台字符 | B站教程常年有流量；2025-12-06 单条 2,763 播放 | [B站](https://www.bilibili.com/video/BV1NG2WBxEWm/) |

### 2.1 2014 Canvas 伪 3D 粒子树：被叫了十年“抖音同款”

目前能查到的较早完整版本，是 cnblogs 用户“虚空之眼”在 **2014-08-27 17:11** 发布的《html5 3D圣诞树源码》，页面阅读 4.17 万（[链接](https://www.cnblogs.com/xkzy/p/3939908.html)）。页面 `<meta name="generator" content="回车桌面" />`，说明它可能来自“回车桌面”的素材站，但更早的原始作者没有署名。

2021-12-23，掘金文章《抖音同款,html5写的3D逼真圣诞树外加python无延迟的豪华圣诞树》把这套代码和 Python 版放在一起，阅读 1,990（[链接](https://juejin.cn/post/7044724351261769742)）。2022-12-21，B站《【附源码】花1分钟教你超火的圣诞树代码》6,423 播放（[链接](https://www.bilibili.com/video/BV1jV4y1w7JB/)）。2023 年，CSDN《抖音超火圣诞树代码，源码分享》把它改名为“html53D逼真圣诞树”，阅读 9.6k（[链接](https://blog.csdn.net/weixin_63239008/article/details/128446484)）。

这套代码的 CSS、`<canvas id="c" height="356" width="446">`、`textarea`、`.nav`、`.block-outer` 与 2014 年版本完全一致，可以确认是同源转载。

### 2.2 Python turtle 分形树：最适合“零基础送礼物”

至少从 2021-12-17 起，CSDN 上就出现了完整版本，作者自述“改写了一段 Python 画圣诞树的代码”（[CSDN](https://blog.csdn.net/weixin_54633657/article/details/121995562)）。2021-12-23 的掘金文章把它标成“取消延迟秒出图版 / 全网最强无延迟版”（[掘金](https://juejin.cn/post/7044724351261769742)）。2023-01-04，阿里云开发者社区又发了一遍完整代码（[阿里云](https://developer.aliyun.com/article/1126302)）。

它的传播逻辑和 Canvas 版不同：Canvas 版靠“视觉冲击”，Python 版靠“我能学会”。代码只有几十行，用递归画树，用随机数挂彩灯，用 200 个六角星当雪花，最后写一句 `Merry Christmas`。对编程初学者来说，这是最容易获得成就感的一版。

### 2.3 SVG + GSAP 线稿树：真正的“前端动画”路线

GitHub 仓库 [SakuraLQY/MerryChristmas](https://github.com/SakuraLQY/MerryChristmas) 有 65 star、16 fork，文件头署名 **Tina Huang，2022-12-09**。它不是粒子树，而是一棵用 SVG 路径画出来的线稿树：

- 用 `DrawSVGPlugin` 让线条“长”出来；
- 用 GSAP 时间线编排树体、星星、文字的出场顺序；
- 用 `MotionPathPlugin` 让光点沿树枝路径移动；
- 用 `Physics2DPlugin` 做挂饰掉落；
- 用 canvas 画背景星空，用 DOM 的 `❆` 字符做雪花。

这是一个“设计驱动”的版本，视觉上更像贺卡，而不是 3D 大片。它的价值在于：**不依赖 WebGL，也能做出高级感**。

### 2.4 2025 Gemini 3 手势树：这一波真正的“顶流”

2025-11-29 凌晨，原作者用 Gemini 3 生成了一个单文件 HTML；随后她在国内平台发布录屏，收获大量关注。由于很多人直接使用/二创她的代码，甚至有人反过来指责她是“盗版”，她最终在开发同学协助下把代码正式上传 GitHub（[README](https://github.com/echoezy9527/christmas-tree-generated-by-gemini-3)）。

这个版本的核心不是“树”，而是“交互”：

- 握拳 → 粒子聚合成树（TREE）；
- 张开五指 → 粒子散开成星空（SCATTER）；
- 捏合拇指和食指 → 选中一张照片并放大（FOCUS）；
- 手掌左右/上下移动 → 旋转/俯仰视角。

它把“圣诞树”从一张静态图，变成了一个可以用身体控制的 3D 场景。对短视频来说，这是天然的爆款素材。

同题材仓库的星数很能说明传播规模：

- 原作者仓库：178 star / 54 fork（[链接](https://github.com/echoezy9527/christmas-tree-generated-by-gemini-3)）；
- `moleculemmeng020425/christmas-tree`：1.3k star / 474 fork，React + R3F + MediaPipe（[链接](https://github.com/moleculemmeng020425/christmas-tree)）；
- `Timo8848/gesture-Christmas_tree-3d_with_photo`：514 star / 106 fork，Three.js + MediaPipe，带 GitHub Pages 演示（[链接](https://github.com/Timo8848/gesture-Christmas_tree-3d_with_photo)）；
- `electronicminer/gesture-Christmas_tree-3d_with_photo`：126 star（[链接](https://github.com/electronicminer/gesture-Christmas_tree-3d_with_photo)）。

二创/独立实现的星数超过原作者仓库，说明这一波的传播主要发生在“教程、二创、模板”层，而不是单一仓库。

### 2.5 2026 B站“叶子树”：把播放量变成树的生长

2026-12-02，B站 UP 主“当代披萨”发布《BilibiliToy | B站圣诞树，每播放一次多一片叶子》，18.2 万播放（[链接](https://www.bilibili.com/video/BV1F9kezWETX/)）。玩法很巧妙：

> “有多少播放量，打开 Toy 后就有多少叶子。”  
> ——视频简介

它把“视频播放量”变成了“树的叶子数”，观众每看一次，树就长大一点。配合 B 站“AI 创造公开赛”和“送你一颗圣诞树”挑战，形成了“看视频 → 点进 Toy → 分享 → 更多播放 → 更多叶子”的闭环。

这是 2026 年最值得注意的新形态：**圣诞树不再只是一个作品，而是一个可增长、可互动的平台玩具**。具体技术实现未公开，不能确定是 Canvas 还是 WebGL；但它的传播机制比代码本身更值得研究。

### 2.6 经典开源：anvaka 的双螺旋树（2.5k star）

如果你想要“数学上最漂亮”的版本，推荐 [anvaka/atree](https://github.com/anvaka/atree)：2.5k star、244 fork、MIT，2013-12-25 创建。README 说它“based on reddit story”，核心只有 11 行：

- 树由两条螺旋线组成；
- 每个点用参数方程生成，再做 3D 透视投影；
- 用 `alpha` 模拟深度；
- 没有 WebGL、没有贴图、没有库。

它还有 C/SDL2、SmallBASIC、CoffeeScript、Wolfram 等移植版本（[README](https://github.com/anvaka/atree)）。这是“用数学画树”的典范，适合在博客里讲原理。

### 2.7 重点案例：一个 `<video>` 如何变成“2026 最新 HTML 圣诞树代码”

这是本次调研最值得写的一个案例。它不是“代码写得好不好”，而是“根本没有代码”。

#### 2.7.1 证据链：从 2022 到 2026

| 时间 | 页面 | 关键事实 |
|---|---|---|
| 2022-12-16 12:37 | `tianfeng.space/660.html`《AE圣诞树代码》 | 作者 TianFeng；两段“代码”都只有一个 `<video>`；视频文件 `圣诞树1.mp4` / `1.mp4`；页面标题直接写“AE” |
| 2022-12-16 14:05 | CSDN `weixin_62403633`《AE圣诞树代码》 | 1 万阅读；正文写“首发网站 天风的人工智能小站”；原样转载 |
| 2024-11-28 17:13 | CSDN `2401_85648342`《HTML圣诞树代码（含动态音效）》 | 约 1 万阅读；加入“HTML5/CSS3/JS/Web Audio API”技术栈描述；代码里加四个悬浮引流按钮 |
| 2024-12-04 16:23 | B站《【附源码】2024年圣诞节快到啦～超有爱的圣诞树代码》 | 6,527 播放；简介“源码我已经打包好啦～需要的小伙伴三连+留言” |
| 2024-12-24 15:41 | CSDN `Xixi0864`《2026最新HTML圣诞树代码（含动态音效）！！》 | 8.5k 阅读、13 赞、2 评论；代码与 2024-11-28 版一致；2026-11-24 修改，当前标题为 2026 版 |
| 2026-12-13 | 原站 | 调研时域名无法解析；即使能打开，视频 URL 也已失效 |

来源：[tianfeng 原始页 Wayback 存档](https://web.archive.org/web/20240422185527id_/https://tianfeng.space/660.html)、[2022 CSDN 转载](https://blog.csdn.net/weixin_62403633/article/details/128341347)、[2024 CSDN 转载](https://blog.csdn.net/2401_85648342/article/details/144115359)、[2026 CSDN 转载](https://blog.csdn.net/Xixi0864/article/details/144696051)、[B站 2024-12-04](https://www.bilibili.com/video/BV1Jzi2Y8EFb/)。

补充：你提到的 `2401_85648342/article/details/144115359` 是 **2024-11-28** 的版本，不是源头；它比 2022-12-16 的 tianfeng 原帖晚了近两年。2024 年这一轮里，它可能是较早的转载，但更早的 2022 CSDN 版（`weixin_62403633`）已经明确标注“首发网站 天风的人工智能小站”。它与 2024-12-24 的 `144696051` 代码、四个链接完全一致，属于**同一套模板的转载/洗稿**，不是两个独立实现。

时间线非常清楚：**2022 年原版 → 2024 年加技术话术和引流按钮 → 2026 年换个年份继续用**。

#### 2.7.2 代码尸检：它到底有多少“代码”

2026 版给出的“完整代码”如下（节选；`<a>` 的 style 省略为 `...`）：

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>AE-圣诞树</title>
    <style>
        html,body{ margin:0; width:100%; height:100%; }
        #main{ position:absolute; top:0; left:0; }
        #video1{ width:100%; height:100%; }
        .hidden{ display:none; }
    </style>
</head>
<body>
    <a href="https://mp.weixin.qq.com/s/oxLqXBcLCT8ij67DjkW2kw" ...>制作</a>
    <a href="https://drive.uc.cn/s/4819fdecb8a24" ...>代码</a>
    <a href="https://pan.xunlei.com/s/VNlDcB3ABz0oNSOEv5mpSE_tA1?pwd=97rw#" ...>合集</a>
    <a href="https://shop1619956412.v.weidian.com/?userid=1619956412&spider_token=2720" ...>红包</a>

    <div id="main">
        <video id="video1" muted="muted" autoplay="autoplay" loop="loop"
               src="https://tianfeng.space/wp-content/uploads/2022/12/1.mp4">
        </video>
    </div>
</body>
<script type="text/javascript">
    $(function(){
        var video = document.getElementById("video1");
        video.src = "";
        video.play();
    });
</script>
</html>
```

（[CSDN 2026 版](https://blog.csdn.net/Xixi0864/article/details/144696051)；2024 版代码相同，链接相同）

逐行看：

1. **没有 `<canvas>`、没有 `<svg>`、没有 `requestAnimationFrame`**。整个“画面”就是一个 `<video>`。
2. **`<title>` 写的是 `AE-圣诞树`**，直接暴露了它是 After Effects 模板。
3. **没有 `AudioContext`**。文章说“Web Audio API 实现点击装饰品触发音效”，代码里一行音频代码都没有；唯一的声音是 mp4 自带的 AAC 音轨。
4. **`$(function(){...})` 依赖 jQuery，但页面没有引入 jQuery**。按浏览器语义，`$` 未定义会直接抛 `ReferenceError`，回调根本不会执行。
5. **如果好心补上 jQuery，反而会更糟**：回调执行 `video.src = ""`，把视频源清空，然后 `video.play()`。我在 Chromium 里实测：`currentSrc` 为空、`readyState=0`、`error.code=4`（`MEDIA_ERR_SRC_NOT_SUPPORTED`），`play()` 抛 `NotSupportedError`。
6. **所以它在没有 jQuery 的干净页面里能播，恰恰是因为 bug 没被执行**。这是一个“负负得正”的巧合：没有 jQuery → 回调不执行 → `src` 保留 → 视频能播；补了 jQuery → 回调执行 → 视频被清空 → 不能播。

第 5 点的实测结果：

```
currentSrc: ""
readyState: 0
networkState: 3
errorCode: 4
playErr: NotSupportedError: Failed to load because no supported source was found.
```

（2026-12-13，Chromium 实测，测试页为本地 HTML + 同样的 `video.src=""` + `play()` 逻辑）

#### 2.7.3 视频本身是什么

我把原站存档的 `1.mp4` 下载下来，用 `ffprobe` 看：

```
codec_name=h264
width=1920
height=1080
r_frame_rate=60/1
duration=9.031995
size=6483609
bit_rate=5742792
```

- 1920×1080、60fps、9.03 秒循环；
- H.264 视频 + AAC 音轨；
- 6.48MB；
- 画面是白色/银色针叶树，挂蓝色和金色球，雪花飘落，镜头环绕；
- 第 0.5 秒几乎全黑，只有右下角一串蓝色光点；第 4 秒树体占满画面；第 7.5 秒镜头继续环绕。

（[Wayback 存档 mp4](https://web.archive.org/web/20250314202727id_/https://tianfeng.space/wp-content/uploads/2022/12/1.mp4)；原 URL 现已无法访问）

这不是浏览器实时渲染能轻易达到的画质：画面看起来有景深、体积光、粒子雪、金属材质和镜头运动。原始博客直接叫它“AE 圣诞树”，所以最合理的解释是：**它是 After Effects（可能配合 Element 3D/C4D/Blender）预渲染的 3D 视频模板**。具体用了哪个软件、哪个模板，文件里没有元数据，无法确认；原始博客也没有署名模板作者。

#### 2.7.4 为什么能骗到人

- **视觉太强**：9 秒的 3D 渲染，比大多数手写 Canvas 树好看一个量级。
- **话术太顺**：标题“2026最新”、技术栈“HTML5/CSS3/Web Audio API”、步骤“新建记事本→改后缀”，每一步都像真的。
- **代码够长**：悬浮按钮 + 样式 + 视频标签，复制出来有几十行，非程序员不会逐行读。
- **平台背书**：CSDN 8.5k 阅读、13 赞、2 评论；B 站 6,527 播放；搜索“圣诞树代码”很容易排到前面。
- **变现闭环**：微信文章、UC 网盘、迅雷网盘、微店四个按钮，把流量导向私域和付费素材。

#### 2.7.5 结论

这不是“用代码画圣诞树”，而是“用视频冒充代码，再用代码引流”。

- 视频本身没有问题；用 AE/Blender 做 9 秒圣诞树动画，是正常的内容创作。
- 问题在于：把它标成“HTML 代码”、承诺“复制粘贴就能运行”、用“源码”名义收集关注/私信/网盘/付费。
- 即使把 jQuery 补上、把视频 URL 修好，它也不会“画”出树；它只会播放一段别人做好的视频。

---

## 3. 各版本原理与代码

### 3.1 Canvas 伪 3D 粒子树（2014）

**运行环境**：任何现代浏览器；HTML5 Canvas 2D；零依赖。

**核心思路**：

1. **预渲染光斑**：创建 200 个 canvas（主画布 446×356，其余 32×32 贴图），用多层半透明圆点叠出发光光斑；这些是“粒子贴图”，不是每帧实时画圆。
2. **随机游走生成粒子云**：用 `x += sin(R)*3 + random*6-3`、`y += random*16-8`、`z += sin(R-11)*3 + random*6-3` 生成一串 3D 坐标；粒子数量随 `k` 增长，形成树形云团。
3. **按深度排序**：每帧计算 `A = sin(D-11)`，用 `(m[2]-l[2])*A + (l[0]-m[0])*sin(D)` 作为排序键，近似实现绕 Y 轴旋转后的画家算法。
4. **投影到 2D**：`x' = 207 + x*A + z*sin(D)`，`y' = y/2`；`D += 0.02` 每帧递增，形成旋转。
5. **文字**：当画到第 2000 个粒子时，`fillText('Merry Christmas!', 16, 345)`。

原版核心被压缩成一行，下面是按语义展开的可读版（不是原文件逐字）：

```js
// D 是当前旋转角，sprites 是预渲染的光斑数组
const A = Math.sin(D - 11);
particles.sort((m, l) => (m[2] - l[2]) * A + (l[0] - m[0]) * Math.sin(D));

for (let i = 0; i < particles.length; i++) {
  const p = particles[i];              // [x, y, z, sizeIndex]
  ctx.drawImage(
    sprites[p[3] + 1],                 // 预渲染的 32×32 光斑
    207 + p[0] * A + p[2] * Math.sin(D),
    p[1] >> 1
  );
  if (i === 2000) ctx.fillText('Merry Christmas!', 16, 345);
}
D += 0.02;                             // 下一帧再转一点
```

来源：[cnblogs 2014 原文](https://www.cnblogs.com/xkzy/p/3939908.html)。

**为什么它看起来像 3D**：

- 粒子本身有大小/亮度差异，模拟远近；
- 深度排序让前面的光斑遮住后面的；
- 绕 Y 轴旋转让树“转”起来；
- 黑色背景 + 发光贴图掩盖了没有真实光照的缺陷。

**它的局限**：

- 画布固定 446×356，不会自适应；
- 没有真实透视缩放，只是 2D 位移 + 排序；
- 放大后像素感明显；
- 原版还带一个 `toggle()`，会访问 `top.document.getElementsByTagName('frameset')[0]`；单独打开 HTML 时如果触发它会报错。这个函数与树无关，直接删掉即可。

我在 Chromium 里把画布放大到 640×640 实跑了 2014 原版的核心代码：无 console error，画面是一棵绿色粒子树，带红/黄彩灯、白色雪点和 `Merry Christmas!` 文字。它确实能跑，也确实有“节日感”，但和“3D 逼真”不是一回事。

### 3.2 Python turtle 分形树（2021–2023）

**运行环境**：Python 3 + 标准库 `turtle`（依赖 tkinter）；不需要 `pip install`。

**核心思路**：

- 用递归函数 `tree(d, s)` 画树：先画长度为 `s` 的树干，再递归画左/中/右三根分支；分支长度分别乘以 0.8、0.5、0.5，形成自相似结构。
- 每次分叉时调用 `drawlight()`：以 1/30 的概率画红色/橙色小圆，模拟彩灯。
- 树顶画五角星；树底随机撒 200 个小装饰；再画 200 个六角雪花；最后写 `Merry Christmas`。

核心递归（完整版见[阿里云文章](https://developer.aliyun.com/article/1126302)）：

```python
import turtle as t
from turtle import *
import random as r

n = 100.0
t.delay(0)
t.tracer(0)
screensize(bg='black')

def drawlight():
    if r.randint(0, 30) == 0:
        color('tomato'); circle(6)
    elif r.randint(0, 30) == 1:
        color('orange'); circle(3)
    else:
        color('dark green')

def tree(d, s):
    if d <= 0:
        return
    forward(s)
    tree(d - 1, s * .8)
    right(120)
    tree(d - 3, s * .5)
    drawlight()
    right(120)
    tree(d - 3, s * .5)
    right(120)
    backward(s)

tree(15, n)
t.done()
```

**关键点**：

- `t.tracer(0)` 关闭自动刷新，`t.delay(0)` 去掉每步延迟；否则 turtle 会一笔一笔地慢慢画，几分钟都画不完；
- `backward(s)` 让画笔回到分叉点，保证递归是“深度优先”的树，而不是一条折线；
- `right(120)` 的三叉结构是分形树的关键；换成 90° 会变成另一种形态；
- 如果 `tracer(0)` 后画面空白，在 `done()` 前加 `t.update()`。

**常见坑（真实存在）**：

1. **转载丢行**：掘金版本的代码块第一行只剩下一个 `import`，`import turtle as t` 被吞掉了。直接运行会在 `t.delay(0)` 处报：

   ```
   NameError: name 't' is not defined. Did you mean: 'ht'?
   ```

   我实测过这个错误。修复方法：在文件开头补上 `import turtle as t`。

2. **窗口一闪而过**：没有 `t.done()` / `t.mainloop()`，脚本跑完窗口就关。
3. **太慢**：没有 `tracer(0)` 时，递归 + 200 个雪花会慢到怀疑人生。
4. **tkinter 缺失**：Linux 上可能需要 `sudo apt install python3-tk`；macOS 自带 Python 的 tkinter 可能有问题，建议用官方 Python。
5. **字体**：`Comic Sans MS` 在 Linux 上可能不存在，换 `Arial` 或 `DejaVu Sans`。

**为什么适合教学**：

- 代码短，逻辑直观；
- 递归、循环、随机数、函数调用都能讲到；
- 立刻有视觉反馈；
- 可以改颜色、改文字、改雪花数量，适合课堂互动。

### 3.3 SVG + GSAP 线稿树（2022）

**运行环境**：浏览器；GSAP 3.11.3 + DrawSVG/MotionPath/Physics2D/EasePack（文件里也内联了 MorphSVG，但主时间线未见 `morphSVG` 调用）；单文件 162KB。

**核心思路**：

1. 用 SVG 路径画出树干、树枝、星星、挂饰；
2. 用 `MotionPathPlugin.getRawPath('.treePath')` 采样路径点；
3. 用 `createParticles()` 克隆 SVG 小图形，沿路径移动；
4. 用 `gsap.timeline()` 编排“树自己长出来”的动画；
5. 用 `physics2D` 让挂饰以随机速度/角度/重力掉落；
6. 用 `flicker()` 随机改变透明度，模拟灯光闪烁；
7. 背景 canvas 画星空，DOM 的 `❆` 字符做雪花。

核心代码（来自 [Christmas-line.html](https://raw.githubusercontent.com/SakuraLQY/MerryChristmas/main/Christmas-line.html)）：

```js
const treePath = MotionPathPlugin.getRawPath('.treePath')[0];

const mainTl = gsap.timeline();
mainTl.to('.pContainer, .sparkle', {
  duration: 6,
  motionPath: { path: '.treePath', autoRotate: false },
  ease: 'linear'
});

// 掉落粒子：随机速度/角度/重力
gsap.to(p, {
  duration: 2,
  physics2D: {
    velocity: gsap.utils.random(-23, 23),
    angle: gsap.utils.random(-180, 180),
    gravity: gsap.utils.random(-6, 50)
  },
  scale: 0,
  rotation: gsap.utils.random(-123, 360),
  ease: 'power1'
});
```

**为什么好看**：

- 线稿本身有设计感，不像粒子树那样“糊”；
- DrawSVG 的“生长”动画有叙事感；
- MotionPath 让光点沿着树枝跑，像真的灯带；
- Physics2D 让挂饰掉落有重量感。

**重要坑：授权**。

文件里内联的 `DrawSVGPlugin 3.10.4` 明确写着：

```
*** DO NOT DEPLOY THIS FILE ***
This is a trial version that only works ...
```

`MorphSVG`、`DrawSVG`、`Physics2D` 都是 GreenSock Club 插件，不是免费的 GSAP 核心。个人本地玩可以，商用/公开发布需要购买授权，或者换成开源实现（如 SVG `stroke-dasharray` 动画 + 自己写物理）。

另外，这个文件 162KB，大部分是压缩过的 GSAP 插件代码；想改树形，找 `.treePath` 的 SVG `d` 属性，而不是改 JS。

### 3.4 Three.js + MediaPipe 手势树（2025）

**运行环境**：浏览器；Three.js 0.160.0（importmap/CDN）；MediaPipe Tasks Vision 0.10.3；摄像头；建议本地 HTTP 服务器。

**核心思路**：

1. **树体**：1500 个粒子 + 2500 个尘埃，按螺旋圆锥分布；
2. **散开态**：每个粒子还有一个球面随机坐标；
3. **每帧插值**：根据 `TREE/SCATTER/FOCUS` 模式，在两组坐标之间 lerp；
4. **材质/灯光**：`MeshStandardMaterial` + `RoomEnvironment` + 金色/蓝色 SpotLight；
5. **后期**：`UnrealBloomPass` 做辉光；
6. **手势**：MediaPipe `HandLandmarker` 检测 21 个手部关键点，映射到模式切换；
7. **照片**：上传图片 → 纹理 → 挂在树上；捏合放大。

树体坐标的核心公式（来自[原作者 HTML](https://raw.githubusercontent.com/echoezy9527/christmas-tree-generated-by-gemini-3/main/%E5%9C%A3%E8%AF%9E%E6%A0%91.html)）：

```js
let t = Math.random();
t = Math.pow(t, 0.8);                 // 底部更密
const y = t * H - H / 2;              // H = 树高
let rMax = R * (1.0 - t);             // R = 底部半径，随高度线性收缩
if (rMax < 0.5) rMax = 0.5;
const angle = t * 50 * Math.PI + Math.random() * Math.PI;
const r = rMax * (0.8 + Math.random() * 0.4);
posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
```

散开态用球面均匀采样：

```js
const theta = Math.random() * Math.PI * 2;
const phi = Math.acos(2 * Math.random() - 1);
posScatter.set(
  rScatter * Math.sin(phi) * Math.cos(theta),
  rScatter * Math.sin(phi) * Math.sin(theta),
  rScatter * Math.cos(phi)
);
```

辉光：

```js
const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  1.5, 0.4, 0.85
);
bloom.threshold = 0.7;
bloom.strength = 0.45;
bloom.radius = 0.4;

composer.addPass(new RenderPass(scene, camera));
composer.addPass(bloom);
```

手势判定（来自原文件 `processGestures`）：

```js
const lm = result.landmarks[0];
const pinch = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y);
const tips = [lm[8], lm[12], lm[16], lm[20]];
const avg = tips.reduce((s, p) =>
  s + Math.hypot(p.x - lm[0].x, p.y - lm[0].y), 0) / 4;

if (pinch < 0.05) {
  mode = 'FOCUS';          // 拇指+食指捏合：抓照片
} else if (avg < 0.25) {
  mode = 'TREE';           // 手指离手腕近：握拳
} else if (avg > 0.4) {
  mode = 'SCATTER';        // 手指离手腕远：张开
}
```

**为什么它看起来“贵”**：

- `RoomEnvironment` 给金属/玻璃材质提供了环境反射；
- 金色 + 蓝色 SpotLight 打出冷暖对比；
- Bloom 让高光溢出，产生“电影感”；
- 照片是双面渲染的拍立得，带边框和发光；
- 粒子在 TREE/SCATTER 之间平滑插值，像“呼吸”。

**性能真相**：

- 原版是 1500 个 `THREE.Mesh` + 2500 个尘埃 `Mesh`，没有用 `InstancedMesh`；4000 个 draw call 在桌面端能跑，移动端可能卡。
- React 版（[moleculemmeng020425](https://github.com/moleculemmeng020425/christmas-tree)）改用 `points` + 自定义 shader：15,000 个树叶粒子一次绘制，`gl_PointSize` 按透视缩放，`AdditiveBlending` 叠加，性能更好。

React 版的核心 shader 逻辑：

```glsl
// vertex
vec3 finalPos = mix(position, aTargetPos + noise, t);
vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
gl_PointSize = (60.0 * (1.0 + aRandom)) / -mvPosition.z;
gl_Position = projectionMatrix * mvPosition;

// fragment
float r = distance(gl_PointCoord, vec2(0.5));
if (r > 0.5) discard;
gl_FragColor = vec4(mix(uColor * 0.3, uColor * 1.2, vMix), 1.0);
```

（来源：[App.tsx](https://raw.githubusercontent.com/moleculemmeng020425/christmas-tree/main/src/App.tsx)）

**常见坑**：

1. **`file://` 打不开**：ES module + importmap 在本地文件下容易被 CORS 拦；用 `python -m http.server 8000` 或 Vite。
2. **摄像头权限**：`getUserMedia` 需要 HTTPS 或 localhost；浏览器会弹权限框，用户拒绝后要有鼠标兜底（原作者 2025-12 版加了鼠标模式）。
3. **模型/WASM 下载**：MediaPipe 的 `hand_landmarker.task` 和 WASM 从 CDN 拉，国内网络可能慢；可以下载到本地。
4. **CDN 版本**：Three.js 的 addons 路径必须和主包版本一致，否则 `UnrealBloomPass` 会报错。
5. **移动端性能**：4000 个 Mesh + Bloom 对手机不友好；减少粒子数、关闭 Bloom 或改用 points。
6. **照片隐私**：上传的照片默认在浏览器内存里；如果你改代码把它发到服务器，就是另一回事了。用之前看 Network 面板。

### 3.5 anvaka 双螺旋树：11 行数学（2013）

**运行环境**：浏览器 Canvas 2D；零依赖；MIT。

**核心思路**：

- 圣诞树不是“画”出来的，而是一条螺旋线：半径随角度线性增大，高度也随角度线性增大，自然形成圆锥；
- 两条螺旋线错开角度，叠加成树；
- 每个点做 3D 透视投影；
- 用 `alpha` 模拟深度，越远越淡。

核心代码（逐字来自 [index.js](https://raw.githubusercontent.com/anvaka/atree/master/index.js)）：

```js
function getPointByAngle(theta, factor, angleOffset, rate) {
  var x = theta * factor * Math.cos(theta + angleOffset);
  var z = -theta * factor * Math.sin(theta + angleOffset);
  var y = rate * theta;

  var point = projectTo2d(x, y, z);
  point.alpha = Math.atan((y * factor / rate * 0.1 + 0.02 - z) * 40) * 0.35 + 0.65;
  return point;
}

function projectTo2d(x, y, z) {
  return {
    x: xScreenOffset + xScreenScale * (x / (z - zCamera)),
    y: yScreenOffset + yScreenScale * ((y - yCamera) / (z - zCamera))
  };
}
```

参数：

```js
var thetaMax = 6 * Math.PI;
var rate = 1 / (2 * Math.PI);   // 每转一圈，高度增加 1
var factor = rate / 3;
```

**为什么优雅**：

- 没有贴图、没有光照、没有深度缓冲，纯靠参数方程 + 透视除法；
- 两条螺旋线就能形成“树”的轮廓；
- 11 行核心代码，适合讲“数学如何变成画面”；
- 有 C/SDL2、SmallBASIC、Wolfram 等移植，说明思路可跨语言。

**适合博客的点**：

- 可以先放一张 `x = θ·f·cos(θ)`、`z = -θ·f·sin(θ)` 的图，解释“螺旋线 + 线性半径 = 圆锥”；
- 再讲透视投影 `x/(z-zCamera)`；
- 最后加一点颜色/透明度，就能得到一棵树。

### 3.6 C/C++ EasyX、终端 ASCII 与 2026 手写 Canvas

**C/C++ EasyX**：

B 站有大量“C 语言圣诞树”教程，典型流程是：

```c
#include <graphics.h>
#include <conio.h>

int main() {
    initgraph(800, 600);
    BeginBatchDraw();
    while (!kbhit()) {
        cleardevice();
        // 1. 画 12 层绿色三角形
        // 2. 随机画彩球
        // 3. 更新雪花粒子
        FlushBatchDraw();
        Sleep(16);
    }
    EndBatchDraw();
    closegraph();
    return 0;
}
```

（这是示意代码，不是某一份原版逐字；EasyX 官方文档：[easyx.cn](https://easyx.cn/)）

- 需要 Visual Studio + EasyX 图形库；
- `BeginBatchDraw/FlushBatchDraw` 解决闪烁；
- `Sleep(16)` 控制约 60fps；
- 常见坑：字符集/Unicode、`graphics.h` 路径、VS 版本、EasyX 安装。
- 2025-12-06 的 B 站教程 2,763 播放，简介写“源码看置顶评论”（[链接](https://www.bilibili.com/video/BV1NG2WBxEWm/)）——这也是典型的“视频 + 评论区/网盘发源码”模式。

**终端 ASCII**：

- 用 ANSI 颜色 + 循环打印 `*`、`/`、`\`、`o`；
- 用 `usleep`/`Sleep` 做闪烁；
- 零依赖，适合 SSH/终端彩蛋；
- 代表仓库：[sergiolepore/ChristBASHTree](https://github.com/sergiolepore/ChristBASHTree)（400 star / 110 fork）。

**2026 手写 Canvas 的“上限”**：

[laylay-m/christmas-tree-v17.6](https://github.com/laylay-m/christmas-tree-v17.6) 是一个 2026-11-29 创建的个人项目（2 star，不是爆款），但 README 把 Canvas 2D 的工程细节写得很清楚：

- 约 2,500 个树体粒子；
- 6,000–8,400 个雪原圆点；
- 手动透视投影：`s = focal / (dist - z)`；
- 按 `depth` 排序保证遮挡；
- 32px 径向渐变精灵画针叶，叠加后融成针叶簇；
- 四条倾斜星带绕树飞；
- 12 层、每层 8–13 条枝条；
- Web Audio 合成《Jingle Bells》作为兜底；
- 零依赖、单文件、离线可用。

它证明了：**不用 Three.js，只用 Canvas 2D，也能做出非常精致的树**，但代码量和调试成本远高于“复制粘贴 1KB 代码”。

### 3.7 同样效果，用代码怎么做？选型表

| 目标 | 推荐路线 | 关键技术 | 代码量/成本 | 交互性 |
|---|---|---|---|---|
| 10 秒朋友圈/抖音视频 | Blender / AE 预渲染 | 3D 建模、材质、景深、粒子雪、镜头环绕 | 1–3 天；画质最高 | 无 |
| 网页贺卡/礼物 | Three.js + Bloom | 圆锥粒子、深度排序/透视、后期辉光、照片纹理 | 1 天；需要 CDN/本地服务器 | 旋转、缩放、上传照片 |
| 博客彩蛋/轻量嵌入 | Canvas 2D + 预渲染光斑 | 粒子云、深度排序、绕 Y 轴旋转 | 2 小时；<10KB | 旋转、点击 |
| 零基础教学 | Python turtle | 递归、随机数、`tracer(0)` | 30 分钟 | 无 |
| 终端彩蛋 | ANSI / Bash | 循环、颜色码、延时 | 10 分钟 | 无 |
| 平台互动 Toy | Canvas/WebGL + 平台 API | 播放量/点赞数驱动树生长 | 1–2 天；需要平台接口/审核 | 点击、分享、生长 |

**建议**：

- 如果你要的是“视频里的效果”，最省钱的是 Blender/AE 预渲染，然后老实标“视频模板”，不要冒充代码。
- 如果你要的是“网页里能转、能交互”，Three.js + Bloom 是性价比最高的路线；粒子数控制在 2k–15k。
- 如果你要的是“博客里放一个小彩蛋”，Canvas 2D 预渲染光斑 + 深度排序足够，体积小、无依赖。
- 如果你要的是“教学生/送朋友”，Python turtle 最合适；记得补 `import turtle as t`。

---

## 4. 如何运行

### 4.1 Canvas 2014 版

**环境**：浏览器；零依赖。

**步骤**：

1. 新建 `tree.html`；
2. 粘贴 2014 版代码（[cnblogs](https://www.cnblogs.com/xkzy/p/3939908.html)）；
3. 双击打开。

**常见坑**：

- 原版固定 446×356；想放大，改 `<canvas width="446" height="356">`，或 CSS `width: 640px; height: auto`；
- 原版带 `toggle()`，会访问 `top.document` 的 `frameset`；单独打开时如果触发它会报错，删掉即可；
- 从 CSDN 复制时，可能混入 `.nav`、`textarea`、`block-outer` 等无关样式，不影响运行，但会让页面出现白条；
- 如果画面全黑，检查 `setInterval(..., 1)` 是否被浏览器节流；后台标签页会降频，切到前台即可。

### 4.2 Python turtle 版

**环境**：Python 3；标准库 `turtle`（tkinter）。

**步骤**：

```bash
python tree.py
```

**常见坑**：

- 第一行必须是 `import turtle as t`；很多转载把它吞了，导致 `NameError: name 't' is not defined`；
- `tracer(0)` 后如果空白，在 `t.done()` 前加 `t.update()`；
- 窗口一闪而过：确认最后有 `t.done()`；
- Linux 缺 tkinter：`sudo apt install python3-tk`；
- 字体 `Comic Sans MS` 不存在时，换成 `Arial`。

### 4.3 SVG + GSAP 版

**环境**：浏览器；文件自带 GSAP 插件，无需安装。

**步骤**：

1. 下载 [Christmas-line.html](https://raw.githubusercontent.com/SakuraLQY/MerryChristmas/main/Christmas-line.html)；
2. 双击打开；
3. 想改文字，搜索 `MyLable` / `Merry Christmas`。

**常见坑**：

- 文件 162KB，内联了 GSAP 插件；不要再用 CDN 重复引入；
- `DrawSVGPlugin` 是 trial 版，文件里写着 `DO NOT DEPLOY THIS FILE`；商用/公开发布要买 Club 授权；
- 想改树形，改 SVG `.treePath` 的 `d` 属性，不要改压缩过的 JS；
- 雪花是 DOM `❆`，大量雪花可能影响性能；可以改 `snow()` 里的数量。

### 4.4 Three.js + MediaPipe 版（原作者单文件）

**环境**：Chrome/Edge；摄像头；本地 HTTP 服务器；能访问 CDN。

**步骤**：

```bash
# 把 圣诞树.html 放到一个目录
python -m http.server 8000
# 打开 http://localhost:8000/圣诞树.html
```

**常见坑**：

- `file://` 下 ES module/importmap 可能被 CORS 拦；用本地服务器；
- 摄像头权限：HTTPS 或 localhost；拒绝后用鼠标模式；
- MediaPipe 的 WASM/模型从 CDN 拉，国内网络可能慢；可下载到本地改路径；
- Three.js 主包和 addons 版本要一致；
- 首次加载要等模型下载，页面可能黑屏几秒；
- 手机端性能：减少粒子数/关闭 Bloom。

### 4.5 React + R3F 版

**环境**：Node.js 18+；npm。

**步骤**：

```bash
npm install
npm run dev
```

**照片**：

- 放到 `public/photos/`；
- 封面 `top.jpg`，树身 `1.jpg`、`2.jpg`……；
- 改 `src/App.tsx` 里的 `TOTAL_NUMBERED_PHOTOS`（默认 31）。

（[README](https://github.com/moleculemmeng020425/christmas-tree)）

**常见坑**：

- README 说“45,000+ 粒子”，但 `CONFIG` 里是 `foliage: 15000`、`ornaments: 300`、`elements: 200`、`lights: 400`；以代码为准，别被宣传数字误导；
- 照片太大/太多会卡；单张建议 <500KB；
- 浏览器需要摄像头权限；如果没有摄像头，需要自己加鼠标/按钮兜底（原作者的 2025-12 单文件版有鼠标模式）；
- `npm install` 可能因为网络慢失败；换镜像源。

### 4.6 C/C++ EasyX 版

**环境**：Visual Studio（2019/2022）+ EasyX。

**步骤**：

1. 安装 EasyX（[easyx.cn](https://easyx.cn/)）；
2. 新建 Win32 控制台/GUI 项目；
3. `#include <graphics.h>`；
4. 用 `initgraph`、`BeginBatchDraw`、`FlushBatchDraw`、`closegraph`。

**常见坑**：

- `graphics.h` 找不到：EasyX 没装到当前 VS 版本；
- 字符集/Unicode：项目属性里改；
- 窗口闪：用批量绘制；
- **exe 风险**：别人发给你的“圣诞树.exe”不要直接运行；见第 5 节。

---

## 5. 安全提醒：圣诞树不会偷东西，但“圣诞树.exe”可能会

### 5.1 exe / msi / 压缩包 / 网盘：真正的风险区

公开报道里，借圣诞节名义传播恶意文件不是新鲜事。下面几条不都是圣诞主题，但传播手法（exe/msi/加密压缩包/社交群/网盘）完全适用于“圣诞树代码”：

- **2015-12-23，腾讯电脑管家**：大量恶意程序借“圣诞节”名义在社交平台传播，伪装成“圣诞礼物”“圣诞装饰”“圣诞快乐”等文件；运行后电脑被锁屏，要求向指定账户付款才能解锁，还会设置开机自启动。  
  （[腾讯电脑管家](https://guanjia.qq.com/news/n3/1797.html)）
- **2025-11-12，北京大学计算中心“银狐”木马通告**：攻击者在微信群发布 `.exe` 文件，或用 `.msi`、加密压缩包伪装；一旦运行，计算机被植入“银狐”木马，可被远程控制、窃密。通告还特别提醒：“带密码的加密压缩包并不代表内容安全”。  
  （[北大通告](https://cc.pku.edu.cn/notice/632.html)）
- **2025-12-10，新华社**：提醒警惕伪装成办公文件、压缩包、二维码的木马病毒，尤其是陌生发送人发来的文件。  
  （[新华社](https://www.news.cn/politics/20251210/46444f2601f948be9975a50484a8c575/c.html)）
- **百度百科“圣诞节病毒”**：借圣诞节名义传播的恶意程序统称，早期代表是 Navidad，通过邮件/社交平台传播。  
  （[百度百科](https://baike.baidu.com/item/%E5%9C%A3%E8%AF%9E%E8%8A%82%E7%97%85%E6%AF%92/3747036)）

需要说明：**我没有找到能独立核实、专门命名为“圣诞树代码”的恶意样本**。所以不能写“某年某地抓获圣诞树木马”这种没有证据的话。但风险链路是成立的：

- “圣诞树代码”是热门搜索词；
- 搜索结果里大量“源码打包/网盘/三连留言/关注阅读全文”；
- 网盘里可能是 `.exe`、`.msi`、加密压缩包；
- 用户以为“只是个圣诞树”，就双击了。

**建议**：

1. 优先要**源码**（`.html`/`.py`/`.js`），不要 `.exe`；
2. 必须运行 exe 时，先传 [VirusTotal](https://www.virustotal.com/) 或 Windows Defender 扫描；
3. 在虚拟机/沙箱/备用机里运行，不要用工作机；
4. 不要关闭 SmartScreen/杀毒软件；
5. 不要为了方便而“以管理员身份运行”；
6. 网盘链接要看清域名，不要下载“解压密码在公众号”的加密包；
7. 如果已经运行并出现锁屏/异常，断网、关机、找安全人员，不要按弹窗付款。

### 5.2 视频冒充代码：30 秒识别法

**方法一：看源码**

- 浏览器打开页面，`Ctrl+U`（查看源代码）；
- 搜索 `<canvas`、`<svg`、`requestAnimationFrame`、`THREE`、`AudioContext`；
- 如果只有 `<video>` / `<iframe>`，没有绘图 API → 视频。

**方法二：看网络**

- F12 → Network → 刷新；
- 如果最大的请求是 `.mp4`/`.webm`，没有 JS/WASM/图片序列 → 视频；
- 如果断网后刷新变成空白 → 远程视频。

**方法三：看交互**

- 拖动、滚轮、点击装饰品；
- 视频不会响应；Canvas/WebGL 会旋转/缩放/触发事件；
- 改变窗口大小：视频会黑边/拉伸；Canvas 通常会重绘。

**方法四：看文件**

- 一个 30 行的 HTML 声称“3D 逼真圣诞树”，却没有引入任何 3D 库 → 可疑；
- 一个“源码包”解压后是 6MB 的 mp4 → 不是源码；
- `ffprobe` 看：H.264/AAC、固定时长、60fps → 视频。

**方法五：看代码味道**

- `<title>AE-圣诞树</title>`；
- `$(function(){...})` 但没有 jQuery；
- `video.src = ""` 然后 `play()`；
- 文章说“Web Audio API”，代码里没有 `AudioContext`；
- 四个悬浮按钮：制作/代码/合集/红包；
- 标题“2026最新”，发布时间 2024-12-24。

**方法六：看文章结构**

- 开头“本文将介绍 HTML5/CSS3/JS/Web Audio API……”；
- 中间一段代码；
- 结尾“通过上述步骤，我们创建了……”，但没有实际运行截图；
- “关注博主即可阅读全文”“三连+留言”“源码看置顶评论”；
- 文末推荐“粒子爱心”“玫瑰花代码”等同类内容。

**方法七：反向搜索**

- 把标题/第一行代码粘到 Google/Bing；
- 用 Wayback Machine 查最早快照；
- 在 GitHub 搜同名仓库/文件；
- 如果最早版本是 2022 年，标题却写 2026，基本可以确定是“改年份”。

### 5.3 付费模板/引流：不要为一段视频买“源码”

这个案例里的变现设计非常完整：

- “制作” → 微信文章（教程/课程）；
- “代码” → UC 网盘（可能是源码，也可能是 exe/压缩包）；
- “合集” → 迅雷网盘（更多模板）；
- “红包” → 微店（付费素材/模板）。

（[CSDN 案例代码](https://blog.csdn.net/Xixi0864/article/details/144696051)）

再加上：

- CSDN “关注博主即可阅读全文”；
- B 站 “源码我已经打包好啦～三连+留言”；
- 文章底部“相关推荐”导流到更多“爱心/玫瑰/烟花”代码。

**判断是否值得付费**：

1. 有没有**可运行的真实 demo**（GitHub Pages/CodePen/本地录屏 + 源码）？
2. 有没有**源码文件**（不是 mp4、不是 exe）？
3. 有没有**许可证**（MIT/Apache/商用授权）？
4. 能不能**退款/验货**？
5. 模板是不是**别人开源的作品**被二次售卖？

如果对方只发视频、只给网盘、只收微信/微店，基本可以关掉。

### 5.4 摄像头、照片与隐私

2025 年的手势树需要摄像头，2026 年的照片树需要上传照片。这两类权限都要小心：

- **摄像头**：MediaPipe 默认在浏览器本地推理（WASM），视频帧不一定上传；但页面可以被改成上传。用之前看 Network 面板有没有 `fetch`/`XHR` 把 `video`/`canvas` 发出去。
- **照片**：原作者版本用 `FileReader` 在本地读；如果你改成后端上传，就要考虑存储、隐私、删除。
- **权限**：用完就关摄像头/麦克风；不要在陌生页面长期授权。
- **隔离**：用单独的浏览器 Profile/虚拟机打开来源不明的 HTML。
- **离线**：首次加载后断网，如果还能玩，说明核心逻辑在本地；如果立刻空白，说明依赖远程。

### 5.5 版权：GSAP Club、AE 模板、音乐

- **GSAP**：核心库免费，但 MorphSVG/DrawSVG/Physics2D 等 Club 插件需要授权；SakuraLQY 的文件里明确是 trial 版，写着 `DO NOT DEPLOY THIS FILE`。商用/公开发布要买授权，或换开源实现。
- **AE 模板**：AE 模板通常有授权范围（个人/商用/二次分发）；把模板渲染成视频再标“源码”卖，风险更高。
- **音乐**：BGM 也有版权；2026 年的 BilibiliToy 用了 CC0 的《Beyond the Frozen Veil》，这是正确做法。
- **代码**：2025 原作者仓库是 Apache-2.0，但 README 又写“商业使用或公开发布请注明出处”；转发/二创时看清 LICENSE 和作者声明。

### 5.6 平台规则与“被开源”争议

2025 年原作者的经历很典型：她把代码分享给粉丝，结果很多人直接使用/二创，甚至有人反过来指责她是“盗版”；她最终在 GitHub 上正式开源，并写明“请务必注明原作者”（[README](https://github.com/echoezy9527/christmas-tree-generated-by-gemini-3)）。

这件事的启示：

- 开源/分享不等于“没有署名权”；
- 二创可以，但至少标注来源；
- 平台上的“原创”标签不等于版权归属；
- 商用前确认 LICENSE。

---

## 6. 参考来源

### A. 一手代码/仓库

- [cnblogs《html5 3D圣诞树源码》](https://www.cnblogs.com/xkzy/p/3939908.html)，2014-08-27，4.17 万阅读；2014 Canvas 版的完整代码。
- [掘金《抖音同款,html5写的3D逼真圣诞树外加python无延迟的豪华圣诞树》](https://juejin.cn/post/7044724351261769742)，2021-12-23，1,990 阅读；把 Canvas 版和 Python 版放在一起。
- [阿里云《圣诞树代码》](https://developer.aliyun.com/article/1126302)，2023-01-04；Python turtle 完整代码。
- [CSDN《Python turtle 画圣诞树》](https://blog.csdn.net/weixin_54633657/article/details/121995562)，2021-12-17；作者自述“改写了一段 Python 画圣诞树的代码”。
- [SakuraLQY/MerryChristmas](https://github.com/SakuraLQY/MerryChristmas)，65 star / 16 fork；SVG + GSAP 线稿树。
- [Christmas-line.html](https://raw.githubusercontent.com/SakuraLQY/MerryChristmas/main/Christmas-line.html)，162KB；文件头署名 Tina Huang，2022-12-09。
- [anvaka/atree](https://github.com/anvaka/atree)，2.5k star / 244 fork；双螺旋 11 行树。
- [anvaka/atree index.js](https://raw.githubusercontent.com/anvaka/atree/master/index.js)；参数方程 + 透视投影的核心代码。
- [echoezy9527/christmas-tree-generated-by-gemini-3](https://github.com/echoezy9527/christmas-tree-generated-by-gemini-3)，178 star / 54 fork；2025 Gemini 3 手势树原作者仓库。
- [原作者单文件 HTML](https://raw.githubusercontent.com/echoezy9527/christmas-tree-generated-by-gemini-3/main/%E5%9C%A3%E8%AF%9E%E6%A0%91.html)；Three.js + MediaPipe + Bloom。
- [moleculemmeng020425/christmas-tree](https://github.com/moleculemmeng020425/christmas-tree)，1.3k star / 474 fork；React + R3F + MediaPipe，15,000 粒子 shader。
- [Timo8848/gesture-Christmas_tree-3d_with_photo](https://github.com/Timo8848/gesture-Christmas_tree-3d_with_photo)，514 star / 106 fork；Three.js + MediaPipe，带 GitHub Pages。
- [electronicminer/gesture-Christmas_tree-3d_with_photo](https://github.com/electronicminer/gesture-Christmas_tree-3d_with_photo)，126 star；同题材。
- [laylay-m/christmas-tree-v17.6](https://github.com/laylay-m/christmas-tree-v17.6)，2 star；2026 手写 Canvas 2D 的工程细节。
- [sergiolepore/ChristBASHTree](https://github.com/sergiolepore/ChristBASHTree)，400 star / 110 fork；Bash ASCII 树。

### B. 中文传播链/文章（含“视频冒充代码”案例）

- [tianfeng.space/660.html《AE圣诞树代码》](https://tianfeng.space/660.html)，2022-12-16 12:37；调研时原站无法解析，用 [Wayback 存档](https://web.archive.org/web/20240422185527id_/https://tianfeng.space/660.html)。
- [CSDN《AE圣诞树代码》](https://blog.csdn.net/weixin_62403633/article/details/128341347)，2022-12-16 14:05；1 万阅读；正文写“首发网站 天风的人工智能小站”。
- [CSDN《HTML圣诞树代码（含动态音效）》](https://blog.csdn.net/2401_85648342/article/details/144115359)，2024-11-28 17:13；约 1 万阅读；加入 Web Audio 话术和四个引流按钮。
- [CSDN《2026最新HTML圣诞树代码（含动态音效）！！》](https://blog.csdn.net/Xixi0864/article/details/144696051)，2024-12-24 15:41 首发，2026-11-24 修改；8.5k 阅读、13 赞、2 评论。
- [CSDN《抖音超火圣诞树代码，源码分享》](https://blog.csdn.net/weixin_63239008/article/details/128446484)，2022 年末/2023 年初；9.6k 阅读；把 2014 Canvas 版改名“html53D逼真圣诞树”。
- [B站《【附源码】花1分钟教你超火的圣诞树代码》](https://www.bilibili.com/video/BV1jV4y1w7JB/)，2022-12-21；6,423 播放。
- [B站《【附源码】2024年圣诞节快到啦～超有爱的圣诞树代码》](https://www.bilibili.com/video/BV1Jzi2Y8EFb/)，2024-12-04；6,527 播放；简介“源码打包，三连+留言”。
- [B站《爆火的 Gemini 3 手势圣诞树，我不许你玩不到！》](https://www.bilibili.com/video/BV1d7qUBREog/)，2025-12-21；7,185 播放。
- [B站《Gemini制作手势交互圣诞树》](https://www.bilibili.com/video/BV1xkmqBKESs/)，3.4 万播放。
- [B站《手势交互～自定义相片！快制作你的圣诞树吧》](https://www.bilibili.com/video/BV181qeBgE9Q/)，1.5 万播放。
- [B站《全网13w人看过的圣诞树教程（如何发布成网页）》](https://www.bilibili.com/video/BV1n5SbBgEKZ/)，1.2 万播放。
- [B站《BilibiliToy | B站圣诞树，每播放一次多一片叶子》](https://www.bilibili.com/video/BV1F9kezWETX/)，2026-12-02；18.2 万播放。
- [B站《圣诞夜前20天！我用AI纯代码零素材点亮了一棵会唱歌的3D星光圣诞树》](https://www.bilibili.com/video/BV1QmkYzqEpq/)，2026-12-05；B站 AI 创造公开赛。
- [B站《【C语言代码附源码】圣诞节快到了……》](https://www.bilibili.com/video/BV1NG2WBxEWm/)，2025-12-06；2,763 播放；源码在置顶评论。
- [知乎《gemini3手势互动圣诞树保姆级教程来了！附提示词》](https://zhuanlan.zhihu.com/p/1981732280851506856)，2025-12；讲 Bloom/后期处理。

### C. 视频/媒体存档

- [tianfeng 原页 Wayback 快照](https://web.archive.org/web/20240422185527id_/https://tianfeng.space/660.html)，2024-04-22；标题、日期、两段 `<video>` 代码。
- [tianfeng mp4 Wayback 存档](https://web.archive.org/web/20250314202727id_/https://tianfeng.space/wp-content/uploads/2022/12/1.mp4)，2025-03-14；6.48MB、9.03 秒、1080p60。
- [Wayback CDX（660.html 快照列表）](http://web.archive.org/cdx/search/cdx?url=tianfeng.space/660.html&output=json)。
- [B站玩具页（叶子树）](https://www.bilibili.com/toy/one_tree_generate/index.html)。

### D. 安全

- [腾讯电脑管家《“圣诞节”木马来袭 误点击电脑可被锁屏》](https://guanjia.qq.com/news/n3/1797.html)，2015-12-23；锁屏敲诈木马，伪装成圣诞礼物/装饰/祝福文件。
- [北京大学《关于防范“银狐”木马病毒及应急处置的通告》](https://cc.pku.edu.cn/notice/632.html)，2025-11-12；微信群 exe/msi/加密压缩包，远程控制/窃密。
- [新华社《警惕伪装成办公文件的木马病毒窃密 国家安全机关提示》](https://www.news.cn/politics/20251210/46444f2601f948be9975a50484a8c575/c.html)，2025-12-10。
- [百度百科“圣诞节病毒”](https://baike.baidu.com/item/%E5%9C%A3%E8%AF%9E%E8%8A%82%E7%97%85%E6%AF%92/3747036)；Navidad 等借圣诞名义传播的恶意程序。
- [知乎《扎心！今年的圣诞礼物含“毒”量极高》](https://zhuanlan.zhihu.com/p/674631051)，2023-12；RedLine 钓鱼邮件。

### E. 工具/方法

- [GitHub REST API](https://docs.github.com/en/rest)；用于核对 star/fork/创建时间。
- [Wayback Machine CDX API](https://github.com/internetarchive/wayback/tree/master/wayback-cdx-server)；用于查最早快照。
- [FFmpeg/ffprobe](https://ffmpeg.org/)；用于看视频编码、分辨率、时长。
- [EasyX 官网](https://easyx.cn/)；C/C++ 图形库。
- [GSAP](https://gsap.com/)；动画库与 Club 插件授权。

---

## 附录：本次调研的复现记录

### A. GitHub 星数/时间

2026-12-13 通过 GitHub 页面/API 核对（未登录 API 有速率限制，部分数字来自页面）：

```text
echoezy9527/christmas-tree-generated-by-gemini-3   178 star   54 fork   Apache-2.0
moleculemmeng020425/christmas-tree                1.3k star  474 fork  MIT
Timo8848/gesture-Christmas_tree-3d_with_photo      514 star  106 fork  MIT
electronicminer/gesture-Christmas_tree-3d_with_photo 126 star
anvaka/atree                                       2.5k star 244 fork  MIT
SakuraLQY/MerryChristmas                            65 star   16 fork
sergiolepore/ChristBASHTree                        400 star  110 fork  Unlicense
```

### B. Wayback 快照

```text
2024-04-22 18:55:27  https://tianfeng.space/660.html  200
2024-09-18 01:03:36  https://tianfeng.space/660.html  200
2025-01-26 08:10:02  https://tianfeng.space/660.html  200
2025-05-19 17:24:18  https://tianfeng.space/660.html  200
2025-10-12 23:21:01  https://tianfeng.space/660.html  200
2025-03-14 20:27:27  .../2022/12/1.mp4               200
2026-02-26 17:32:59  .../2022/12/1.mp4               200
```

原始页面的 `og:release_date` 是 `2022年 12月 16日12:37:17`，`og:author` 是 `TianFeng`。

### C. 视频探测

```text
codec_name=h264
width=1920
height=1080
r_frame_rate=60/1
duration=9.031995
size=6483609
bit_rate=5742792
```

### D. Chromium 实测

- 2014 Canvas 版：本地 HTML 打开，无 console error；画面为绿色粒子树 + 彩灯 + 雪点 + `Merry Christmas!`。
- `video.src=""` + `play()`：`currentSrc=""`、`readyState=0`、`networkState=3`、`error.code=4`、`play()` 抛 `NotSupportedError`。
- Python 代码：`python -m py_compile` 通过；删除 `import turtle as t` 后，`t.delay(0)` 抛 `NameError: name 't' is not defined`。

### E. 未验证/不确定的部分

- “AE 圣诞树”具体是 AE + Element 3D、C4D 还是 Blender 做的，无法从 mp4 元数据确认；原始博客只叫它“AE”。
- 原始 AE 模板的作者/销售渠道没有找到；`tianfeng.space` 页面没有署名模板作者，视频也没有水印。
- 2026 BilibiliToy 的具体技术栈未公开，不能确定是 Canvas 还是 WebGL。
- B站/CSDN 的播放/阅读数是页面显示值，会随时间变化；没有第三方审计。
- 没有找到专门命名为“圣诞树代码”的恶意样本报道；安全部分是基于同类圣诞主题恶意文件的公开案例。

---

*笔记完。本文只做技术调研与安全提醒，不推荐运行来源不明的 exe/msi/压缩包。*
