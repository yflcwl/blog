/** 接口返回的时间是 ISO 8601 格式，页面上只显示其中的日期部分。直接取文字，不换算时区。 */

const DATE_PATTERN = /^(\d{4}-\d{2}-\d{2})/

export function formatDate(isoTime: string | null | undefined): string {
  return isoTime?.match(DATE_PATTERN)?.[1] ?? ''
}

/** 归档页把文章按年和月分组后，每篇前面只显示月和日。 */
export function formatMonthDay(isoTime: string | null | undefined): string {
  const date = formatDate(isoTime)
  return date ? date.slice(5) : ''
}

/** 后台列表显示日期和时间，精确到分钟。 */
export function formatDateTime(isoTime: string | null | undefined): string {
  const date = formatDate(isoTime)
  const time = isoTime?.match(/T(\d{2}:\d{2})/)?.[1] ?? ''
  return time ? `${date} ${time}` : date
}
