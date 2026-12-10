import { Fragment, useState, type ReactNode } from "react"

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

const KW_RE =
  /\b(const|let|var|function|return|if|else|for|while|switch|case|break|continue|async|await|import|from|export|default|class|interface|type|extends|implements|def|elif|pass|try|except|finally|raise|with|as|in|not|and|or|true|false|null|undefined|None|True|False|SELECT|FROM|WHERE|INSERT|UPDATE|DELETE|JOIN|ORDER|BY|LIMIT)\b/g

function highlightPlainCode(code: string): string {
  const safe = escapeHtml(code)
  return safe
    .replace(/(\/\/[^\n]*|#[^\n]*)/g, '<span class="capy-tok-com">$1</span>')
    .replace(/(&quot;[^&]*?&quot;|&#39;[^&]*?&#39;|`[^`]*?`)/g, '<span class="capy-tok-str">$1</span>')
    .replace(KW_RE, '<span class="capy-tok-kw">$1</span>')
    .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="capy-tok-num">$1</span>')
}

function safeHref(raw: string): string {
  if (raw.startsWith("/")) return raw
  try {
    const u = new URL(raw)
    if (u.protocol === "https:" || u.protocol === "http:") return u.href
  } catch {}
  return "#"
}

function inlineMarkdown(value: string): ReactNode[] {
  const pattern = /(\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`)/g
  const nodes: ReactNode[] = []
  let cursor = 0
  let match: RegExpExecArray | null

  while ((match = pattern.exec(value))) {
    if (match.index > cursor) nodes.push(value.slice(cursor, match.index))
    if (match[2] && match[3]) {
      const href = safeHref(match[3])
      const external = /^https?:\/\//.test(href) && !href.startsWith(window.location.origin)
      nodes.push(
        <a
          key={match.index}
          href={href}
          target={external ? "_blank" : undefined}
          rel={external ? "noreferrer noopener" : undefined}
        >
          {match[2]}
        </a>,
      )
    } else if (match[4]) {
      nodes.push(<strong key={match.index}>{match[4]}</strong>)
    } else if (match[5]) {
      nodes.push(<code key={match.index}>{match[5]}</code>)
    }
    cursor = pattern.lastIndex
  }
  if (cursor < value.length) nodes.push(value.slice(cursor))
  return nodes
}

function CodeBlockCard({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="capy-code">
      <div className="capy-code__head">
        <span>{lang || "code"}</span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(code).catch(() => {})
            setCopied(true)
            window.setTimeout(() => setCopied(false), 1400)
          }}
        >
          {copied ? "✓" : "Copy"}
        </button>
      </div>
      <pre>
        <code dangerouslySetInnerHTML={{ __html: highlightPlainCode(code) }} />
      </pre>
    </div>
  )
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map(c => c.trim())
}

function isTableSeparator(line: string): boolean {
  const t = line.trim()
  return /^\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(t) || /^\|(\s*:?-+:?\s*\|)+$/.test(t)
}

export default function SupportMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r/g, "").split("\n")
  const output: ReactNode[] = []
  let index = 0

  while (index < lines.length) {
    const raw = lines[index]
    const line = raw.trim()
    if (!line) {
      index += 1
      continue
    }

    // Fenced code blocks (supports streaming unclosed block too)
    if (line.startsWith("```")) {
      const lang = line.slice(3).trim()
      const buf: string[] = []
      index += 1
      while (index < lines.length && !lines[index].trim().startsWith("```")) {
        buf.push(lines[index])
        index += 1
      }
      if (index < lines.length && lines[index].trim().startsWith("```")) index += 1
      output.push(<CodeBlockCard key={`code-${index}`} lang={lang} code={buf.join("\n")} />)
      continue
    }

    // Tables
    if (line.includes("|") && index + 1 < lines.length && isTableSeparator(lines[index + 1])) {
      const headers = splitTableRow(line)
      index += 2
      const rows: string[][] = []
      while (index < lines.length && lines[index].trim().includes("|") && !lines[index].trim().startsWith("```")) {
        rows.push(splitTableRow(lines[index]))
        index += 1
      }
      output.push(
        <div className="capy-table-wrap" key={`tbl-${index}`}>
          <table className="capy-table">
            <thead>
              <tr>
                {headers.map((h, i) => (
                  <th key={i}>{inlineMarkdown(h)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>
                  {headers.map((_, ci) => (
                    <td key={ci}>{inlineMarkdown(r[ci] || "")}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      continue
    }

    const heading = line.match(/^(#{1,4})\s+(.+)$/)
    if (heading) {
      output.push(<h4 key={index}>{inlineMarkdown(heading[2])}</h4>)
      index += 1
      continue
    }
    if (line.startsWith("> ")) {
      output.push(<blockquote key={index}>{inlineMarkdown(line.slice(2))}</blockquote>)
      index += 1
      continue
    }
    if (/^[-*] /.test(line)) {
      const items: ReactNode[] = []
      while (index < lines.length && /^[-*] /.test(lines[index].trim())) {
        items.push(<li key={index}>{inlineMarkdown(lines[index].trim().slice(2))}</li>)
        index += 1
      }
      output.push(<ul key={`list-${index}`}>{items}</ul>)
      continue
    }
    if (/^\d+\. /.test(line)) {
      const items: ReactNode[] = []
      while (index < lines.length && /^\d+\. /.test(lines[index].trim())) {
        items.push(<li key={index}>{inlineMarkdown(lines[index].trim().replace(/^\d+\. /, ""))}</li>)
        index += 1
      }
      output.push(<ol key={`ordered-${index}`}>{items}</ol>)
      continue
    }
    output.push(<p key={index}>{inlineMarkdown(line)}</p>)
    index += 1
  }

  return <Fragment>{output}</Fragment>
}
