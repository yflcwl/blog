import { afterEach, describe, expect, it, vi } from 'vitest'
import { copyText } from './clipboard'

describe('复制到剪贴板', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('复制成功时返回 true', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })

    await expect(copyText('hello')).resolves.toBe(true)
    expect(writeText).toHaveBeenCalledWith('hello')
  })

  it('浏览器不提供剪贴板接口时改用备用方式', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
    const execCommand = vi.fn().mockReturnValue(true)
    document.execCommand = execCommand

    await expect(copyText('hello')).resolves.toBe(true)
    expect(execCommand).toHaveBeenCalledWith('copy')
  })

  it('两种方式都失败时返回 false，不抛出异常', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    })
    document.execCommand = vi.fn().mockReturnValue(false)

    await expect(copyText('hello')).resolves.toBe(false)
  })
})
