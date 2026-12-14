import MarkdownIt from 'markdown-it'

export interface LocalImageRef {
  target: string
  fileName: string
}

export interface ParsedMarkdown {
  title: string
  contentMd: string
  localImages: LocalImageRef[]
}

const md = new MarkdownIt({ html: false, linkify: false, breaks: false })

// ![alt](<target> "title") 或 ![alt](target "title")
const IMAGE_PATTERN = '!\\[([^\\]]*)\\]\\(\\s*(?:<([^>\\n]*)>|([^\\s)]+))(\\s+(?:"[^"]*"|\'[^\']*\'|\\([^)]*\\)))?\\s*\\)'
const IMAGE_TARGET_PATTERN = /(!\[[^\]]*\]\(\s*)(?:<([^>\n]*)>|([^\s)]+))/g

// 可带引用块前缀的 [id]: target "title"；保留缩进/引用前缀、标签、冒号后的空白和可选 title
const REFERENCE_DEFINITION_PATTERN =
  /^((?:[ \t]*>[ \t]?)*[ \t]*)(\[[^\]\n]+\]:[ \t]*)(<[^>\n]*>|[^\s]+?)([ \t]*(?:"[^"\n]*"|'[^'\n]*'|\([^)\n]*\))?[ \t]*)$/

function createImageRegex(): RegExp {
  return new RegExp(IMAGE_PATTERN, 'g')
}

function isRemoteTarget(target: string): boolean {
  return /^(https?:)?\/\//i.test(target) || /^data:/i.test(target)
}

function stripExtension(fileName: string): string {
  const index = fileName.lastIndexOf('.')
  return index > 0 ? fileName.slice(0, index) : fileName
}

function decodePathSegment(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

function toLocalFileName(rawSrc: string): string {
  // 先从原始引用路径上去掉查询参数/锚点，避免把编码后的 %23、%3F 当成后缀截断
  const rawPath = rawSrc.split(/[?#]/, 1)[0] ?? ''
  const decodedPath = rawPath
    .split(/[\\/]/)
    .map((segment) => decodePathSegment(segment))
    .join('/')
  const segments = decodedPath.split(/[\\/]/)
  return segments[segments.length - 1] ?? ''
}

function toCanonicalTarget(rawTarget: string): string {
  return decodePathSegment(rawTarget)
}

function encodeTargetBackslashes(target: string): string {
  return target.replace(/\\/g, '%5C')
}

function protectReferenceBackslashes(source: string): string {
  return source
    .split('\n')
    .map((line) => {
      const hasCarriageReturn = line.endsWith('\r')
      const body = hasCarriageReturn ? line.slice(0, -1) : line
      const match = REFERENCE_DEFINITION_PATTERN.exec(body)
      if (!match) {
        return line
      }
      const prefix = match[1] ?? ''
      const label = match[2] ?? ''
      const rawTarget = match[3] ?? ''
      const suffix = match[4] ?? ''
      const hasAngleBrackets = rawTarget.startsWith('<') && rawTarget.endsWith('>')
      const target = stripAngleBrackets(rawTarget)
      const protectedTarget = `${hasAngleBrackets ? '<' : ''}${encodeTargetBackslashes(target)}${hasAngleBrackets ? '>' : ''}`
      return `${prefix}${label}${protectedTarget}${suffix}${hasCarriageReturn ? '\r' : ''}`
    })
    .join('\n')
}

// markdown-it 会把目标中的 `\_`、`\.` 等反斜杠转义消费掉；解析前把目标里的反斜杠编码，
// 使 token src 解码后还原为原始路径（替换侧也按原始路径查表）。
function protectDestinationBackslashes(source: string): string {
  const protectedReferences = protectReferenceBackslashes(source)
  return protectedReferences.replace(
    IMAGE_TARGET_PATTERN,
    (whole: string, prefix: string, angleTarget: string | undefined, plainTarget: string | undefined) => {
      if (angleTarget !== undefined) {
        return `${prefix}<${encodeTargetBackslashes(angleTarget)}>`
      }
      if (plainTarget !== undefined) {
        return `${prefix}${encodeTargetBackslashes(plainTarget)}`
      }
      return whole
    },
  )
}

function getCodeBlockLines(source: string): Set<number> {
  const tokens = md.parse(source, {})
  const lines = new Set<number>()
  for (const token of tokens) {
    if ((token.type === 'fence' || token.type === 'code_block') && token.map) {
      for (let line = token.map[0]; line < token.map[1]; line++) {
        lines.add(line)
      }
    }
  }
  return lines
}

function stripAngleBrackets(target: string): string {
  if (target.startsWith('<') && target.endsWith('>')) {
    return target.slice(1, -1)
  }
  return target
}

function isEscaped(text: string, index: number): boolean {
  let backslashes = 0
  for (let cursor = index - 1; cursor >= 0 && text[cursor] === '\\'; cursor--) {
    backslashes++
  }
  return backslashes % 2 === 1
}

type InlineCodeRange = [number, number]

function findClosingBacktickRun(
  text: string,
  fromIndex: number,
  runLength: number,
): { start: number; end: number } | null {
  let search = fromIndex
  while (search < text.length) {
    if (text[search] !== '`') {
      search++
      continue
    }
    let end = search
    while (text[end] === '`') {
      end++
    }
    if (end - search === runLength) {
      return { start: search, end }
    }
    search = end
  }
  return null
}

function findInlineCodeRangesByLine(
  lines: string[],
  codeBlockLines: ReadonlySet<number>,
): Map<number, InlineCodeRange[]> {
  const rangesByLine = new Map<number, InlineCodeRange[]>()
  const addRange = (lineIndex: number, start: number, end: number) => {
    if (end <= start) {
      return
    }
    const ranges = rangesByLine.get(lineIndex)
    if (ranges) {
      ranges.push([start, end])
    } else {
      rangesByLine.set(lineIndex, [[start, end]])
    }
  }

  let open: { line: number; column: number; runLength: number; pendingLines: number[] } | null = null
  let lineIndex = 0
  let column = 0
  while (lineIndex < lines.length) {
    const line = lines[lineIndex] ?? ''
    if (codeBlockLines.has(lineIndex) || line.trim() === '') {
      open = null
      lineIndex++
      column = 0
      continue
    }

    if (open) {
      const close = findClosingBacktickRun(line, column, open.runLength)
      if (!close) {
        open.pendingLines.push(lineIndex)
        lineIndex++
        column = 0
        continue
      }
      addRange(open.line, open.column, lines[open.line]?.length ?? 0)
      for (const pendingLine of open.pendingLines) {
        addRange(pendingLine, 0, lines[pendingLine]?.length ?? 0)
      }
      addRange(lineIndex, 0, close.end)
      column = close.end
      open = null
      continue
    }

    if (column >= line.length) {
      lineIndex++
      column = 0
      continue
    }
    if (line[column] !== '`' || isEscaped(line, column)) {
      column++
      continue
    }
    let runEnd = column
    while (line[runEnd] === '`') {
      runEnd++
    }
    const runLength = runEnd - column
    const close = findClosingBacktickRun(line, runEnd, runLength)
    if (close) {
      addRange(lineIndex, column, close.end)
      column = close.end
      continue
    }
    open = { line: lineIndex, column, runLength, pendingLines: [] }
    lineIndex++
    column = 0
  }
  return rangesByLine
}

function replaceInlineCodeSafe(
  text: string,
  urls: ReadonlyMap<string, string>,
  codeRanges: InlineCodeRange[],
): string {
  const regex = createImageRegex()
  let result = ''
  let lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = regex.exec(text)) !== null) {
    const start = match.index
    if (codeRanges.some(([rangeStart, rangeEnd]) => start >= rangeStart && start < rangeEnd)) {
      continue
    }
    const alt = match[1] ?? ''
    const rawTarget = match[2] ?? match[3] ?? ''
    const title = match[4] ?? ''
    const url = urls.get(toCanonicalTarget(rawTarget))
    if (url === undefined) {
      continue
    }
    result += text.slice(lastIndex, start) + `![${alt}](${url}${title})`
    lastIndex = start + match[0].length
  }
  return result + text.slice(lastIndex)
}

function replaceInLine(
  body: string,
  urls: ReadonlyMap<string, string>,
  codeRanges: InlineCodeRange[],
): string {
  const lineStartsInCode = codeRanges.some(([start, end]) => start === 0 && end > 0)
  if (!lineStartsInCode) {
    const definition = REFERENCE_DEFINITION_PATTERN.exec(body)
    if (definition) {
      const indent = definition[1] ?? ''
      const label = definition[2] ?? ''
      const rawTarget = stripAngleBrackets(definition[3] ?? '')
      const suffix = definition[4] ?? ''
      const url = urls.get(toCanonicalTarget(rawTarget))
      if (url === undefined) {
        return body
      }
      return `${indent}${label}${url}${suffix}`
    }
  }
  return replaceInlineCodeSafe(body, urls, codeRanges)
}

interface HeadingMatch {
  title: string
  endLine: number
}

function extractHeadingTitle(source: string, firstIndex: number): HeadingMatch | null {
  const tokens = md.parse(source, {})
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!
    const map = token.map
    if (
      token.type === 'heading_open' &&
      token.tag === 'h1' &&
      token.level === 0 &&
      map !== null &&
      map[0] === firstIndex
    ) {
      const inline = tokens[index + 1]
      if (inline?.type === 'inline') {
        const heading = inline.content.trim()
        if (heading !== '') {
          return { title: heading, endLine: map[1] ?? firstIndex + 1 }
        }
      }
      return null
    }
  }
  return null
}

function collectLocalImages(contentMd: string): LocalImageRef[] {
  const tokens = md.parse(protectDestinationBackslashes(contentMd), {})
  const localImages: LocalImageRef[] = []
  const seenTargets = new Set<string>()
  for (const token of tokens) {
    if (!token.children) {
      continue
    }
    for (const child of token.children) {
      if (child.type !== 'image') {
        continue
      }
      const attrSrc = child.attrGet('src')
      const rawSrc = typeof attrSrc === 'string' ? attrSrc : ''
      if (!rawSrc || isRemoteTarget(rawSrc)) {
        continue
      }
      const target = toCanonicalTarget(rawSrc)
      if (isRemoteTarget(target) || seenTargets.has(target)) {
        continue
      }
      seenTargets.add(target)
      localImages.push({ target, fileName: toLocalFileName(rawSrc) })
    }
  }
  return localImages
}

export function parseMarkdown(fileName: string, source: string): ParsedMarkdown {
  const normalized = source.replace(/\r\n?/g, '\n')
  const lines = normalized.split('\n')
  const firstIndex = lines.findIndex((line) => line.trim() !== '')

  let title: string
  let contentMd: string

  if (firstIndex === -1) {
    title = stripExtension(fileName)
    contentMd = ''
  } else {
    const heading = extractHeadingTitle(normalized, firstIndex)
    if (heading !== null) {
      title = heading.title
      contentMd = lines.slice(heading.endLine).join('\n').replace(/^(?:[ \t]*\n)+/, '')
    } else {
      title = stripExtension(fileName)
      contentMd = lines.slice(firstIndex).join('\n')
    }
  }

  return { title, contentMd, localImages: collectLocalImages(contentMd) }
}

export function matchImageFiles(refs: LocalImageRef[], files: File[]): Map<string, File> {
  const byName = new Map<string, File>()
  for (const file of files) {
    const key = file.name.toLowerCase()
    if (!byName.has(key)) {
      byName.set(key, file)
    }
  }

  const matched = new Map<string, File>()
  for (const ref of refs) {
    const file = byName.get(ref.fileName.toLowerCase())
    if (file) {
      matched.set(ref.target, file)
    }
  }
  return matched
}

export function replaceLocalImages(markdown: string, urls: ReadonlyMap<string, string>): string {
  const normalized = markdown.replace(/\r\n?/g, '\n')
  const codeBlockLines = getCodeBlockLines(normalized)
  const lines = markdown.split('\n')
  const bodies = lines.map((line) => (line.endsWith('\r') ? line.slice(0, -1) : line))
  const codeRangesByLine = findInlineCodeRangesByLine(bodies, codeBlockLines)
  return lines
    .map((line, index) => {
      if (codeBlockLines.has(index)) {
        return line
      }
      const hasCarriageReturn = line.endsWith('\r')
      const body = bodies[index] ?? ''
      const replaced = replaceInLine(body, urls, codeRangesByLine.get(index) ?? [])
      return hasCarriageReturn ? `${replaced}\r` : replaced
    })
    .join('\n')
}
