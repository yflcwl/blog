import { describe, expect, it } from 'vitest'
import { pageItems } from './pagination'

const labels = (items: ReturnType<typeof pageItems>) => items.map((item) => (item.kind === 'page' ? item.page : '…'))

describe('翻页时显示的页码', () => {
  it('总页数不多时列出每一页', () => {
    expect(labels(pageItems(1, 1))).toEqual([1])
    expect(labels(pageItems(2, 7))).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('页数很多时只列出第一页、最后一页和当前页附近的页码，中间用省略号表示', () => {
    expect(labels(pageItems(1, 20))).toEqual([1, 2, '…', 20])
    expect(labels(pageItems(10, 20))).toEqual([1, '…', 9, 10, 11, '…', 20])
    expect(labels(pageItems(20, 20))).toEqual([1, '…', 19, 20])
  })

  it('当前页紧挨第一页或最后一页时不出现多余的省略号', () => {
    expect(labels(pageItems(2, 20))).toEqual([1, 2, 3, '…', 20])
    expect(labels(pageItems(19, 20))).toEqual([1, '…', 18, 19, 20])
  })
})
