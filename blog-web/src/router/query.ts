/** 读取地址栏中的查询参数。同一个参数出现多次时 vue-router 给出数组，这里一律按没有这个参数处理。 */

export function queryString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/** 地址中的页码。不是正整数时按第 1 页处理，所以手动改错的地址也能打开。 */
export function pageNumber(value: unknown): number {
  const number = Number(queryString(value))
  return Number.isInteger(number) && number >= 1 ? number : 1
}
