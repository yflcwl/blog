import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clientId, readLikedIds, useLike } from './useLike'
import { toggleLike } from '../api/posts'

vi.mock('../api/posts', () => ({ toggleLike: vi.fn() }))

const toggleLikeMock = vi.mocked(toggleLike)

/** 一篇编号为 p1、已有 10 个赞的文章。 */
function mountLike() {
  let like: ReturnType<typeof useLike> | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        like = useLike(ref({ id: 'p1', likes: 10 }))
        return () => h('div')
      },
    }),
  )
  return { wrapper, like: like! }
}

describe('点赞', () => {
  beforeEach(() => {
    localStorage.clear()
    toggleLikeMock.mockReset()
  })

  it('没有点赞记录时默认未点赞', () => {
    expect(readLikedIds(localStorage)).toEqual([])

    const { like } = mountLike()
    expect(like.liked.value).toBe(false)
    expect(like.likes.value).toBe(10)
  })

  it('点赞记录和损坏的数据都能读出列表', () => {
    localStorage.setItem('blog.likedPostIds', JSON.stringify(['p1', 'p2']))
    expect(readLikedIds(localStorage)).toEqual(['p1', 'p2'])

    localStorage.setItem('blog.likedPostIds', '{bad json')
    expect(readLikedIds(localStorage)).toEqual([])
  })

  it('浏览器标识只生成一次，长度不超过接口允许的 64 个字符', () => {
    const first = clientId(localStorage)

    expect(clientId(localStorage)).toBe(first)
    expect(first.length).toBeLessThanOrEqual(64)
    expect(first.length).toBeGreaterThan(0)
  })

  it('点赞成功后更新状态并记住这篇文章', async () => {
    toggleLikeMock.mockResolvedValue({ liked: true, likes: 11 })
    const { like } = mountLike()

    await like.toggle()

    expect(toggleLikeMock).toHaveBeenCalledWith('p1', clientId(localStorage))
    expect(like.liked.value).toBe(true)
    expect(like.likes.value).toBe(11)
    expect(readLikedIds(localStorage)).toEqual(['p1'])
  })

  it('再点一次是取消点赞，并从记录中移除', async () => {
    localStorage.setItem('blog.likedPostIds', JSON.stringify(['p1']))
    toggleLikeMock.mockResolvedValue({ liked: false, likes: 10 })
    const { like } = mountLike()
    expect(like.liked.value).toBe(true)

    await like.toggle()

    expect(like.liked.value).toBe(false)
    expect(readLikedIds(localStorage)).toEqual([])
  })

  it('请求失败时保持原来的状态', async () => {
    toggleLikeMock.mockRejectedValue(new Error('网络连接失败'))
    const { like } = mountLike()

    await like.toggle()

    expect(like.liked.value).toBe(false)
    expect(like.likes.value).toBe(10)
    expect(like.pending.value).toBe(false)
  })
})
