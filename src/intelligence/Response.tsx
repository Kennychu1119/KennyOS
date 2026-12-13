import { Fragment, useState } from 'react'
import { useLocale } from '../locale/context'

export function CopyText({ value, code = false }: { value: string; code?: boolean }) {
  const { t } = useLocale()
  const [result, setResult] = useState('')
  async function copy() {
    try { await navigator.clipboard.writeText(value); setResult(t('Copied', '已复制')) }
    catch { setResult(t('Copy unavailable', '无法复制')) }
  }
  return <button type="button" className="ki-quiet" onClick={() => void copy()}>{result || (code ? t('Copy code', '复制代码') : t('Copy response', '复制回复'))}</button>
}

function inline(text: string) {
  const parts = text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|\[[^\]\n]+\]\([^\s)]+\))/g)
  return parts.map((part, index) => {
    if (/^`[^`]+`$/.test(part)) return <code key={index}>{part.slice(1, -1)}</code>
    if (/^\*\*.+\*\*$/.test(part)) return <strong key={index}>{part.slice(2, -2)}</strong>
    const match = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
    const url = match && URL.parse(match[2])
    if (url && (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) {
      return <a key={index} href={url.href} target="_blank" rel="noopener noreferrer">{match[1]}</a>
    }
    return <Fragment key={index}>{part}</Fragment>
  })
}

export function ResponseText({ text }: { text: string }) {
  const lines = text.split(/\r?\n/)
  const blocks = []
  const list = /^(?:([-+*])|([0-9]+)\.)\s+(.*)$/
  const cells = (line: string) => line.replace(/^\s*\||\|\s*$/g, '').split('|').map(value => value.trim())
  for (let i = 0; i < lines.length;) {
    const start = i
    const line = lines[i++]
    const fence = /^`{3,}([\w+-]*)\s*$/.exec(line)
    if (fence) {
      const code = []
      while (i < lines.length && !/^`{3,}\s*$/.test(lines[i])) code.push(lines[i++])
      if (i < lines.length) i++
      const value = code.join('\n')
      blocks.push(<div className="ki-code" key={start}><div><span>{fence[1]}</span><CopyText value={value} code /></div><pre><code>{value}</code></pre></div>)
      continue
    }
    if (!line.trim()) continue
    const heading = /^(#{1,6})\s+(.*)$/.exec(line)
    const first = list.exec(line)
    if (heading) blocks.push(<div className="ki-response-heading" role="heading" aria-level={Math.min(6, heading[1].length + 3)} key={start}>{inline(heading[2])}</div>)
    else if (first) {
      const kind = !!first[2]
      const items = [first[3]]
      while (i < lines.length) {
        const next = list.exec(lines[i])
        if (!next || !!next[2] !== kind) break
        items.push(next[3]); i++
      }
      const Tag = kind ? 'ol' : 'ul'
      blocks.push(<Tag key={start}>{items.map((item, index) => <li key={index}>{inline(item)}</li>)}</Tag>)
    } else if (line.startsWith('>')) {
      const quotes = [line.replace(/^>\s?/, '')]
      while (lines[i]?.startsWith('>')) quotes.push(lines[i++].replace(/^>\s?/, ''))
      blocks.push(<blockquote key={start}>{inline(quotes.join('\n'))}</blockquote>)
    } else if (line.includes('|') && lines[i]?.includes('|') && cells(lines[i]).every(cell => /^:?-{3,}:?$/.test(cell))) {
      i++
      const columns = cells(line).slice(0, 20)
      const rows = []
      while (lines[i]?.includes('|')) rows.push(cells(lines[i++]))
      blocks.push(<div className="ki-table" key={start} tabIndex={0}><table><thead><tr>{columns.map((cell, column) => <th scope="col" key={column}>{inline(cell)}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index}>{columns.map((_, column) => <td key={column}>{inline(row[column] ?? '')}</td>)}</tr>)}</tbody></table></div>)
    } else blocks.push(<p key={start}>{inline(line)}</p>)
  }
  return <div className="ki-response">{blocks}</div>
}
