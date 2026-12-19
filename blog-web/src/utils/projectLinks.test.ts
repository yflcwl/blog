import { describe, expect, it } from 'vitest'
import { safeExternalUrl, uniqueSlugs } from './projectLinks'

describe('项目外链与相关文章工具', () => {
  it('只接受有效的 HTTP/HTTPS 绝对地址并去掉首尾空白', () => {
    expect(safeExternalUrl('https://example.com/repo')).toBe('https://example.com/repo')
    expect(safeExternalUrl(' http://localhost:4173/demo ')).toBe('http://localhost:4173/demo')
    expect(safeExternalUrl('HTTPS://EXAMPLE.COM/Path')).toBe('HTTPS://EXAMPLE.COM/Path')
  })

  it.each([
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    '//example.com/repo',
    '/relative/path',
    'ftp://example.com/file',
    'https:example.com',
    'https://',
    'https://exa mple.com',
    '',
    '   ',
  ])('拒绝非法地址 %s', (value) => {
    expect(safeExternalUrl(value)).toBeNull()
  })

  it('缺少地址时返回 null', () => {
    expect(safeExternalUrl(undefined)).toBeNull()
    expect(safeExternalUrl(null)).toBeNull()
  })

  it('slug 去重并保持配置顺序，忽略空白项', () => {
    expect(uniqueSlugs(['b', 'a', ' b ', '', '  ', 'c', 'a'])).toEqual(['b', 'a', 'c'])
    expect(uniqueSlugs(undefined)).toEqual([])
    expect(uniqueSlugs([])).toEqual([])
  })
})
