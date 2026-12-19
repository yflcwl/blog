import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readLikedIds, useLike } from './useLike'
import { toggleLike } from '../api/posts'
import { useReaderStore } from '../stores/reader'

vi.mock('../api/posts', () => ({ toggleLike: vi.fn() }))
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), currentRoute: { value: { fullPath: '/posts/p1' } } }),
}))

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
    setActivePinia(createPinia())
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

  it('点赞成功后更新状态并记住这篇文章', async () => {
    // 先让读者处于登录态
    const reader = useReaderStore()
    reader.token = 'reader-token'
    reader.nickname = '测试读者'
    toggleLikeMock.mockResolvedValue({ liked: true, likes: 11 })
    const { like } = mountLike()

    await like.toggle()

    expect(toggleLikeMock).toHaveBeenCalledWith('p1', 'reader-token')
    expect(like.liked.value).toBe(true)
    expect(like.likes.value).toBe(11)
    expect(readLikedIds(localStorage)).toEqual(['p1'])
  })

  it('再点一次是取消点赞，并从记录中移除', async () => {
    const reader = useReaderStore()
    reader.token = 'reader-token'
    reader.nickname = '测试读者'
    localStorage.setItem('blog.likedPostIds', JSON.stringify(['p1']))
    toggleLikeMock.mockResolvedValue({ liked: false, likes: 10 })
    const { like } = mountLike()
    expect(like.liked.value).toBe(true)

    await like.toggle()

    expect(like.liked.value).toBe(false)
    expect(readLikedIds(localStorage)).toEqual([])
  })

  it('请求失败时保持原来的状态', async () => {
    const reader = useReaderStore()
    reader.token = 'reader-token'
    reader.nickname = '测试读者'
    toggleLikeMock.mockRejectedValue(new Error('网络连接失败'))
    const { like } = mountLike()

    await like.toggle()

    expect(like.liked.value).toBe(false)
    expect(like.likes.value).toBe(10)
    expect(like.pending.value).toBe(false)
  })
})
