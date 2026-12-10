export type StreamPhase = "idle" | "connecting" | "thinking" | "streaming" | "done" | "error" | "stopped"

export type ActiveJobSnapshot = {
  jobId: string
  prompt: string
  partial: string
  emotion: string | null
  phase: StreamPhase
  startedAt: number
  updatedAt: number
  pagePath: string
  mode: "capybara" | "devos"
}

export type WorkerStreamCallbacks = {
  onPhase?: (phase: StreamPhase, jobId: string) => void
  onDelta?: (delta: string, fullText: string) => void
  onEmotion?: (emotion: string) => void
  onDone?: (fullText: string, emotion: string | null) => void
  onError?: (message: string, partialText: string) => void
}

const WORKER_SCRIPT = `
const jobs = new Map();
async function buildProofHeaders(sessionUrl, headers, signal) {
  const out = Object.assign({}, headers || {});
  if (!sessionUrl || !self.crypto || !self.crypto.subtle) return out;
  try {
    const sRes = await fetch(sessionUrl, { credentials: 'same-origin', cache: 'no-store', signal });
    if (!sRes.ok) return out;
    const ch = await sRes.json();
    if (!ch || !ch.challenge || !ch.sig) return out;
    const prefix = '0'.repeat(Math.max(1, Math.min(5, ch.difficulty || 3)));
    const enc = new TextEncoder();
    let nonce = 0;
    while (nonce < 250000) {
      if (signal && signal.aborted) break;
      const raw = enc.encode(ch.challenge + ':' + nonce);
      const buf = await self.crypto.subtle.digest('SHA-256', raw);
      const bytes = new Uint8Array(buf);
      let hex = '';
      for (let i = 0; i < 4; i++) hex += bytes[i].toString(16).padStart(2, '0');
      if (hex.startsWith(prefix)) {
        out['X-TheLoi-Proof'] = ch.challenge + '.' + ch.exp + '.' + nonce + '.' + ch.sig;
        break;
      }
      nonce++;
    }
  } catch {}
  return out;
}
self.onmessage = async (ev) => {
  const msg = ev.data || {};
  if (msg.type === 'abort') {
    const c = jobs.get(msg.jobId);
    if (c) { c.abort('user_stopped'); jobs.delete(msg.jobId); }
    return;
  }
  if (msg.type !== 'start') return;
  const { jobId, url, sessionUrl, headers, body, format } = msg;
  const controller = new AbortController();
  jobs.set(jobId, controller);
  let reply = '';
  let emotion = null;
  let sawDone = false;
  try {
    self.postMessage({ type: 'phase', jobId, phase: 'connecting' });
    const finalHeaders = await buildProofHeaders(sessionUrl, headers, controller.signal);
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: finalHeaders,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      let errMsg = res.status === 429 ? 'rate_limit' : 'http_' + res.status;
      try {
        const j = await res.json();
        if (j && typeof j.error === 'string' && j.error.trim()) errMsg = j.error.trim();
      } catch {}
      self.postMessage({ type: 'error', jobId, error: errMsg, partial: reply });
      return;
    }
    const ct = res.headers.get('content-type') || '';
    if (format === 'sse' && res.body) {
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const events = buf.split('\\n\\n');
        buf = events.pop() || '';
        for (const block of events) {
          const lines = block.split('\\n');
          const evLine = lines.find((l) => l.startsWith('event:'));
          const dataLine = lines.find((l) => l.startsWith('data:'));
          if (!dataLine) continue;
          const evName = evLine ? evLine.slice(6).trim() : 'message';
          const payloadStr = dataLine.slice(5).trim();
          let p = null;
          try { p = JSON.parse(payloadStr); } catch { continue; }
          if (evName === 'status' && p && p.status) {
            self.postMessage({ type: 'phase', jobId, phase: p.status });
          } else if (evName === 'chunk' && p && typeof p.text === 'string' && p.text) {
            reply += p.text;
            self.postMessage({ type: 'delta', jobId, delta: p.text, fullText: reply });
          } else if (evName === 'done') {
            sawDone = true;
            self.postMessage({ type: 'done', jobId, fullText: reply, emotion, model: p && p.model });
            return;
          } else if (evName === 'error') {
            self.postMessage({ type: 'error', jobId, error: (p && p.error) || 'stream_error', partial: reply });
            return;
          }
        }
      }
      if (!sawDone) {
        if (reply.trim()) self.postMessage({ type: 'done', jobId, fullText: reply, emotion });
        else self.postMessage({ type: 'error', jobId, error: 'incomplete_stream', partial: reply });
      }
      return;
    }

    if (ct.includes('application/x-ndjson') && res.body) {
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      const handleNdjson = (line) => {
        if (!line.trim()) return;
        let p = null;
        try { p = JSON.parse(line); } catch { return; }
        if (p.type === 'status' && p.status) {
          self.postMessage({ type: 'phase', jobId, phase: p.status });
        } else if (p.type === 'emotion' && typeof p.value === 'string') {
          emotion = p.value;
          self.postMessage({ type: 'emotion', jobId, value: p.value });
        } else if (p.type === 'delta' && typeof p.text === 'string' && p.text) {
          if (reply.length + p.text.length <= 16000) {
            reply += p.text;
            self.postMessage({ type: 'delta', jobId, delta: p.text, fullText: reply });
          }
        } else if (p.type === 'done') {
          sawDone = true;
        } else if (p.type === 'error') {
          throw new Error(p.error || 'stream_error');
        }
      };
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        if (buf.length > 1000000) throw new Error('stream_overflow');
        let idx;
        while ((idx = buf.indexOf('\\n')) >= 0) {
          handleNdjson(buf.slice(0, idx));
          buf = buf.slice(idx + 1);
        }
        if (sawDone) break;
      }
      buf += dec.decode();
      if (buf.trim() && !sawDone) handleNdjson(buf);
      if (sawDone && reply.trim()) {
        self.postMessage({ type: 'done', jobId, fullText: reply, emotion });
      } else {
        self.postMessage({ type: 'error', jobId, error: 'incomplete_stream', partial: reply });
      }
      return;
    }

    const json = await res.json();
    if (typeof json.reply === 'string' && json.reply.trim()) {
      reply = json.reply;
      if (json.emotion) {
        emotion = json.emotion;
        self.postMessage({ type: 'emotion', jobId, value: json.emotion });
      }
      self.postMessage({ type: 'delta', jobId, delta: reply, fullText: reply });
      self.postMessage({ type: 'done', jobId, fullText: reply, emotion });
    } else {
      self.postMessage({ type: 'error', jobId, error: 'invalid_reply', partial: reply });
    }
  } catch (err) {
    if (controller.signal.aborted) {
      self.postMessage({ type: 'aborted', jobId, partial: reply });
    } else {
      self.postMessage({ type: 'error', jobId, error: (err && err.message) || 'network_error', partial: reply });
    }
  } finally {
    jobs.delete(jobId);
  }
};
`

