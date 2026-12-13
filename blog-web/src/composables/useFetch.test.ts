import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/http'
import { useFetch } from './useFetch'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

/** 一个带输入框的组件，输入框的内容变化时重新请求。 */
function mountFetch(load: () => Promise<string>) {
  const key = ref('a')
  let fetcher: ReturnType<typeof useFetch<string>> | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        fetcher = useFetch(key, load)
        return () => h('input', { value: key.value })
      },
    }),
  )
  return { wrapper, key, fetcher: fetcher! }
}

const flush = async () => {
  for (let i = 0; i < 5; i++) {
    await Promise.resolve()
  }
}

describe('按条件请求数据', () => {
  it('创建时请求一次，成功后保存结果', async () => {
    const load = vi.fn().mockResolvedValue('结果')
    const { fetcher } = mountFetch(load)

    expect(fetcher.loading.value).toBe(true)
    await flush()

    expect(load).toHaveBeenCalledTimes(1)
    expect(fetcher.data.value).toBe('结果')
    expect(fetcher.loading.value).toBe(false)
  })

  it('条件变化时重新请求', async () => {
    const load = vi.fn().mockResolvedValue('第二次')
    const { key, fetcher } = mountFetch(load)

    await flush()
    key.value = 'b'
    await flush()

    expect(load).toHaveBeenCalledTimes(2)
    expect(fetcher.data.value).toBe('第二次')
  })

  it('请求失败时标记失败，之后的成功会清除这个标记', async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(-1, '网络连接失败', 0))
      .mockResolvedValue('恢复')
    const { key, fetcher } = mountFetch(load)
    await flush()
    expect(fetcher.error.value?.message).toBe('网络连接失败')

    key.value = 'b'
    await flush()
    expect(fetcher.error.value).toBeNull()
    expect(fetcher.data.value).toBe('恢复')
  })

  it('两次请求的返回顺序颠倒时，只采用最后一次请求的结果', async () => {
    const first = deferred<string>()
    const second = deferred<string>()
    const load = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const { key, fetcher } = mountFetch(load)
    key.value = 'b'
    second.resolve('第二次的结果')
    await flush()

    first.resolve('第一次的结果')
    await flush()

    expect(fetcher.data.value).toBe('第二次的结果')
  })
})
