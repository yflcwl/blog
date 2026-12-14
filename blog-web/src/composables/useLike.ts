import { ref, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import { toggleLike } from '../api/posts'
import { showToast } from './useToast'
import { useReaderStore } from '../stores/reader'

const LIKED_POSTS_KEY = 'blog.likedPostIds'

/** 这个读者点过赞的文章编号。 */
export function readLikedIds(storage: Storage): string[] {
  const raw = storage.getItem(LIKED_POSTS_KEY)
  if (!raw) {
    return []
  }
  let stored: unknown
  try {
    stored = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(stored)) {
    return []
  }
  return stored.filter((id): id is string => typeof id === 'string')
}

function writeLikedIds(storage: Storage, ids: string[]) {
  storage.setItem(LIKED_POSTS_KEY, JSON.stringify(ids))
}

/** 一篇文章的点赞状态。post 是接口返回的文章，编号改变时调用方需要重新调用本函数。 */
export function useLike(post: Ref<{ id: string; likes: number }>) {
  const router = useRouter()
  const reader = useReaderStore()
  const liked = ref(readLikedIds(localStorage).includes(post.value.id))
  const likes = ref(post.value.likes)
  const pending = ref(false)

  async function toggle() {
    if (pending.value) {
      return
    }
    // 点赞需要登录，未登录时引导去登录
    if (!reader.isLoggedIn) {
      showToast('请先登录后再点赞', 'warning')
      router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } })
      return
    }
    pending.value = true
    try {
      const result = await toggleLike(post.value.id, reader.token)
      liked.value = result.liked
      likes.value = result.likes
      const others = readLikedIds(localStorage).filter((id) => id !== post.value.id)
      writeLikedIds(localStorage, result.liked ? [...others, post.value.id] : others)
    } catch {
      showToast('点赞失败，请稍后再试', 'error')
    } finally {
      pending.value = false
    }
  }

  return { liked, likes, pending, toggle }
}