let sharedWorkerInstance: Worker | null = null
let workerFailed = false
const activeHandles = new Map<string, WorkerStreamCallbacks>()

function ensureWorker(): Worker | null {
  if (workerFailed || typeof Worker === "undefined" || typeof Blob === "undefined" || typeof URL.createObjectURL !== "function") {
    return null
  }
  if (sharedWorkerInstance) return sharedWorkerInstance
  try {
    const blob = new Blob([WORKER_SCRIPT], { type: "application/javascript" })
    const workerUrl = URL.createObjectURL(blob)
    const w = new Worker(workerUrl)
    URL.revokeObjectURL(workerUrl)
    w.onmessage = ev => {
      const d = ev.data || {}
      const cb = activeHandles.get(d.jobId)
      if (!cb) return
      if (d.type === "phase") cb.onPhase?.(d.phase, d.jobId)
      else if (d.type === "emotion") cb.onEmotion?.(d.value)
      else if (d.type === "delta") cb.onDelta?.(d.delta, d.fullText)
      else if (d.type === "done") {
        activeHandles.delete(d.jobId)
        cb.onDone?.(d.fullText, d.emotion || null)
      } else if (d.type === "error" || d.type === "aborted") {
        activeHandles.delete(d.jobId)
        if (d.type === "aborted") cb.onError?.("aborted", d.partial || "")
        else cb.onError?.(d.error || "stream_error", d.partial || "")
      }
    }
    w.onerror = () => {
      workerFailed = true
      sharedWorkerInstance = null
    }
    sharedWorkerInstance = w
    return w
  } catch {
    workerFailed = true
    return null
  }
}

