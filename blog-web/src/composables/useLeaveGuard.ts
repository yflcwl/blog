/** 当前页面登记的离开检查函数。返回 true 表示允许离开。 */
export type LeaveGuard = () => Promise<boolean>

let activeGuard: LeaveGuard | null = null

/** 登记当前活动页面的离开检查函数；返回注销函数，只注销自己登记的函数。 */
export function registerLeaveGuard(guard: LeaveGuard): () => void {
  activeGuard = guard
  return () => {
    if (activeGuard === guard) {
      activeGuard = null
    }
  }
}

/** 执行当前页面的离开检查；没有登记时允许离开。 */
export async function runActiveLeaveGuard(): Promise<boolean> {
  if (!activeGuard) return true
  return activeGuard()
}
