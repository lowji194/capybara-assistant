import { useEffect, useState } from "react"
import { isEmotion, type Emotion } from "./petEngine"
import { startWorkerChat, type StreamPhase } from "./chatWorker"

export type ChatConfig = {
  endpoint?: string
  jobStatusEndpoint?: string
  stopEndpoint?: string
  demo?: boolean
  theme?: "original" | "dark" | "auto"
  contactUrl?: string
  githubUrl?: string
  title?: string
  petSize?: number
  position?: "bottom-right" | "bottom-left"
  animSpeed?: number
  language?: "vi" | "en"
  storage?: "local" | "session" | "none"
  idleSleepMs?: number
}

declare global {
  interface Window {
    TheLoiPetConfig?: ChatConfig
    CapybaraAssistantConfig?: ChatConfig
  }
}

export const config = () => window.CapybaraAssistantConfig || window.TheLoiPetConfig || {}

export function useLocation() {
  const [pathname, set] = useState(location.pathname)
  useEffect(() => {
    const fn = () => set(location.pathname)
    window.addEventListener("popstate", fn)
    window.addEventListener("capybara:navigation", fn)
    return () => {
      window.removeEventListener("popstate", fn)
      window.removeEventListener("capybara:navigation", fn)
    }
  }, [])
  return { pathname }
}

const safeUrl = (raw: string | undefined, fallback: string) => {
  try {
    const u = new URL(raw || fallback, location.origin)
    return ["https:", "http:"].includes(u.protocol) ? u.href : fallback
  } catch {
    return fallback
  }
}

export function useAppSettings() {
  const c = config()
  return {
    contactUrl: safeUrl(c.contactUrl, "https://theloi.io.vn/contact/"),
    githubUrl: safeUrl(c.githubUrl, "https://github.com/lowji194"),
  }
}

export type Message = { role: "user" | "assistant"; content: string }
type Input = {
  jobId: string
  sessionId: string
  lang: "vi" | "en"
  message: string
  history: Message[]
  pagePath: string
  pageTitle: string
  personalization: { profile: string; address: string; responseLength: string; proactive: boolean }
}
type Options = {
  signal?: AbortSignal
  onPhase?: (phase: StreamPhase) => void
  onDelta?: (text: string) => void
  onEmotion?: (emotion: Emotion) => void
}

export async function parseStream(body: ReadableStream<Uint8Array>, opts: Options = {}): Promise<string> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""
  let reply = ""
  let done = false
  const line = (value: string) => {
    if (!value.trim()) return
    const e = JSON.parse(value)
    if (e.type === "error") throw Error("AI error")
    if (e.type === "status" && e.status) opts.onPhase?.(e.status)
    if (e.type === "delta" && typeof e.text === "string") {
      if (reply.length + e.text.length > 16000) throw Error("Response too long")
      reply += e.text
      opts.onDelta?.(e.text)
    }
    if (e.type === "emotion" && isEmotion(e.value)) opts.onEmotion?.(e.value)
    if (e.type === "done") done = true
  }
  try {
    while (true) {
      const r = await reader.read()
      if (r.done) break
      buffer += decoder.decode(r.value, { stream: true })
      if (buffer.length > 1000000) throw Error("Invalid stream")
      let n: number
      while ((n = buffer.indexOf("\n")) >= 0) {
        line(buffer.slice(0, n))
        buffer = buffer.slice(n + 1)
      }
      if (done) break
    }
    buffer += decoder.decode()
    if (buffer.trim() && !done) line(buffer)
    if (!done || !reply.trim()) throw Error("Incomplete AI response")
    return reply
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

function delay(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason)
      return
    }
    const abort = () => {
      clearTimeout(t)
      reject(signal?.reason)
    }
    const t = setTimeout(() => {
      signal?.removeEventListener("abort", abort)
      resolve()
    }, ms)
    signal?.addEventListener("abort", abort, { once: true })
  })
}

export async function pollChatJob(jobId: string): Promise<{
  jobId: string
  status: StreamPhase
  text: string
  emotion: Emotion | null
  error: string | null
} | null> {
  const c = config()
  if (c.demo || !c.endpoint) return null
  const base = c.jobStatusEndpoint || c.endpoint.replace(/\/chat(?:\.php)?$/, "/job/")
  try {
    const url = new URL(`${base}${encodeURIComponent(jobId)}`, location.href)
    if (url.origin !== location.origin) return null
    const res = await fetch(url.href, { credentials: "same-origin", cache: "no-store" })
    if (!res.ok) return null
    const data = (await res.json()) as { jobId?: string; status?: StreamPhase; text?: string; emotion?: string | null; error?: string | null }
    return {
      jobId: data.jobId || jobId,
      status: data.status || "thinking",
      text: typeof data.text === "string" ? data.text : "",
      emotion: isEmotion(data.emotion) ? data.emotion : null,
      error: data.error || null,
    }
  } catch {
    return null
  }
}

