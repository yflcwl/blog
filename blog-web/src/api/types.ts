/** 后端分页接口的统一返回格式。 */
export interface PageResult<T> {
  list: T[]
  page: number
  size: number
  total: number
}
