import { describe, expect, it } from 'vitest'
import { matchImageFiles, parseMarkdown, replaceLocalImages } from './markdownImport'

describe('Markdown 导入解析', () => {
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

  it('只有井号和空白的第一行不当作标题，回退到文件名', () => {
    const parsed = parseMarkdown('空标题.md', '#   \n\n正文')
    expect(parsed.title).toBe('空标题')
    expect(parsed.contentMd).toBe('#   \n\n正文')
  })

  it('识别本地图片、忽略远程地址并去重', () => {
    const md = '![a](C:\\Users\\h\\AppData\\Roaming\\Typora\\typora-user-images\\pic.png)\n' +
      '![b](assets/%E5%9B%BE.png?raw=1)\n' +
      '![c](https://example.com/a.png)\n' +
      '![e](C:\\Users\\h\\AppData\\Roaming\\Typora\\typora-user-images\\pic.png)'
    const refs = parseMarkdown('x.md', md).localImages
    expect(refs.map((r) => r.fileName)).toEqual(['pic.png', '图.png'])
    expect(refs[0]!.target).toBe('C:\\Users\\h\\AppData\\Roaming\\Typora\\typora-user-images\\pic.png')
  })

  it('识别尖括号路径和可选 title，忽略 data URI', () => {
    const md = '![a](<C:\\img\\my pic.png> "标题")\n![b](data:image/png;base64,abc)\n![c](//cdn.example.com/x.png)'
    const refs = parseMarkdown('x.md', md).localImages
    expect(refs).toEqual([{ target: 'C:\\img\\my pic.png', fileName: 'my pic.png' }])
  })

  it('解码文件名中的保留字符，并只去掉真实的查询参数和锚点', () => {
    const md =
      '![a](assets/pic%23one%3F.png?raw=1)\n' +
      '![b](assets/dir%2Fpic.png#section)\n' +
      '![c](assets/bad%E5.png)'
    const refs = parseMarkdown('x.md', md).localImages
    expect(refs.map((r) => r.fileName)).toEqual(['pic#one?.png', 'pic.png', 'bad%E5.png'])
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

  it('匹配不到本地文件的引用不出现在结果中', () => {
    const refs = [{ target: 'a\\missing.png', fileName: 'missing.png' }]
    const matched = matchImageFiles(refs, [new File(['x'], 'other.png', { type: 'image/png' })])
    expect(matched.size).toBe(0)
  })

  it('替换所有本地图片路径并保留 alt 和 title', () => {
    const md = '![示意图](C:\\img\\pic.png "标题") 和 ![远程](https://x.com/a.png)'
    const result = replaceLocalImages(md, new Map([['C:\\img\\pic.png', 'https://oss.example.com/blog/a.png']]))
    expect(result).toBe('![示意图](https://oss.example.com/blog/a.png "标题") 和 ![远程](https://x.com/a.png)')
  })

  it('替换尖括号目标时去掉尖括号，未提供替换的保持原样', () => {
    const md = '![a](<C:\\img\\pic.png>) ![b](C:\\img\\other.png)'
    const result = replaceLocalImages(md, new Map([['C:\\img\\pic.png', 'https://oss.example.com/a.png']]))
    expect(result).toBe('![a](https://oss.example.com/a.png) ![b](C:\\img\\other.png)')
  })

  it('代码块和行内代码里的图片示例不当作本地图片，替换时也不改代码块', () => {
    const md = '![真图](C:\\real.png)\n\n```md\n![示例](C:\\fake.png)\n```\n\n`![行内](C:\\inline.png)`'
    const parsed = parseMarkdown('x.md', md)
    expect(parsed.localImages).toEqual([{ target: 'C:\\real.png', fileName: 'real.png' }])
    const result = replaceLocalImages(md, new Map([['C:\\real.png', 'https://oss.example.com/real.png']]))
    expect(result).toBe(
      '![真图](https://oss.example.com/real.png)\n\n```md\n![示例](C:\\fake.png)\n```\n\n`![行内](C:\\inline.png)`',
    )
  })

  it('识别引用式图片并替换其引用定义', () => {
    const md = '![示意图][pic]\n\n[pic]: C:\\img\\ref.png "标题"'
    const parsed = parseMarkdown('x.md', md)
    expect(parsed.localImages).toEqual([{ target: 'C:\\img\\ref.png', fileName: 'ref.png' }])
    const result = replaceLocalImages(md, new Map([['C:\\img\\ref.png', 'https://oss.example.com/ref.png']]))
    expect(result).toBe('![示意图][pic]\n\n[pic]: https://oss.example.com/ref.png "标题"')
  })

  it('代码块里的井号不会被当成文章标题', () => {
    const parsed = parseMarkdown('笔记.md', '```md\n# 不是标题\n```\n\n正文')
    expect(parsed.title).toBe('笔记')
    expect(parsed.contentMd).toBe('```md\n# 不是标题\n```\n\n正文')
  })

  it('识别 setext 一级标题并完整移除标题和分隔线', () => {
    const parsed = parseMarkdown('sample.md', 'Setext 标题\n====\n\n正文')
    expect(parsed.title).toBe('Setext 标题')
    expect(parsed.contentMd).toBe('正文')
  })

  it('还原 Windows 路径中被 markdown-it 当转义消费的反斜杠', () => {
    const md =
      '![a](C:\\img\\_test.png)\n' +
      '![b](C:\\a\\.hidden\\b.png)\n' +
      '![c][ref]\n\n' +
      '[ref]: C:\\img\\_ref.png "标题"'
    const parsed = parseMarkdown('x.md', md)
    expect(parsed.localImages).toEqual([
      { target: 'C:\\img\\_test.png', fileName: '_test.png' },
      { target: 'C:\\a\\.hidden\\b.png', fileName: 'b.png' },
      { target: 'C:\\img\\_ref.png', fileName: '_ref.png' },
    ])
    const result = replaceLocalImages(
      md,
      new Map([
        ['C:\\img\\_test.png', 'https://oss.example.com/test.png'],
        ['C:\\a\\.hidden\\b.png', 'https://oss.example.com/b.png'],
        ['C:\\img\\_ref.png', 'https://oss.example.com/ref.png'],
      ]),
    )
    expect(result).toBe(
      '![a](https://oss.example.com/test.png)\n' +
        '![b](https://oss.example.com/b.png)\n' +
        '![c][ref]\n\n' +
        '[ref]: https://oss.example.com/ref.png "标题"',
    )
  })

  it('多行行内代码中的图片示例替换时保持不变', () => {
    const md = '`![行内](C:\\img\\pic.png)\n仍然在代码里`\n\n![真图](C:\\img\\pic.png)'
    const parsed = parseMarkdown('x.md', md)
    expect(parsed.localImages).toEqual([{ target: 'C:\\img\\pic.png', fileName: 'pic.png' }])
    const result = replaceLocalImages(md, new Map([['C:\\img\\pic.png', 'https://oss.example.com/pic.png']]))
    expect(result).toBe(
      '`![行内](C:\\img\\pic.png)\n仍然在代码里`\n\n![真图](https://oss.example.com/pic.png)',
    )
  })

  it('替换引用块中的引用式图片定义', () => {
    const md = '![示意图][pic]\n\n> [pic]: C:\\img\\ref.png "标题"'
    const parsed = parseMarkdown('x.md', md)
    expect(parsed.localImages).toEqual([{ target: 'C:\\img\\ref.png', fileName: 'ref.png' }])
    const result = replaceLocalImages(md, new Map([['C:\\img\\ref.png', 'https://oss.example.com/ref.png']]))
    expect(result).toBe('![示意图][pic]\n\n> [pic]: https://oss.example.com/ref.png "标题"')
  })
})
