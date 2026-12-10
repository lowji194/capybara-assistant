import {
  CloseOutlined,
  CopyOutlined,
  CheckOutlined,
  DislikeOutlined,
  ExpandAltOutlined,
  EyeInvisibleOutlined,
  LikeOutlined,
  ReloadOutlined,
  RedoOutlined,
  SendOutlined,
  SettingOutlined,
  ShrinkOutlined,
  StopOutlined,
} from "@ant-design/icons"
import { type FormEvent, type CSSProperties, useEffect, useMemo, useRef, useState } from "react"
import agent, { config, pollChatJob, stopServerChatJob, useAppSettings, useLocation } from "./adapter"
import { type ActiveJobSnapshot, type StreamPhase } from "./chatWorker"
import {
  directionFor,
  EMOTIONS,
  isEmotion,
  isPetAction,
  PET_ANIMATIONS,
  resolveAction,
  resolveSpriteRenderState,
  type Emotion,
  type PetAction,
} from "./petEngine"
import { getPresetSupportAnswer, getSupportGuide } from "./supportGuides"

import SupportMarkdown from "./SupportMarkdown"

type SupportBubblesProps = {
  className?: string
}

type AssistantMessage = {
  role: "user" | "assistant"
  content: string
}

type AssistantPersonalization = {
  profile: "friendly" | "beginner" | "configuration" | "advisory"
  address: "minh-ban" | "em-anh-chi" | "toi-ban"
  responseLength: "short" | "balanced" | "detailed"
  proactive: boolean
  language: "vi" | "en"
  themeMode: "auto" | "dark" | "original"
  petScale: number
  position: "bottom-right" | "bottom-left"
  animSpeed: number
  hidden: boolean
}

const PERSONALIZATION_KEY = "theloi:capybara-personalization:v2"
const MESSAGE_STORAGE_KEY = "theloi:assistant:messages:v1"
const ACTIVE_JOB_KEY = "theloi:assistant:active-job:v1"
const SESSION_ID_KEY = "theloi:assistant:session-id:v1"
const SYNC_CHANNEL = "theloi:assistant-sync"

function detectSiteLanguage(): "vi" | "en" {
  const c = config().language
  if (c === "en" || c === "vi") return c
  try {
    const s = window.localStorage.getItem("theloi-studio-lang")
    if (s === "en" || s === "vi") return s
  } catch {}
  return document.documentElement.lang === "en" ? "en" : "vi"
}

function getDefaultPersonalization(): AssistantPersonalization {
  const c = config()
  return {
    profile: "friendly",
    address: "minh-ban",
    responseLength: "balanced",
    proactive: true,
    language: detectSiteLanguage(),
    themeMode: c.theme === "dark" || c.theme === "original" || c.theme === "auto" ? c.theme : "auto",
    petScale: typeof c.petSize === "number" && Number.isFinite(c.petSize) ? Math.max(0.7, Math.min(1.4, c.petSize / 72)) : 1,
    position: c.position === "bottom-left" ? "bottom-left" : "bottom-right",
    animSpeed: typeof c.animSpeed === "number" && Number.isFinite(c.animSpeed) ? Math.max(0.6, Math.min(1.6, c.animSpeed)) : 1,
    hidden: false,
  }
}

function loadPersonalization(): AssistantPersonalization {
  const base = getDefaultPersonalization()
  try {
    const saved = window.localStorage.getItem(PERSONALIZATION_KEY)
    if (!saved) return base
    const parsed = JSON.parse(saved)
    const merged = { ...base, ...parsed }
    if (!["friendly", "beginner", "configuration", "advisory"].includes(merged.profile)) merged.profile = "friendly"
    return merged
  } catch {
    return base
  }
}

function resolveStorageArea(): Storage | null {
  const mode = config().storage
  if (mode === "none") return null
  if (mode === "session") return typeof window.sessionStorage !== "undefined" ? window.sessionStorage : null
  return typeof window.localStorage !== "undefined" ? window.localStorage : null
}

function getOrCreateSessionId(): string {
  try {
    const existing = window.localStorage.getItem(SESSION_ID_KEY)
    if (existing && existing.length >= 8) return existing
    const created = `capy_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`
    window.localStorage.setItem(SESSION_ID_KEY, created)
    return created
  } catch {
    return `capy_${Date.now().toString(36)}`
  }
}

const PROFILES_VI = [
  { value: "friendly", title: "Đồng hành thân thiện", description: "Gần gũi, dễ hiểu và hỗ trợ chung." },
  { value: "beginner", title: "Hướng dẫn người mới", description: "Giải thích chậm, từng bước, ít thuật ngữ." },
  { value: "configuration", title: "Tập trung kỹ thuật", description: "Đi sâu vào kiến trúc, sản phẩm & triển khai." },
  { value: "advisory", title: "Định hướng giải pháp", description: "Phân tích nhu cầu tổng quan và gợi ý liên hệ." },
] as const

const PROFILES_EN = [
  { value: "friendly", title: "Friendly Guide", description: "Clear, approachable, general help." },
  { value: "beginner", title: "Beginner Friendly", description: "Step-by-step explanations without jargon." },
  { value: "configuration", title: "Technical Focus", description: "Architecture, products and setup details." },
  { value: "advisory", title: "Solution Overview", description: "Outline high-level requirements and contact paths." },
] as const

function formatAssistantMarkdown(content: string): string {
  const value = content.trim()
  if (!value) return "### 💡 Phản hồi\n\nChưa có nội dung trả lời."
  return value
}

function AnimatedDots() {
  return (
    <span className="capy-dots" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  )
}

function CapySprite({
  action,
  atlas,
  row,
  col,
  tiltDeg,
}: {
  action: PetAction
  atlas: "original" | "extension"
  row: number
  col: number
  tiltDeg?: string
}) {
  return (
    <span
      className="support-pet__sprite"
      style={
        {
          ...(tiltDeg ? { "--capy-tilt": tiltDeg } : {}),
          backgroundPosition: `${-col * 72}px ${-row * 78}px`,
        } as CSSProperties
      }
      data-sprite-action={action}
      data-sprite-atlas={atlas}
      data-sprite-row={row}
      data-sprite-col={col}
      aria-hidden="true"
    />
  )
}

