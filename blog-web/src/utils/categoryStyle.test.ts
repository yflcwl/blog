import { describe, expect, it } from 'vitest'
import { getCategoryBadge, getCategoryBadges, resolveCategoryTone } from './categoryStyle'

describe('分类胶囊配色映射', () => {
  it('技术类标签映射到冰川蓝', () => {
    expect(resolveCategoryTone('前端工程')).toBe('glacier')
    expect(resolveCategoryTone('Vue 3')).toBe('glacier')
    expect(resolveCategoryTone('Java 后端')).toBe('glacier')
  })

  it('设计类标签映射到薄荷绿', () => {
    expect(resolveCategoryTone('视觉设计')).toBe('mint')
    expect(resolveCategoryTone('UI 交互')).toBe('mint')
  })

  it('随笔类标签或无标签时映射到蒂芙尼青', () => {
    expect(resolveCategoryTone('随笔')).toBe('tiffany')
    expect(resolveCategoryTone('读书笔记')).toBe('tiffany')
    const emptyBadge = getCategoryBadge([])
    expect(emptyBadge.label).toBe('随笔')
    expect(emptyBadge.tone).toBe('tiffany')
  })

  it('未命中关键词的标签稳定映射到三种蓝绿色系之一', () => {
    const tone = resolveCategoryTone('摄影旅行')
    expect(['glacier', 'mint', 'tiffany']).toContain(tone)
    expect(resolveCategoryTone('摄影旅行')).toBe(tone)
  })

  it('为全部标签生成徽章并忽略空白标签', () => {
    const badges = getCategoryBadges([' 前端工程 ', ' ', '视觉设计', '随笔'])

    expect(badges.map((item) => item.label)).toEqual(['前端工程', '视觉设计', '随笔'])
    expect(badges.map((item) => item.tone)).toEqual(['glacier', 'mint', 'tiffany'])
  })
})