export function startWorkerChat(params: {
  jobId: string
  url: string
  sessionUrl?: string
  headers: Record<string, string>
  body: Record<string, unknown>
  format: "ndjson" | "sse"
  callbacks: WorkerStreamCallbacks
}): { abort: () => void; usedWorker: boolean } {
  const worker = ensureWorker()
  if (worker) {
    activeHandles.set(params.jobId, params.callbacks)
    worker.postMessage({
      type: "start",
      jobId: params.jobId,
      url: params.url,
      sessionUrl: params.sessionUrl,
      headers: params.headers,
      body: params.body,
      format: params.format,
    })
    return {
      usedWorker: true,
      abort: () => {
        activeHandles.delete(params.jobId)
        worker.postMessage({ type: "abort", jobId: params.jobId })
      },
    }
  }

  // Fallback for environments where Worker creation is disabled by policy
  const controller = new AbortController()
  let reply = ""
  let emotion: string | null = null
  void (async () => {
    try {
      params.callbacks.onPhase?.("connecting", params.jobId)
      const finalHeaders: Record<string, string> = { ...params.headers }
      if (params.sessionUrl && typeof crypto !== "undefined" && crypto.subtle) {
        try {
          const sRes = await fetch(params.sessionUrl, { credentials: "same-origin", cache: "no-store", signal: controller.signal })
          if (sRes.ok) {
            const ch = (await sRes.json()) as { challenge?: string; difficulty?: number; exp?: number; sig?: string }
            if (ch?.challenge && ch?.sig) {
              const prefix = "0".repeat(Math.max(1, Math.min(5, ch.difficulty || 3)))
              const enc = new TextEncoder()
              for (let nonce = 0; nonce < 250000; nonce++) {
                if (controller.signal.aborted) break
                const buf = await crypto.subtle.digest("SHA-256", enc.encode(`${ch.challenge}:${nonce}`))
                const bytes = new Uint8Array(buf)
                let hex = ""
                for (let i = 0; i < 4; i++) hex += bytes[i].toString(16).padStart(2, "0")
                if (hex.startsWith(prefix)) {
                  finalHeaders["X-TheLoi-Proof"] = `${ch.challenge}.${ch.exp}.${nonce}.${ch.sig}`
                  break
                }
              }
            }
          }
        } catch {}
      }
      const res = await fetch(params.url, {
        method: "POST",
        credentials: "same-origin",
        headers: finalHeaders,
        body: JSON.stringify(params.body),
        signal: controller.signal,
      })
      if (!res.ok) throw new Error(res.status === 429 ? "rate_limit" : "http_" + res.status)
      const ct = res.headers.get("content-type") || ""
      if (ct.includes("application/x-ndjson") && res.body) {
        const reader = res.body.getReader()
        const dec = new TextDecoder()
        let buf = ""
        let doneFlag = false
        const handleLine = (line: string) => {
          if (!line.trim()) return
          const e = JSON.parse(line)
          if (e.type === "status" && e.status) params.callbacks.onPhase?.(e.status, params.jobId)
          else if (e.type === "emotion" && typeof e.value === "string") {
            emotion = e.value
            params.callbacks.onEmotion?.(e.value)
          } else if (e.type === "delta" && typeof e.text === "string" && e.text) {
            reply += e.text
            params.callbacks.onDelta?.(e.text, reply)
          } else if (e.type === "done") doneFlag = true
          else if (e.type === "error") throw new Error(e.error || "stream_error")
        }
        try {
          while (true) {
            const r = await reader.read()
            if (r.done) break
            buf += dec.decode(r.value, { stream: true })
            let n: number
            while ((n = buf.indexOf("\n")) >= 0) {
              handleLine(buf.slice(0, n))
              buf = buf.slice(n + 1)
            }
            if (doneFlag) break
          }
          buf += dec.decode()
          if (buf.trim() && !doneFlag) handleLine(buf)
        } finally {
          await reader.cancel().catch(() => {})
          reader.releaseLock()
        }
        if (!doneFlag || !reply.trim()) throw new Error("incomplete_stream")
        params.callbacks.onDone?.(reply, emotion)
        return
      }
      const data = await res.json()
      if (typeof data.reply === "string" && data.reply.trim()) {
        reply = data.reply
        if (data.emotion) {
          emotion = data.emotion
          params.callbacks.onEmotion?.(data.emotion)
        }
        params.callbacks.onDelta?.(reply, reply)
        params.callbacks.onDone?.(reply, emotion)
        return
      }
      throw new Error("invalid_reply")
    } catch (err) {
      if (controller.signal.aborted) params.callbacks.onError?.("aborted", reply)
      else params.callbacks.onError?.(err instanceof Error ? err.message : "network_error", reply)
    }
  })()

  return {
    usedWorker: false,
    abort: () => controller.abort("user_stopped"),
  }
}
