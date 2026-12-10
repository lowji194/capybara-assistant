import { Fragment, type ReactNode } from "react"

function inlineMarkdown(value: string): ReactNode[] {
  const pattern = /(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`)/g
  const nodes: ReactNode[] = []
  let cursor = 0
  let match: RegExpExecArray | null

  while ((match = pattern.exec(value))) {
    if (match.index > cursor) nodes.push(value.slice(cursor, match.index))
    if (match[2] && match[3]) {
      nodes.push(<a key={match.index} href={match[3]} target="_blank" rel="noreferrer">{match[2]}</a>)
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

export default function SupportMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r/g, "").split("\n")
  const output: ReactNode[] = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index].trim()
    if (!line) {
      index += 1
      continue
    }
    if (line.startsWith("### ")) {
      output.push(<h4 key={index}>{inlineMarkdown(line.slice(4))}</h4>)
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
