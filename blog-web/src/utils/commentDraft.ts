/**
 * 当前标签页的评论草稿。按读者账号和文章编号隔离，只保存在 sessionStorage，
 * 不包含读者令牌。读者会话过期时由评论组件暂存，重新登录回到同一篇文章时恢复。
 */

const STORAGE_KEY = 'blog.commentDrafts'

interface CommentDraft {
  account: string
  postId: string
  content: string
}

function readDrafts(): CommentDraft[] {
  let raw: string | null = null
  try {
    raw = sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return []
  }
  if (!raw) {
    return []
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed.filter((item): item is CommentDraft => {
      if (!item || typeof item !== 'object') {
        return false
      }
      const draft = item as Partial<CommentDraft>
      return (
        typeof draft.account === 'string' &&
        typeof draft.postId === 'string' &&
        typeof draft.content === 'string'
      )
    })
  } catch {
    return []
  }
}

function writeDrafts(drafts: CommentDraft[]) {
  try {
    if (drafts.length === 0) {
      sessionStorage.removeItem(STORAGE_KEY)
    } else {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(drafts))
    }
  } catch {
    // 存储不可用时不影响评论本身的交互
  }
}

/** 保存一条评论草稿；内容为空时视为删除。 */
export function saveCommentDraft(account: string, postId: string, content: string) {
  if (!postId) {
    return
  }
  const drafts = readDrafts().filter(
    (draft) => !(draft.account === account && draft.postId === postId),
  )
  if (content) {
    drafts.push({ account, postId, content })
  }
  writeDrafts(drafts)
}

/** 读取指定账号在指定文章下的评论草稿，没有时返回空字符串。 */
export function loadCommentDraft(account: string, postId: string): string {
  const drafts = readDrafts()
  for (let index = drafts.length - 1; index >= 0; index -= 1) {
    const draft = drafts[index]
    if (draft.account === account && draft.postId === postId) {
      return draft.content
    }
  }
  return ''
}

/** 删除指定账号在指定文章下的评论草稿。 */
export function removeCommentDraft(account: string, postId: string) {
  const drafts = readDrafts()
  const next = drafts.filter(
    (draft) => !(draft.account === account && draft.postId === postId),
  )
  if (next.length !== drafts.length) {
    writeDrafts(next)
  }
}

/** 清理当前标签页的全部评论草稿。 */
export function clearCommentDrafts() {
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // 忽略存储不可用
  }
}

/** 换账号登录时清理不属于新账号的评论草稿，同账号草稿保留。 */
export function clearCommentDraftsExceptAccount(account: string) {
  const drafts = readDrafts()
  const next = drafts.filter((draft) => draft.account === account)
  if (next.length !== drafts.length) {
    writeDrafts(next)
  }
}
