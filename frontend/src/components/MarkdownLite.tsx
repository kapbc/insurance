import { Fragment, type ReactNode } from 'react'

/** 行内解析：**加粗** 与 `行内代码` */
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter((t) => t.length > 0)
  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return <strong key={key}>{token.slice(2, -2)}</strong>
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code key={key} className="md-code">
          {token.slice(1, -1)}
        </code>
      )
    }
    return <Fragment key={key}>{token}</Fragment>
  })
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(line) && line.includes('-')
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())
}

interface Block {
  type: 'heading' | 'paragraph' | 'ul' | 'ol' | 'quote' | 'table' | 'hr'
  level?: number
  lines?: string[]
  ordered?: string[]
  rows?: string[][]
}

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const blocks: Block[] = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index]
    const trimmed = line.trim()

    if (!trimmed) {
      index += 1
      continue
    }

    // 表格
    if (trimmed.includes('|') && index + 1 < lines.length && isTableSeparator(lines[index + 1])) {
      const rows: string[][] = [splitTableRow(trimmed)]
      index += 2
      while (index < lines.length && lines[index].includes('|') && lines[index].trim()) {
        rows.push(splitTableRow(lines[index]))
        index += 1
      }
      blocks.push({ type: 'table', rows })
      continue
    }

    // 分隔线
    if (/^-{3,}$/.test(trimmed)) {
      blocks.push({ type: 'hr' })
      index += 1
      continue
    }

    // 标题
    const heading = trimmed.match(/^(#{1,4})\s+(.*)$/)
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1].length, lines: [heading[2]] })
      index += 1
      continue
    }

    // 引用
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = []
      while (index < lines.length && lines[index].trim().startsWith('>')) {
        quoteLines.push(lines[index].trim().replace(/^>\s?/, ''))
        index += 1
      }
      blocks.push({ type: 'quote', lines: quoteLines })
      continue
    }

    // 无序列表
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = []
      while (index < lines.length && /^[-*]\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^[-*]\s+/, ''))
        index += 1
      }
      blocks.push({ type: 'ul', lines: items })
      continue
    }

    // 有序列表
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = []
      while (index < lines.length && /^\d+\.\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^\d+\.\s+/, ''))
        index += 1
      }
      blocks.push({ type: 'ol', ordered: items })
      continue
    }

    // 段落：连续非空、非特殊起始行
    const paragraphLines: string[] = []
    while (index < lines.length) {
      const current = lines[index].trim()
      if (
        !current ||
        /^#{1,4}\s+/.test(current) ||
        current.startsWith('>') ||
        /^[-*]\s+/.test(current) ||
        /^\d+\.\s+/.test(current) ||
        /^-{3,}$/.test(current) ||
        (current.includes('|') && index + 1 < lines.length && isTableSeparator(lines[index + 1]))
      ) {
        break
      }
      paragraphLines.push(current)
      index += 1
    }
    if (paragraphLines.length > 0) blocks.push({ type: 'paragraph', lines: paragraphLines })
  }

  return blocks
}

/** 轻量 Markdown 渲染：标题、段落、加粗、行内代码、有序/无序列表、引用、表格、分隔线 */
export function MarkdownLite({ content }: { content: string }) {
  // 流式输出时末尾可能停在未闭合的 ** 上，先隐藏落单的标记，避免闪烁出原始符号
  let normalized = content
  const boldMarkers = normalized.match(/\*\*/g)
  if (boldMarkers && boldMarkers.length % 2 === 1) {
    const last = normalized.lastIndexOf('**')
    normalized = normalized.slice(0, last) + normalized.slice(last + 2)
  }
  const blocks = parseBlocks(normalized)

  return (
    <div className="md">
      {blocks.map((block, blockIndex) => {
        const key = `block-${blockIndex}`
        switch (block.type) {
          case 'heading': {
            const text = block.lines?.[0] ?? ''
            return (
              <h4 key={key} className="md-heading">
                {renderInline(text, key)}
              </h4>
            )
          }
          case 'paragraph':
            return (
              <p key={key} className="md-p">
                {block.lines?.map((line, lineIndex) => (
                  <Fragment key={`${key}-${lineIndex}`}>
                    {lineIndex > 0 && <br />}
                    {renderInline(line, `${key}-${lineIndex}`)}
                  </Fragment>
                ))}
              </p>
            )
          case 'ul':
            return (
              <ul key={key} className="md-ul">
                {block.lines?.map((item, itemIndex) => (
                  <li key={`${key}-${itemIndex}`}>{renderInline(item, `${key}-${itemIndex}`)}</li>
                ))}
              </ul>
            )
          case 'ol':
            return (
              <ol key={key} className="md-ol">
                {block.ordered?.map((item, itemIndex) => (
                  <li key={`${key}-${itemIndex}`}>{renderInline(item, `${key}-${itemIndex}`)}</li>
                ))}
              </ol>
            )
          case 'quote':
            return (
              <blockquote key={key} className="md-quote">
                {block.lines?.map((line, lineIndex) => (
                  <p key={`${key}-${lineIndex}`}>{renderInline(line, `${key}-${lineIndex}`)}</p>
                ))}
              </blockquote>
            )
          case 'table': {
            const rows = block.rows ?? []
            const [header, ...body] = rows
            return (
              <div key={key} className="md-table-wrap">
                <table className="md-table">
                  <thead>
                    <tr>
                      {header?.map((cell, cellIndex) => (
                        <th key={`${key}-h-${cellIndex}`}>{renderInline(cell, `${key}-h-${cellIndex}`)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {body.map((row, rowIndex) => (
                      <tr key={`${key}-r-${rowIndex}`}>
                        {row.map((cell, cellIndex) => (
                          <td key={`${key}-r-${rowIndex}-${cellIndex}`}>
                            {renderInline(cell, `${key}-r-${rowIndex}-${cellIndex}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          }
          case 'hr':
            return <hr key={key} className="md-hr" />
          default:
            return null
        }
      })}
    </div>
  )
}
