import { describe, expect, it } from 'vitest'
import { formatDate, formatDateTime, formatMonthDay } from './formatDate'

describe('日期显示', () => {
  it('从接口返回的时间中取出日期', () => {
    expect(formatDate('2026-12-06T10:30:00')).toBe('2026-12-06')
    expect(formatDate('2026-12-06T10:30:00+08:00')).toBe('2026-12-06')
  })

  it('归档中只显示月和日', () => {
    expect(formatMonthDay('2026-12-06T10:30:00')).toBe('12-06')
  })

  it('后台列表显示到分钟', () => {
    expect(formatDateTime('2026-12-06T10:30:00')).toBe('2026-12-06 10:30')
  })

  it('没有时间或格式不对时返回空字符串', () => {
    expect(formatDate(null)).toBe('')
    expect(formatDate('昨天')).toBe('')
    expect(formatMonthDay(undefined)).toBe('')
    expect(formatDateTime(null)).toBe('')
  })
})
