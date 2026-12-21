export type CategoryTone = 'glacier' | 'mint' | 'tiffany'

export interface CategoryBadgeStyle {
  label: string
  tone: CategoryTone
  pillClass: string
  dotClass: string
}

const TONE_STYLES: Record<CategoryTone, { pillClass: string; dotClass: string }> = {
  // 冰川蓝（技术）
  glacier: {
    pillClass: 'bg-[#05A5FA]/10 text-[#0284C7] border border-[#05A5FA]/22',
    dotClass: 'bg-[#05A5FA]',
  },
  // 薄荷绿（设计）
  mint: {
    pillClass: 'bg-[#10B981]/10 text-[#047857] border border-[#34D399]/28',
    dotClass: 'bg-[#10B981]',
  },
  // 蒂芙尼青（随笔）
  tiffany: {
    pillClass: 'bg-[#66D4C8]/16 text-[#0F766E] border border-[#66D4C8]/38',
    dotClass: 'bg-[#66D4C8]',
  },
}

const TECH_KEYWORDS = [
  '技术', '前端', '后端', '工程', '代码', '架构', '算法', '系统', '数据库', '性能', '网络', '安全', '运维',
  'java', 'vue', 'react', 'ts', 'typescript', 'js', 'javascript', 'node', 'spring', 'mysql', 'css', 'html', 'web', 'dev', 'api', 'git',
]

const DESIGN_KEYWORDS = [
  '设计', '视觉', '界面', '交互', '排版', '美学', '色彩', '动效', '组件', '原型', '体验', '样式', '字体',
  'ui', 'ux', 'design', 'figma', 'motion', 'style',
]

const ESSAY_KEYWORDS = [
  '随笔', '生活', '读书', '笔记', '日常', '思考', '杂谈', '记录', '观察', '周记', '年终', '总结', '感受',
  'essay', 'note', 'life', 'reading',
]

const TONE_ORDER: CategoryTone[] = ['glacier', 'mint', 'tiffany']

function hashLabel(label: string): number {
  let hash = 0
  for (let i = 0; i < label.length; i += 1) {
    hash = (hash * 31 + label.charCodeAt(i)) >>> 0
  }
  return hash
}

export function resolveCategoryTone(label: string): CategoryTone {
  const normalized = label.trim().toLowerCase()
  if (!normalized) return 'tiffany'
  if (DESIGN_KEYWORDS.some((kw) => normalized.includes(kw))) return 'mint'
  if (TECH_KEYWORDS.some((kw) => normalized.includes(kw))) return 'glacier'
  if (ESSAY_KEYWORDS.some((kw) => normalized.includes(kw))) return 'tiffany'
  return TONE_ORDER[hashLabel(normalized) % TONE_ORDER.length]
}

export function getCategoryBadges(tags: string[] | undefined): CategoryBadgeStyle[] {
  const labels = (tags ?? []).map((tag) => tag.trim()).filter((tag) => tag.length > 0)
  if (labels.length === 0) {
    return [{
      label: '随笔',
      tone: 'tiffany',
      ...TONE_STYLES.tiffany,
    }]
  }
  return labels.map((label) => {
    const tone = resolveCategoryTone(label)
    return {
      label,
      tone,
      ...TONE_STYLES[tone],
    }
  })
}

export function getCategoryBadge(tags: string[] | undefined): CategoryBadgeStyle {
  return getCategoryBadges(tags)[0]!
}
