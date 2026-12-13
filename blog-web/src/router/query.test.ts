import { describe, expect, it } from 'vitest'
import { pageNumber, queryString } from './query'

describe('地址中的参数', () => {
  it('页码是正整数时使用它', () => {
    expect(pageNumber('3')).toBe(3)
  })

  it('页码缺失或不合法时按第 1 页处理', () => {
    expect(pageNumber(undefined)).toBe(1)
    expect(pageNumber('0')).toBe(1)
    expect(pageNumber('-2')).toBe(1)
    expect(pageNumber('1.5')).toBe(1)
    expect(pageNumber(['1', '2'])).toBe(1)
  })

  it('只接受单个字符串，其余情况返回空字符串', () => {
    expect(queryString('设计')).toBe('设计')
    expect(queryString(undefined)).toBe('')
    expect(queryString(['a'])).toBe('')
  })
})
