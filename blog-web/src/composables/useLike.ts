import { ref, type Ref } from 'vue'
import { toggleLike } from '../api/posts'
import { showToast } from './useToast'

const LIKED_POSTS_KEY = 'blog.likedPostIds'
const CLIENT_ID_KEY = 'blog.clientId'

/** 这个浏览器点过赞的文章编号。 */
export function readLikedIds(storage: Storage): string[] {
  const raw = storage.getItem(LIKED_POSTS_KEY)
  if (!raw) {
    return []
  }
  // 存储中的内容可能被其他脚本改动，解析失败时视为没有点赞记录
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

/** 区分读者的标识，接口用它判断这次是点赞还是取消。第一次调用时生成并保存。 */
export function clientId(storage: Storage): string {
  const stored = storage.getItem(CLIENT_ID_KEY)
  if (stored) {
    return stored
  }
  const created = crypto.randomUUID()
  storage.setItem(CLIENT_ID_KEY, created)
  return created
}

/** 一篇文章的点赞状态。post 是接口返回的文章，编号改变时调用方需要重新调用本函数。 */
export function useLike(post: Ref<{ id: string; likes: number }>) {
  const liked = ref(readLikedIds(localStorage).includes(post.value.id))
  const likes = ref(post.value.likes)
  const pending = ref(false)

  async function toggle() {
    if (pending.value) {
      return
    }
    pending.value = true
    try {
      const result = await toggleLike(post.value.id, clientId(localStorage))
      liked.value = result.liked
      likes.value = result.likes
      const others = readLikedIds(localStorage).filter((id) => id !== post.value.id)
      writeLikedIds(localStorage, result.liked ? [...others, post.value.id] : others)
    } catch {
      showToast('点赞失败，请稍后再试')
    } finally {
      pending.value = false
    }
  }

  return { liked, likes, pending, toggle }
}