export default function SupportBubbles({ className = "" }: SupportBubblesProps) {
  const location = useLocation()
  const [personalization, setPersonalization] = useState<AssistantPersonalization>(loadPersonalization)
  const lang = personalization.language
  const en = lang === "en"
  const guide = useMemo(() => getSupportGuide(location.pathname, lang), [location.pathname, lang])
  const { contactUrl, githubUrl } = useAppSettings()
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    window.addEventListener("keydown", close)
    return () => window.removeEventListener("keydown", close)
  }, [])

  useEffect(() => {
    const showGuide = () => setOpen(true)
    window.addEventListener("theloi:open-support", showGuide)
    return () => window.removeEventListener("theloi:open-support", showGuide)
  }, [])

  // Apply host attributes (scale + theme synced with theloi.io.vn & system preference)
  useEffect(() => {
    const host = document.querySelector("theloi-pet-widget") as HTMLElement | null
    if (!host) return
    host.style.setProperty("--capy-scale", String(personalization.petScale))
    const applyTheme = () => {
      const m = personalization.themeMode
      if (m === "dark" || m === "original") {
        host.setAttribute("data-theme", m)
        return
      }
      const docTheme = document.documentElement.getAttribute("data-theme")
      if (docTheme === "dark") host.setAttribute("data-theme", "dark")
      else if (docTheme === "light") host.setAttribute("data-theme", "original")
      else host.setAttribute("data-theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "original")
    }
    applyTheme()
    const obs = new MutationObserver(applyTheme)
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] })
    const mq = matchMedia("(prefers-color-scheme: dark)")
    mq.addEventListener("change", applyTheme)
    return () => {
      obs.disconnect()
      mq.removeEventListener("change", applyTheme)
    }
  }, [personalization.petScale, personalization.themeMode])

  const [input, setInput] = useState("")
  const [partial, setPartial] = useState("")
  const [streamPhase, setStreamPhase] = useState<StreamPhase>("idle")
  const [sending, setSending] = useState(false)
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null)
  const [votedIdx, setVotedIdx] = useState<Record<number, "up" | "down">>({})
  const requestRef = useRef<AbortController | null>(null)
  const activeJobIdRef = useRef<string | null>(null)
  const sessionIdRef = useRef<string>(getOrCreateSessionId())
  const broadcastRef = useRef<BroadcastChannel | null>(null)

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [petAction, setPetAction] = useState<PetAction | null>(null)
  const [emotion, setEmotion] = useState<Emotion | null>(null)
  const emotionTimer = useRef<number | null>(null)
  const [sleeping, setSleeping] = useState(false)
  const [movement, setMovement] = useState<PetAction>("move-left")
  const [hoveringPet, setHoveringPet] = useState(false)
  const petHoverTimer = useRef<number | null>(null)
  const asleepRef = useRef(false)
  const interactionRef = useRef({ busy: false, dragging: false, returning: false, open: false, action: null as PetAction | null })
  const [lookDirection, setLookDirection] = useState<number | null>(null)
  const [petDragging, setPetDragging] = useState(false)
  const [petReturning, setPetReturning] = useState(false)
  const [petOffset, setPetOffset] = useState({ x: 0, y: 0 })
  const [speechText, setSpeechText] = useState(config().title || "Capybara Assistant")
  const welcome: AssistantMessage = { role: "assistant", content: guide.content }

  const [messages, setMessages] = useState<AssistantMessage[]>(() => {
    const store = resolveStorageArea()
    if (!store) return [welcome]
    try {
      const saved = store.getItem(MESSAGE_STORAGE_KEY) || window.sessionStorage.getItem("capybara:messages:v1")
      if (!saved) return [welcome]
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed) && parsed.length) return parsed
    } catch {}
    return [welcome]
  })

  const saveActiveJob = (snap: ActiveJobSnapshot | null) => {
    const store = resolveStorageArea()
    if (!store) return
    try {
      if (!snap) store.removeItem(ACTIVE_JOB_KEY)
      else store.setItem(ACTIVE_JOB_KEY, JSON.stringify(snap))
    } catch {}
  }

  useEffect(() => {
    const store = resolveStorageArea()
    if (!store) return
    try {
      const slice = messages.slice(-40)
      store.setItem(MESSAGE_STORAGE_KEY, JSON.stringify(slice))
      broadcastRef.current?.postMessage({ type: "messages", messages: slice })
    } catch {}
  }, [messages])

  // BroadcastChannel + storage sync across open tabs
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return
    const ch = new BroadcastChannel(SYNC_CHANNEL)
    broadcastRef.current = ch
    ch.onmessage = ev => {
      const d = ev.data || {}
      if (d.type === "messages" && Array.isArray(d.messages) && d.messages.length) {
        setMessages(prev => (JSON.stringify(prev) === JSON.stringify(d.messages) ? prev : d.messages))
      } else if (d.type === "job" && d.snap) {
        const snap = d.snap as ActiveJobSnapshot
        if (snap.mode === "capybara") {
          setSending(snap.phase === "connecting" || snap.phase === "thinking" || snap.phase === "streaming")
          setStreamPhase(snap.phase)
          setPartial(snap.partial)
        }
      }
    }
    return () => {
      ch.close()
      broadcastRef.current = null
    }
  }, [])

  // Resume background job if user navigated/reloaded while AI was responding
  useEffect(() => {
    const store = resolveStorageArea()
    if (!store) return
    let snap: ActiveJobSnapshot | null = null
    try {
      const raw = store.getItem(ACTIVE_JOB_KEY)
      if (raw) snap = JSON.parse(raw) as ActiveJobSnapshot
    } catch {}
    if (!snap || !snap.jobId || Date.now() - snap.startedAt > 120000) {
      if (snap) saveActiveJob(null)
      return
    }
    if (snap.phase !== "connecting" && snap.phase !== "thinking" && snap.phase !== "streaming") {
      saveActiveJob(null)
      return
    }

    let cancelled = false
    activeJobIdRef.current = snap.jobId
    setSending(true)
    setStreamPhase(snap.phase)
    setPartial(snap.partial)

    const timer = window.setInterval(async () => {
      if (cancelled || !snap) return
      const remote = await pollChatJob(snap.jobId)
      if (!remote || cancelled) return
      setStreamPhase(remote.status)
      if (remote.text) setPartial(remote.text)
      if (remote.status === "done" || remote.status === "stopped") {
        window.clearInterval(timer)
        saveActiveJob(null)
        activeJobIdRef.current = null
        setSending(false)
        setPartial("")
        setStreamPhase("idle")
        if (remote.text.trim()) {
          const finalTxt =
            remote.status === "stopped"
              ? `${remote.text.trim()}\n\n${en ? "(Stopped)" : "(Đã dừng)"}`
              : formatAssistantMarkdown(remote.text)
          setMessages(prev => {
            const last = prev[prev.length - 1]
            if (last?.role === "assistant" && last.content === finalTxt) return prev
            return [...prev, { role: "assistant", content: finalTxt }]
          })
          express(remote.emotion || "happy")
        }
      } else if (remote.status === "error") {
        window.clearInterval(timer)
        saveActiveJob(null)
        activeJobIdRef.current = null
        setSending(false)
        setPartial("")
        setStreamPhase("idle")
        setMessages(prev => [
          ...prev,
          {
            role: "assistant",
            content: en
              ? "### ⚠️ Response interrupted\n\nPlease retry or reach out via the contact page."
              : "### ⚠️ Phản hồi bị gián đoạn\n\nBạn có thể thử lại hoặc nhắn qua trang liên hệ bên dưới.",
          },
        ])
        express("offline")
      }
    }, 240)

    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [])

  useEffect(
    () => () => {
      // Do NOT abort server job on unmount so navigation keeps background answer alive; only abort active worker transport
      requestRef.current?.abort()
      if (emotionTimer.current !== null) clearTimeout(emotionTimer.current)
    },
    [],
  )

  useEffect(() => {
    let timer: number
    const reset = () => {
      if (asleepRef.current) {
        asleepRef.current = false
        const state = interactionRef.current
        if (!state.busy && !state.dragging && !state.returning && !state.open) express("waking")
      }
      setSleeping(false)
      clearTimeout(timer)
      timer = window.setTimeout(() => setSleeping(true), Math.max(10000, config().idleSleepMs || 60000))
    }
    let last = 0
    const motion = () => {
      if (Date.now() - last > 1000) {
        last = Date.now()
        reset()
      }
    }
    reset()
    window.addEventListener("pointerdown", reset)
    window.addEventListener("keydown", reset)
    window.addEventListener("pointermove", motion, { passive: true })
    return () => {
      clearTimeout(timer)
      window.removeEventListener("pointerdown", reset)
      window.removeEventListener("keydown", reset)
      window.removeEventListener("pointermove", motion)
    }
  }, [])

  const express = (e: Emotion) => {
    if (emotionTimer.current !== null) clearTimeout(emotionTimer.current)
    setEmotion(e)
    const a = EMOTIONS[e].action
    const duration = Math.max(1800, PET_ANIMATIONS[a].frames * PET_ANIMATIONS[a].interval)
    playPetAction(a, duration)
    emotionTimer.current = window.setTimeout(() => setEmotion(null), duration)
  }

  useEffect(() => {
    const fn = (event: Event) => {
      const e = (event as CustomEvent).detail
      if (isEmotion(e)) express(e)
    }
    const action = (event: Event) => {
      const a = (event as CustomEvent).detail
      if (isPetAction(a)) {
        setEmotion(null)
        playPetAction(a, Math.max(1800, PET_ANIMATIONS[a].frames * PET_ANIMATIONS[a].interval))
      }
    }
    window.addEventListener("capybara:emotion", fn)
    window.addEventListener("capybara:action", action)
    return () => {
      window.removeEventListener("capybara:emotion", fn)
      window.removeEventListener("capybara:action", action)
    }
  }, [])

  const messagesBoxRef = useRef<HTMLDivElement>(null)
  const messageEndRef = useRef<HTMLDivElement>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const petActionTimerRef = useRef<number | null>(null)
  const lookTimerRef = useRef<number | null>(null)
  const speechTimerRef = useRef<number | null>(null)
  const petReturnFrameRef = useRef<number | null>(null)
  const petOffsetRef = useRef({ x: 0, y: 0 })
  const dragRef = useRef({ pointerId: -1, startX: 0, startY: 0, originX: 0, originY: 0, moved: false })
  const suppressClickRef = useRef(false)
  const pointerWiggleRef = useRef({ count: 0, startedAt: 0, cooldownUntil: 0, lastX: 0, lastDir: 0, seen: false })
  const stickyBottomRef = useRef(true)

  useEffect(() => {
    try {
      window.localStorage.setItem(PERSONALIZATION_KEY, JSON.stringify(personalization))
    } catch {}
  }, [personalization])

  const updatePetOffset = (next: { x: number; y: number }) => {
    petOffsetRef.current = next
    setPetOffset(next)
  }

  const runPetHome = () => {
    if (petReturnFrameRef.current !== null) window.cancelAnimationFrame(petReturnFrameRef.current)
    const startOffset = petOffsetRef.current
    const distance = Math.hypot(startOffset.x, startOffset.y)
    if (distance < 1) {
      updatePetOffset({ x: 0, y: 0 })
      setPetReturning(false)
      return
    }
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 1
      : Math.min(9600, Math.max(3200, distance * 22))
    const startedAt = performance.now()
    setPetReturning(true)
    setMovement(startOffset.x >= 0 ? "move-left" : "move-right")
    const step = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration)
      const eased = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2
      updatePetOffset({ x: startOffset.x * (1 - eased), y: startOffset.y * (1 - eased) })
      if (progress < 1) petReturnFrameRef.current = window.requestAnimationFrame(step)
      else {
        petReturnFrameRef.current = null
        updatePetOffset({ x: 0, y: 0 })
        setPetReturning(false)
      }
    }
    petReturnFrameRef.current = window.requestAnimationFrame(step)
  }

  const playPetAction = (action: PetAction, duration = 900) => {
    if (petActionTimerRef.current !== null) window.clearTimeout(petActionTimerRef.current)
    setPetAction(action)
    petActionTimerRef.current = window.setTimeout(() => {
      setPetAction(null)
      petActionTimerRef.current = null
    }, duration)
  }

  const say = (text: string, duration = 2300) => {
    if (speechTimerRef.current !== null) window.clearTimeout(speechTimerRef.current)
    setSpeechText(text)
    speechTimerRef.current = window.setTimeout(() => {
      setSpeechText(config().title || "Capybara Assistant")
      speechTimerRef.current = null
    }, duration)
  }

  // rAF-throttled gaze & zero-drop dizzy reversal detector
  useEffect(() => {
    let rafId = 0
    let pendingDir: number | null | undefined = undefined
    let cachedRect: DOMRect | null = null
    let rectAt = 0

    const getLauncherRect = () => {
      const now = performance.now()
      if (!cachedRect || now - rectAt > 120) {
        cachedRect = launcherRef.current?.getBoundingClientRect() || null
        rectAt = now
      }
      return cachedRect
    }

    const flushGaze = () => {
      rafId = 0
      if (pendingDir === undefined) return
      const dir = pendingDir
      pendingDir = undefined
      if (dir === null) return
      setLookDirection(dir)
      if (lookTimerRef.current !== null) window.clearTimeout(lookTimerRef.current)
      lookTimerRef.current = window.setTimeout(() => {
        setLookDirection(null)
        lookTimerRef.current = null
      }, 1100)
    }

    const onPointerMove = (event: PointerEvent) => {
      if (petDragging || petReturning) return
      const rect = getLauncherRect()
      if (!rect) return
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const dxC = event.clientX - cx
      const dyC = event.clientY - cy

      if (Math.hypot(dxC, dyC) <= 180) {
        const w = pointerWiggleRef.current
        if (!w.seen) {
          w.seen = true
          w.lastX = event.clientX
        } else {
          const dx = event.clientX - w.lastX
          if (Math.abs(dx) >= 12) {
            const dir = dx > 0 ? 1 : -1
            const now = Date.now()
            if (w.lastDir !== 0 && dir !== w.lastDir) {
              if (now - w.startedAt > 2000) {
                w.count = 0
                w.startedAt = now
              }
              w.count++
              if (w.count >= 4 && now > w.cooldownUntil) {
                w.count = 0
                w.cooldownUntil = now + 7000
                const state = interactionRef.current
                if (!state.busy && !state.dragging && !state.returning && !state.open) {
                  express("dizzy")
                  say(en ? "Whoa dizzy! 😵‍💫" : "Chóng mặt quá đi! 😵‍💫")
                }
              }
            }
            w.lastDir = dir
            w.lastX = event.clientX
          }
        }
      }

      pendingDir = directionFor(dxC, dyC)
      if (!rafId) rafId = window.requestAnimationFrame(flushGaze)
    }

    const onInvalidate = () => { cachedRect = null }
    window.addEventListener("pointermove", onPointerMove, { passive: true })
    window.addEventListener("resize", onInvalidate, { passive: true })
    window.addEventListener("scroll", onInvalidate, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("resize", onInvalidate)
      window.removeEventListener("scroll", onInvalidate)
    }
  }, [petDragging, petReturning, en])

  useEffect(() => () => {
    if (petActionTimerRef.current !== null) window.clearTimeout(petActionTimerRef.current)
    if (lookTimerRef.current !== null) window.clearTimeout(lookTimerRef.current)
    if (speechTimerRef.current !== null) window.clearTimeout(speechTimerRef.current)
    if (petReturnFrameRef.current !== null) window.cancelAnimationFrame(petReturnFrameRef.current)
    if (petHoverTimer.current !== null) window.clearTimeout(petHoverTimer.current)
  }, [])

  // Smart sticky auto-scroll
  const scrollToBottom = (smooth: boolean) => {
    const box = messagesBoxRef.current
    if (box) {
      box.scrollTo({ top: box.scrollHeight, behavior: smooth ? "smooth" : "auto" })
    } else {
      messageEndRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto" })
    }
  }

  useEffect(() => {
    if (open && stickyBottomRef.current) {
      const raf = window.requestAnimationFrame(() => scrollToBottom(!partial))
      return () => window.cancelAnimationFrame(raf)
    }
  }, [messages, partial, streamPhase, open])

  useEffect(() => {
    if (open) {
      stickyBottomRef.current = true
      const raf = window.requestAnimationFrame(() => scrollToBottom(false))
      return () => window.cancelAnimationFrame(raf)
    }
  }, [open])

  const historyForRequest = useMemo(() => messages.slice(-8), [messages])
  const inFlightRef = useRef(false)

  const sendMessage = async (text: string, baseMessages?: AssistantMessage[]) => {
    const clean = text.trim()
    if (!clean || sending || inFlightRef.current || requestRef.current) return

    inFlightRef.current = true
    stickyBottomRef.current = true
    const historySource = baseMessages ?? messages
    const nextUserMessage: AssistantMessage = { role: "user", content: clean }
    setMessages([...historySource, nextUserMessage])
    setInput("")

    const presetAnswer = getPresetSupportAnswer(clean, guide, lang)
    if (presetAnswer) {
      inFlightRef.current = false
      setMessages(current => [...current, { role: "assistant", content: formatAssistantMarkdown(presetAnswer) }])
      express("happy")
      say(en ? "Instant answer ✨" : "Có sẵn đáp án luôn nè ✨")
      return
    }

    const controller = new AbortController()
    const jobId = `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
    requestRef.current = controller
    activeJobIdRef.current = jobId
    setPartial("")
    setStreamPhase("connecting")
    setSending(true)

    const snapshot: ActiveJobSnapshot = {
      jobId,
      prompt: clean,
      partial: "",
      emotion: null,
      phase: "connecting",
      startedAt: Date.now(),
      updatedAt: Date.now(),
      pagePath: location.pathname,
      mode: "capybara",
    }
    saveActiveJob(snapshot)

    let collected = ""
    let replyEmotion: Emotion | null = null
    try {
      const response = await agent.post<{ reply: string }>(
        "/support-assistant/chat",
        {
          jobId,
          sessionId: sessionIdRef.current,
          lang,
          message: clean,
          history: historySource.slice(-8),
          pagePath: location.pathname,
          pageTitle: guide.title,
          personalization: {
            profile: personalization.profile,
            address: personalization.address,
            responseLength: personalization.responseLength,
            proactive: personalization.proactive,
          },
        },
        {
          signal: controller.signal,
          onPhase: phase => {
            setStreamPhase(phase)
            snapshot.phase = phase
            snapshot.updatedAt = Date.now()
            saveActiveJob(snapshot)
            broadcastRef.current?.postMessage({ type: "job", snap: snapshot })
          },
          onDelta: delta => {
            collected += delta
            setStreamPhase("streaming")
            setPartial(collected)
            snapshot.phase = "streaming"
            snapshot.partial = collected
            snapshot.updatedAt = Date.now()
            saveActiveJob(snapshot)
            broadcastRef.current?.postMessage({ type: "job", snap: snapshot })
          },
          onEmotion: e => {
            replyEmotion = e
            snapshot.emotion = e
          },
        },
      )
      saveActiveJob(null)
      setMessages(current => [...current, { role: "assistant", content: formatAssistantMarkdown(response.data.reply) }])
      express(replyEmotion || "happy")
    } catch (err) {
      saveActiveJob(null)
      if (controller.signal.aborted) {
        if (collected.trim()) {
          setMessages(current => [...current, { role: "assistant", content: `${collected}\n\n${en ? "(Stopped)" : "(Đã dừng)"}` }])
        }
        return
      }
      const rawErr = err instanceof Error ? err.message : ""
      const friendlyErr =
        rawErr && !/^(http_\d+|rate_limit|incomplete_stream|network_error|stream_error|Failed to fetch)$/i.test(rawErr)
          ? rawErr
          : rawErr === "rate_limit"
            ? en
              ? "You're sending requests too quickly. Please wait a moment and try again."
              : "Bạn đang thao tác hơi nhanh hoặc đã chạm giới hạn lượt hỏi tạm thời. Vui lòng thử lại sau ít phút."
            : en
              ? "### ⚠️ Response interrupted\n\nPlease try again or contact directly via the **contact page**."
              : "### ⚠️ Phản hồi bị gián đoạn\n\nBạn có thể thử lại hoặc liên hệ trực tiếp qua **trang liên hệ** bên dưới."
      setMessages(current => [
        ...current,
        {
          role: "assistant",
          content: formatAssistantMarkdown((collected.trim() ? `${collected}\n\n` : "") + friendlyErr),
        },
      ])
      express("offline")
    } finally {
      inFlightRef.current = false
      requestRef.current = null
      activeJobIdRef.current = null
      setPartial("")
      setStreamPhase("idle")
      setSending(false)
    }
  }

  const regenerateLast = () => {
    if (sending) return
    const lastUserIdx = [...messages].reverse().findIndex(m => m.role === "user")
    if (lastUserIdx < 0) return
    const idx = messages.length - 1 - lastUserIdx
    const prompt = messages[idx].content
    const base = messages.slice(0, idx)
    void sendMessage(prompt, base)
  }

  const isResting =
    (sleeping && !open && !sending && !petDragging && !petReturning && !petAction && !hoveringPet) ||
    (emotion === "sleeping" && petAction === "sleeping" && !sending && !petDragging && !petReturning)
  useEffect(() => {
    asleepRef.current = isResting && sleeping && petAction === null
    interactionRef.current = { busy: sending, dragging: petDragging, returning: petReturning, open, action: petAction }
  }, [isResting, sleeping, petAction, sending, petDragging, petReturning, open])

  const activeAction = resolveAction({
    dragging: petDragging,
    returning: petReturning,
    movement,
    busy: sending,
    streaming: !!partial,
    action: petAction,
    hover: hoveringPet,
    open,
    sleep: isResting,
    typing: !!input.trim(),
  })

  // Shared Pet Engine Clock: single timeline driving both Main Pet Renderer & Header Avatar Renderer
  const effectiveLookDirection =
    activeAction !== "idle" || sending || petAction || hoveringPet || petDragging || petReturning || isResting
      ? null
      : lookDirection
  const [sharedFrame, setSharedFrame] = useState(0)
  const activeAnimSpec = PET_ANIMATIONS[activeAction]
  const activeFrameCount = effectiveLookDirection === null ? activeAnimSpec.frames : 1

  useEffect(() => {
    setSharedFrame(0)
    if (activeFrameCount <= 1 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const ms = Math.max(45, Math.round(activeAnimSpec.interval / Math.max(0.5, personalization.animSpeed)))
    const timer = window.setInterval(() => {
      if (!document.hidden) setSharedFrame(c => (c + 1) % activeFrameCount)
    }, ms)
    return () => window.clearInterval(timer)
  }, [activeAction, activeAnimSpec.interval, activeFrameCount, personalization.animSpeed])

  const spriteState = resolveSpriteRenderState(activeAction, sharedFrame, effectiveLookDirection, false)

  const submitFeedback = (idx: number, rating: "up" | "down") => {
    if (votedIdx[idx]) return
    setVotedIdx(prev => ({ ...prev, [idx]: rating }))
    if (config().demo === true) return
    void fetch("/api/assistant/feedback", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assistant: "capybara", rating }),
    }).catch(() => {})
  }

  const handleStop = () => {
    if (!sending) return
    if (activeJobIdRef.current) stopServerChatJob(activeJobIdRef.current)
    requestRef.current?.abort()
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (sending || inFlightRef.current) return
    void sendMessage(input)
  }

  if (personalization.hidden) {
    return (
      <button
        type="button"
        className={`support-pet__restore ${personalization.position === "bottom-left" ? "support-pet--left" : ""}`}
        onClick={() => setPersonalization(c => ({ ...c, hidden: false }))}
        title={en ? "Show Capybara Assistant" : "Hiện Capybara Assistant"}
      >
        🦫 {en ? "Assistant" : "Trợ lý"}
      </button>
    )
  }

  const statusText = sending
    ? partial || streamPhase === "streaming"
      ? en
        ? "Replying..."
        : "Đang trả lời..."
      : streamPhase === "connecting"
        ? en
          ? "Connecting..."
          : "Đang kết nối..."
        : en
          ? "Thinking..."
          : "Đang suy nghĩ..."
    : guide.title

  const profiles = en ? PROFILES_EN : PROFILES_VI

  return (
    <aside
      className={`support-pet ${personalization.position === "bottom-left" ? "support-pet--left" : ""} ${open ? "is-open" : ""} ${expanded ? "is-expanded" : ""} ${className}`.trim()}
      aria-label="Capybara Assistant"
    >
      {open ? (
        <section className="support-pet__panel" role="dialog" aria-label="Capybara Assistant">
          <header className="support-pet__header">
            <span className="support-pet__avatar">
              <CapySprite
                action={spriteState.action}
                atlas={spriteState.atlas}
                row={spriteState.row}
                col={spriteState.col}
                tiltDeg={spriteState.tiltDeg}
              />
            </span>
            <span>
              <strong>{config().title || "Capybara Assistant"}</strong>
              <small>
                {statusText}
                {sending ? <AnimatedDots /> : null}
              </small>
            </span>
            <span className="support-pet__header-actions">
              <button
                type="button"
                className={settingsOpen ? "is-active" : ""}
                onClick={() => setSettingsOpen(current => !current)}
                aria-label={en ? "Personalization settings" : "Cài đặt cá nhân hóa"}
                title={en ? "Settings & Appearance" : "Cá nhân hóa & Giao diện"}
              >
                <SettingOutlined />
              </button>
              <button
                type="button"
                onClick={() => setExpanded(e => !e)}
                aria-label={expanded ? (en ? "Collapse" : "Thu nhỏ") : en ? "Expand" : "Mở rộng"}
                title={expanded ? (en ? "Collapse window" : "Thu nhỏ khung chat") : en ? "Expand window" : "Mở rộng khung chat"}
              >
                {expanded ? <ShrinkOutlined /> : <ExpandAltOutlined />}
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => {
                  saveActiveJob(null)
                  setMessages([welcome])
                  setInput("")
                  setSettingsOpen(false)
                }}
                aria-label="Hội thoại mới"
                title={en ? "New conversation" : "Hội thoại mới"}
              >
                <ReloadOutlined />
              </button>
              <button
                type="button"
                onClick={() => setPersonalization(c => ({ ...c, hidden: true }))}
                aria-label={en ? "Hide assistant" : "Ẩn trợ lý"}
                title={en ? "Hide assistant" : "Ẩn trợ lý"}
              >
                <EyeInvisibleOutlined />
              </button>
              <button type="button" onClick={() => setOpen(false)} aria-label="Đóng hỗ trợ" title={en ? "Minimize" : "Thu gọn"}>
                <CloseOutlined />
              </button>
            </span>
          </header>

          {settingsOpen ? (
              <div className="support-pet__settings">
                <div className="support-pet__settings-heading">
                  <strong>{en ? "Assistant Settings" : "Cá nhân hóa trợ lý"}</strong>
                  <small>{en ? "Customize tone, appearance and pet behavior." : "Chọn phong cách phản hồi, giao diện và thú cưng."}</small>
                </div>
                <div className="support-pet__profile-list">
                  {profiles.map(profile => (
                    <button
                      type="button"
                      key={profile.value}
                      className={personalization.profile === profile.value ? "is-selected" : ""}
                      onClick={() => setPersonalization(current => ({ ...current, profile: profile.value }))}
                    >
                      <strong>{profile.title}</strong>
                      <small>{profile.description}</small>
                    </button>
                  ))}
                </div>
                <label className="support-pet__setting-field">
                  <span>{en ? "Language" : "Ngôn ngữ"}</span>
                  <select
                    value={personalization.language}
                    onChange={e => setPersonalization(c => ({ ...c, language: e.target.value as "vi" | "en" }))}
                  >
                    <option value="vi">Tiếng Việt</option>
                    <option value="en">English</option>
                  </select>
                </label>
                <label className="support-pet__setting-field">
                  <span>{en ? "Theme" : "Giao diện"}</span>
                  <select
                    value={personalization.themeMode}
                    onChange={e => setPersonalization(c => ({ ...c, themeMode: e.target.value as "auto" | "dark" | "original" }))}
                  >
                    <option value="auto">{en ? "Auto (Follow site)" : "Tự động theo website"}</option>
                    <option value="dark">{en ? "Dark Mode" : "Chế độ tối"}</option>
                    <option value="original">{en ? "Light Mode" : "Chế độ sáng"}</option>
                  </select>
                </label>
                <label className="support-pet__setting-field">
                  <span>{en ? "Pet Size" : "Kích thước Pet"}</span>
                  <select
                    value={String(personalization.petScale)}
                    onChange={e => setPersonalization(c => ({ ...c, petScale: Number(e.target.value) || 1 }))}
                  >
                    <option value="0.8">{en ? "Compact" : "Nhỏ gọn"}</option>
                    <option value="1">{en ? "Standard" : "Tiêu chuẩn"}</option>
                    <option value="1.25">{en ? "Large" : "Lớn"}</option>
                  </select>
                </label>
                <label className="support-pet__setting-field">
                  <span>{en ? "Position" : "Vị trí"}</span>
                  <select
                    value={personalization.position}
                    onChange={e => setPersonalization(c => ({ ...c, position: e.target.value as "bottom-right" | "bottom-left" }))}
                  >
                    <option value="bottom-right">{en ? "Bottom Right" : "Góc phải"}</option>
                    <option value="bottom-left">{en ? "Bottom Left" : "Góc trái"}</option>
                  </select>
                </label>
                <label className="support-pet__setting-field">
                  <span>{en ? "Animation Speed" : "Tốc độ hoạt ảnh"}</span>
                  <select
                    value={String(personalization.animSpeed)}
                    onChange={e => setPersonalization(c => ({ ...c, animSpeed: Number(e.target.value) || 1 }))}
                  >
                    <option value="0.75">{en ? "Gentle" : "Nhẹ nhàng"}</option>
                    <option value="1">{en ? "Normal" : "Cân bằng"}</option>
                    <option value="1.35">{en ? "Lively" : "Nhanh nhẹn"}</option>
                  </select>
                </label>
                <label className="support-pet__setting-field">
                  <span>{en ? "Tone" : "Cách xưng hô"}</span>
                  <select
                    value={personalization.address}
                    onChange={event =>
                      setPersonalization(current => ({
                        ...current,
                        address: event.target.value as AssistantPersonalization["address"],
                      }))
                    }
                  >
                    <option value="minh-ban">Mình – bạn</option>
                    <option value="em-anh-chi">Em – anh/chị</option>
                    <option value="toi-ban">Tôi – bạn</option>
                  </select>
                </label>
                <label className="support-pet__setting-field">
                  <span>{en ? "Reply Length" : "Độ dài trả lời"}</span>
                  <select
                    value={personalization.responseLength}
                    onChange={event =>
                      setPersonalization(current => ({
                        ...current,
                        responseLength: event.target.value as AssistantPersonalization["responseLength"],
                      }))
                    }
                  >
                    <option value="short">{en ? "Concise" : "Ngắn gọn"}</option>
                    <option value="balanced">{en ? "Balanced" : "Cân bằng"}</option>
                    <option value="detailed">{en ? "Detailed" : "Chi tiết"}</option>
                  </select>
                </label>
                <label className="support-pet__setting-toggle">
                  <input
                    type="checkbox"
                    checked={personalization.proactive}
                    onChange={event =>
                      setPersonalization(current => ({
                        ...current,
                        proactive: event.target.checked,
                      }))
                    }
                  />
                  <span>
                    <strong>{en ? "Proactive suggestions" : "Chủ động gợi ý"}</strong>
                    <small>{en ? "Suggest helpful next pages when relevant." : "Đề xuất liên kết hữu ích khi phù hợp."}</small>
                  </span>
                </label>
                <button type="button" className="support-pet__settings-done" onClick={() => setSettingsOpen(false)}>
                  {en ? "Done" : "Hoàn tất"}
                </button>
              </div>
            ) : (
              <>
                <div
                  ref={messagesBoxRef}
                  className="support-pet__messages"
                  aria-live="polite"
                  onScroll={e => {
                    const el = e.currentTarget
                    stickyBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120
                  }}
                >
                  {messages.map((message, index) => (
                    <div
                      className={`support-pet__message support-pet__message--${message.role}`}
                      key={`${message.role}-${index}`}
                    >
                      {message.role === "assistant" ? (
                        <>
                          <SupportMarkdown content={message.content} />
                          <div className="capy-msg-actions">
                            {index > 0 && !sending ? (
                              <>
                                <button
                                  className={`capy-copy${votedIdx[index] === "up" ? " is-voted" : ""}`}
                                  type="button"
                                  title={en ? "Helpful" : "Hữu ích"}
                                  aria-label={en ? "Helpful" : "Hữu ích"}
                                  onClick={() => submitFeedback(index, "up")}
                                >
                                  <LikeOutlined />
                                </button>
                                <button
                                  className={`capy-copy${votedIdx[index] === "down" ? " is-voted" : ""}`}
                                  type="button"
                                  title={en ? "Needs improvement" : "Chưa hữu ích"}
                                  aria-label={en ? "Needs improvement" : "Chưa hữu ích"}
                                  onClick={() => submitFeedback(index, "down")}
                                >
                                  <DislikeOutlined />
                                </button>
                              </>
                            ) : null}
                            {index === messages.length - 1 && index > 0 && !sending ? (
                              <button
                                className="capy-copy"
                                type="button"
                                title={en ? "Regenerate reply" : "Tạo lại câu trả lời"}
                                aria-label={en ? "Regenerate reply" : "Tạo lại câu trả lời"}
                                onClick={regenerateLast}
                              >
                                <RedoOutlined />
                              </button>
                            ) : null}
                            <button
                              className="capy-copy"
                              type="button"
                              title={en ? "Copy" : "Sao chép"}
                              aria-label={en ? "Copy" : "Sao chép"}
                              onClick={() => {
                                void navigator.clipboard?.writeText(message.content).catch(() => {})
                                setCopiedIdx(index)
                                window.setTimeout(() => setCopiedIdx(null), 1400)
                              }}
                            >
                              {copiedIdx === index ? <CheckOutlined /> : <CopyOutlined />}
                            </button>
                          </div>
                        </>
                      ) : (
                        message.content
                      )}
                    </div>
                  ))}
                  {sending ? (
                    <div className="support-pet__message support-pet__message--assistant support-pet__message--typing">
                      {partial ? (
                        <>
                          <SupportMarkdown content={partial} />
                          <span className="capy-stream-tail">
                            <span className="capy-caret" aria-hidden="true" />
                            <span>{en ? "Replying" : "Đang trả lời"}</span>
                            <AnimatedDots />
                          </span>
                        </>
                      ) : (
                        <span className="capy-thinking-pill">
                          <span className="capy-pulse-dot" aria-hidden="true" />
                          <span>
                            {streamPhase === "connecting"
                              ? en
                                ? "Connecting"
                                : "Đang kết nối"
                              : en
                                ? "Thinking"
                                : "Đang suy nghĩ"}
                          </span>
                          <AnimatedDots />
                        </span>
                      )}
                    </div>
                  ) : null}
                  <div ref={messageEndRef} />
                </div>
                {messages.length === 1 ? (
                  <div className="support-pet__quick-list">
                    {guide.questions.map(question => (
                      <button type="button" key={question} disabled={sending} onClick={() => void sendMessage(question)}>
                        {question}
                      </button>
                    ))}
                  </div>
                ) : null}
                <form className="support-pet__composer" onSubmit={handleSubmit}>
                  <input
                    value={input}
                    maxLength={1500}
                    disabled={sending}
                    onKeyDown={event => {
                      if (event.key === "Enter" && sending) event.preventDefault()
                    }}
                    onChange={event => setInput(event.target.value)}
                    placeholder={
                      sending
                        ? en
                          ? "Waiting for Capybara reply..."
                          : "Đang đợi Capybara trả lời..."
                        : en
                          ? "Ask Capybara..."
                          : "Nhập câu hỏi cho Capybara..."
                    }
                  />
                  {sending ? (
                    <button
                      type="button"
                      className="support-pet__stop"
                      onClick={handleStop}
                      aria-label={en ? "Stop reply" : "Dừng trả lời"}
                      title={en ? "Stop reply" : "Dừng trả lời"}
                    >
                      <StopOutlined />
                    </button>
                  ) : null}
                  <button
                    type="submit"
                    className="support-pet__send"
                    disabled={sending || !input.trim()}
                    aria-label={en ? "Send" : "Gửi"}
                    title={sending ? (en ? "Please wait until reply finishes" : "Vui lòng đợi trả lời xong") : en ? "Send" : "Gửi"}
                  >
                    <SendOutlined />
                  </button>
                </form>
                <div className="support-pet__handoff">
                  <a href={contactUrl}>
                    {en ? "Contact Nguyễn Thế Lợi" : "Liên hệ trực tiếp"}
                  </a>
                  <a href={githubUrl} target="_blank" rel="noreferrer noopener">
                    GitHub @lowji194
                  </a>
                </div>
              </>
            )}
        </section>
      ) : null}

      <button
        ref={launcherRef}
        className={`support-pet__launcher${petDragging ? " is-dragging" : ""}${petReturning ? " is-returning" : ""}`}
        style={{ transform: `translate3d(${petOffset.x}px, ${petOffset.y}px, 0)` }}
        type="button"
        onClick={() => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false
            return
          }
          const nextOpen = !open
          setOpen(nextOpen)
          playPetAction(nextOpen ? "wave" : "idle", nextOpen ? 900 : 700)
          say(
            nextOpen
              ? en
                ? "Ask me anything! 😎"
                : "Hỏi đi, mình biết khá nhiều đó 😎"
              : en
                ? "Here whenever you need!"
                : "Gọi là có mặt nha!",
          )
        }}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return
          if (petHoverTimer.current !== null) {
            clearTimeout(petHoverTimer.current)
            petHoverTimer.current = null
          }
          if (petReturnFrameRef.current !== null) {
            window.cancelAnimationFrame(petReturnFrameRef.current)
            petReturnFrameRef.current = null
          }
          setPetReturning(false)
          dragRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            originX: petOffsetRef.current.x,
            originY: petOffsetRef.current.y,
            moved: false,
          }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={event => {
          if (dragRef.current.pointerId !== event.pointerId) return
          const x = event.clientX - dragRef.current.startX
          const y = event.clientY - dragRef.current.startY
          if (!dragRef.current.moved && Math.hypot(x, y) < 7) return
          dragRef.current.moved = true
          setPetDragging(true)
          setMovement(x < 0 ? "move-left" : "move-right")
          const rect = launcherRef.current?.getBoundingClientRect()
          if (rect) {
            const left = rect.left - petOffsetRef.current.x
            const top = rect.top - petOffsetRef.current.y
            updatePetOffset({
              x: Math.max(-left, Math.min(window.innerWidth - left - rect.width, dragRef.current.originX + x)),
              y: Math.max(-top, Math.min(window.innerHeight - top - rect.height, dragRef.current.originY + y)),
            })
          }
          if (Math.hypot(x, y) > 70) say(en ? "Easy there! 😅" : "Ê ê, nhẹ tay thôi! 😅", 900)
        }}
        onPointerUp={event => {
          if (dragRef.current.pointerId !== event.pointerId) return
          if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
          if (dragRef.current.moved) {
            suppressClickRef.current = true
            window.setTimeout(() => {
              suppressClickRef.current = false
            }, 0)
            setPetDragging(false)
            runPetHome()
            say(
              en
                ? "Running back home! 🏃"
                : ["Chạy về chỗ cũ đây! 🏃", "Thả ra là tôi tự chạy về nha 😄", "Bốn chân hoạt động hết công suất! ✨"][
                    Math.floor(Math.random() * 3)
                  ],
            )
          }
          dragRef.current.pointerId = -1
        }}
        onPointerCancel={() => {
          dragRef.current.pointerId = -1
          setPetDragging(false)
          runPetHome()
        }}
        onPointerEnter={event => {
          setHoveringPet(true)
          if (event.pointerType !== "mouse") return
          if (petHoverTimer.current !== null) clearTimeout(petHoverTimer.current)
          petHoverTimer.current = window.setTimeout(() => {
            const state = interactionRef.current
            if (!state.busy && !state.dragging && !state.returning && !state.open) {
              express("petted")
              say(en ? "So cozy! ♥" : "Dễ chịu quá! ♥")
            }
          }, 1400)
        }}
        onPointerLeave={() => {
          setHoveringPet(false)
          if (petHoverTimer.current !== null) {
            clearTimeout(petHoverTimer.current)
            petHoverTimer.current = null
          }
        }}
        data-pet-action={activeAction}
        data-pet-emotion={emotion || undefined}
        data-pet-rest={isResting ? "true" : undefined}
        aria-expanded={open}
        aria-label="Mở trợ lý Capybara"
      >
        <span className="support-pet__speech" aria-hidden="true">
          {emotion ? EMOTIONS[emotion].symbol + " " + speechText : isResting ? "Zz…" : speechText}
        </span>
        <CapySprite
          action={spriteState.action}
          atlas={spriteState.atlas}
          row={spriteState.row}
          col={spriteState.col}
          tiltDeg={spriteState.tiltDeg}
        />
      </button>
    </aside>
  )
}
