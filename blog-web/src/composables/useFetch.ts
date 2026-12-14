import { ref, shallowRef, watch, type WatchSource } from 'vue'
import { ApiError } from '../api/http'

/** 按 trigger 的取值请求数据。trigger 变化时重新请求；请求期间保留上一次的结果，页面不会闪空。 */
export function useFetch<T>(trigger: WatchSource, load: () => Promise<T>) {
  const data = shallowRef<T | null>(null)
  const loading = ref(false)
  /** 最近一次请求失败时的异常，成功后清空。调用方从它的 status 上区分失败的原因。 */
  const error = shallowRef<ApiError | null>(null)

  // 请求序号：响应返回时如果已经有更新的请求发出，这次的结果就丢弃
  let request = 0

  async function run() {
    const current = ++request
    loading.value = true
    error.value = null
    try {
      const result = await load()
      if (current === request) {
        data.value = result
      }
    } catch (cause) {
      if (current === request) {
        // 正常情况下 load 抛出 ApiError；其他异常也统一成同一种错误
        error.value = cause instanceof ApiError
          ? cause
          : new ApiError(-1, cause instanceof Error ? cause.message : '请求失败', 0)
      }
    } finally {
      if (current === request) {
        loading.value = false
      }
    }
  }

  watch(
    trigger,
    () => {
      void run()
    },
    { immediate: true },
  )

  return { data, loading, error, reload: run }
}