export function stopServerChatJob(jobId: string) {
  const c = config()
  if (c.demo || !c.endpoint) return
  const stopUrl = c.stopEndpoint || c.endpoint.replace(/\/chat(?:\.php)?$/, "/stop")
  try {
    const url = new URL(stopUrl, location.href)
    if (url.origin !== location.origin) return
    void fetch(url.href, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId }),
      keepalive: true,
    }).catch(() => {})
  } catch {}
}

export default {
  async post<T>(_path: string, input: Input, opts: Options = {}): Promise<{ data: T }> {
    const c = config()
    if (c.demo === true) {
      opts.onPhase?.("thinking")
      await delay(260, opts.signal)
      opts.onPhase?.("streaming")
      let reply = ""
      const demoParts =
        input.lang === "en"
          ? ["### Demo\n\n", "This is a local preview reply without live backend connection. ", "Visit [Projects](https://theloi.io.vn/projects/) or [Contact](https://theloi.io.vn/contact/)."]
          : ["### Demo\n\n", "Đây là phản hồi thử nghiệm, chưa kết nối máy chủ trả lời trực tiếp. ", "Bạn có thể xem [dự án](https://theloi.io.vn/projects/) hoặc [liên hệ](https://theloi.io.vn/contact/)."]
      for (const part of demoParts) {
        await delay(220, opts.signal)
        reply += part
        opts.onDelta?.(part)
      }
      return { data: { reply } as T }
    }
    if (!c.endpoint) throw Error("Chat endpoint not configured")
    const url = new URL(c.endpoint, location.href)
    if (url.origin !== location.origin) throw Error("Same-origin endpoint required")
    const messages: Message[] = [...input.history.slice(-8), { role: "user", content: input.message }]
    let chars = 0
    const bounded: Message[] = []
    for (const m of messages.reverse()) {
      if (chars + m.content.length > 8000) break
      chars += m.content.length
      bounded.unshift(m)
    }

    return new Promise<{ data: T }>((resolve, reject) => {
      let prevLen = 0
      let settled = false
      const settleResolve = (val: { data: T }) => {
        if (settled) return
        settled = true
        resolve(val)
      }
      const settleReject = (err: unknown) => {
        if (settled) return
        settled = true
        reject(err)
      }
      const sessionUrl = url.pathname.startsWith("/api/")
        ? new URL("/api/assistant/session", location.href).href
        : undefined
      const handle = startWorkerChat({
        jobId: input.jobId,
        url: url.href,
        sessionUrl,
        headers: { "Content-Type": "application/json", "X-TheLoi-Chat": "1" },
        body: {
          jobId: input.jobId,
          sessionId: input.sessionId,
          messages: bounded,
          pagePath: input.pagePath,
          pageTitle: input.pageTitle,
          personalization: input.personalization,
        },
        format: "ndjson",
        callbacks: {
          onPhase: phase => opts.onPhase?.(phase),
          onEmotion: emo => {
            if (isEmotion(emo)) opts.onEmotion?.(emo)
          },
          onDelta: (_delta, fullText) => {
            const slice = fullText.slice(prevLen)
            prevLen = fullText.length
            if (slice) opts.onDelta?.(slice)
          },
          onDone: fullText => settleResolve({ data: { reply: fullText } as T }),
          onError: (errMsg, partialText) => {
            if (errMsg === "aborted") settleReject(opts.signal?.reason || new DOMException("Aborted", "AbortError"))
            else settleReject(Object.assign(new Error(errMsg), { partialText }))
          },
        },
      })

      if (opts.signal) {
        if (opts.signal.aborted) {
          handle.abort()
          stopServerChatJob(input.jobId)
          settleReject(opts.signal.reason || new DOMException("Aborted", "AbortError"))
          return
        }
        opts.signal.addEventListener(
          "abort",
          () => {
            handle.abort()
            stopServerChatJob(input.jobId)
            settleReject(opts.signal?.reason || new DOMException("Aborted", "AbortError"))
          },
          { once: true },
        )
      }
    })
  },
}
