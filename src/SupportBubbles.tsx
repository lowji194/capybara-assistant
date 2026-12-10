import {
  CloseOutlined,
  FacebookFilled,
  LoadingOutlined,
  SendOutlined,
  SettingOutlined,
} from "@ant-design/icons"
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react"
import { useLocation } from "./adapter"
import { useAppSettings } from "./adapter"
import agent from "./adapter"
import SupportMarkdown from "./SupportMarkdown"
import { getPresetSupportAnswer, getSupportGuide } from "./supportGuides"

type SupportMode = "landing" | "dashboard"

type SupportBubblesProps = {
  className?: string
  mode?: SupportMode
}

type AssistantMessage = {
  role: "user" | "assistant"
  content: string
}

type AssistantPersonalization = {
  profile: "friendly" | "beginner" | "configuration" | "sales"
  address: "minh-ban" | "em-anh-chi" | "toi-ban"
  responseLength: "short" | "balanced" | "detailed"
  proactive: boolean
}

const PERSONALIZATION_KEY = "theloi:capybara-personalization:v1"
const DEFAULT_PERSONALIZATION: AssistantPersonalization = {
  profile: "friendly",
  address: "minh-ban",
  responseLength: "balanced",
  proactive: true,
}
const ASSISTANT_PROFILES: Array<{
  value: AssistantPersonalization["profile"]
  title: string
  description: string
}> = [
  { value: "friendly", title: "Đồng hành thân thiện", description: "Gần gũi, dễ hiểu và hỗ trợ chung." },
  { value: "beginner", title: "Hướng dẫn người mới", description: "Giải thích chậm, từng bước, ít thuật ngữ." },
  { value: "configuration", title: "Hướng dẫn cấu hình", description: "Tập trung công nghệ, lập trình và triển khai." },
  { value: "sales", title: "Tư vấn dịch vụ", description: "Ưu tiên làm rõ nhu cầu và hướng dẫn liên hệ." },
]

function loadPersonalization(): AssistantPersonalization {
  try {
    const saved = window.localStorage.getItem(PERSONALIZATION_KEY)
    if (!saved) return DEFAULT_PERSONALIZATION
    return { ...DEFAULT_PERSONALIZATION, ...JSON.parse(saved) }
  } catch {
    return DEFAULT_PERSONALIZATION
  }
}

function formatAssistantMarkdown(content: string): string {
  const value = content.trim()
  if (!value) return "### 💡 Hướng dẫn\n\nChưa có nội dung trả lời."
  const heading = /^(#{1,4})\s+(.+)$/m
  if (!heading.test(value)) return `### 💡 Hướng dẫn từ Capybara\n\n${value}`
  return value.replace(heading, (_match, level: string, title: string) =>
    /\p{Extended_Pictographic}/u.test(title)
      ? `${level} ${title}`
      : `${level} 🦫 ${title}`,
  )
}

type PetAction =
  | "idle"
  | "move-right"
  | "move-left"
  | "wave"
  | "jump"
  | "failed"
  | "waiting"
  | "working"
  | "review"

const PET_ANIMATIONS: Record<PetAction, { row: number; frames: number; interval: number }> = {
  idle: { row: 0, frames: 7, interval: 520 },
  "move-right": { row: 1, frames: 8, interval: 115 },
  "move-left": { row: 2, frames: 8, interval: 115 },
  wave: { row: 3, frames: 4, interval: 190 },
  jump: { row: 4, frames: 5, interval: 135 },
  failed: { row: 5, frames: 8, interval: 180 },
  waiting: { row: 6, frames: 6, interval: 360 },
  working: { row: 7, frames: 6, interval: 155 },
  review: { row: 8, frames: 6, interval: 240 },
}

function CapySprite({
  action = "idle",
  lookDirection = null,
}: {
  action?: PetAction
  lookDirection?: number | null
}) {
  const [frame, setFrame] = useState(0)
  const lookIndex = lookDirection === null ? null : ((lookDirection % 16) + 16) % 16
  const animation = PET_ANIMATIONS[action]
  const row = lookIndex === null ? animation.row : lookIndex < 8 ? 9 : 10
  const frameCount = lookIndex === null ? animation.frames : 1
  const visibleFrame = lookIndex === null ? frame : lookIndex < 8 ? lookIndex : lookIndex - 8

  useEffect(() => {
    setFrame(0)
    if (frameCount <= 1 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = window.setInterval(
      () => { if (!document.hidden) setFrame(current => (current + 1) % frameCount) },
      animation.interval,
    )
    return () => window.clearInterval(timer)
  }, [action, animation.interval, frameCount])

  return (
    <span
      className="support-pet__sprite"
      style={{ backgroundPosition: `${-visibleFrame * 72}px ${-row * 78}px` }}
      aria-hidden="true"
    />
  )
}

export default function SupportBubbles({
  className = "",
  mode = "dashboard",
}: SupportBubblesProps) {
  const isDashboard = mode === "dashboard"
  const location = useLocation()
  const guide = useMemo(() => getSupportGuide(location.pathname), [location.pathname])
  const { supportUrl, supportPhone, guideYoutubeUrl } = useAppSettings()
  const zaloUrl = supportUrl
  const facebookUrl = guideYoutubeUrl
  const [open, setOpen] = useState(false)
  useEffect(() => { const close = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false) }; window.addEventListener("keydown", close); return () => window.removeEventListener("keydown", close) }, [])
  useEffect(() => {
    if (!isDashboard) return
    const showGuide = () => setOpen(true)
    window.addEventListener("theloi:open-support", showGuide)
    return () => window.removeEventListener("theloi:open-support", showGuide)
  }, [isDashboard])
  const [input, setInput] = useState("")
  const [sending, setSending] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [personalization, setPersonalization] = useState(loadPersonalization)
  const [hoveringPet, setHoveringPet] = useState(false)
  const [lookDirection, setLookDirection] = useState<number | null>(null)
  const [petAction, setPetAction] = useState<PetAction | null>(null)
  const [petOffset, setPetOffset] = useState({ x: 0, y: 0 })
  const [petDragging, setPetDragging] = useState(false)
  const [petReturning, setPetReturning] = useState(false)
  const [speechText, setSpeechText] = useState(isDashboard ? "TheLoi AI · Capybara" : "Hỗ trợ")
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      role: "assistant",
      content: formatAssistantMarkdown(guide.content),
    },
  ])
  const messageEndRef = useRef<HTMLDivElement>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const petActionTimerRef = useRef<number | null>(null)
  const lookTimerRef = useRef<number | null>(null)
  const speechTimerRef = useRef<number | null>(null)
  const petReturnFrameRef = useRef<number | null>(null)
  const petOffsetRef = useRef({ x: 0, y: 0 })
  const dragRef = useRef({
    pointerId: -1,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    moved: false,
  })
  const suppressClickRef = useRef(false)
  const pointerWiggleRef = useRef({ count: 0, startedAt: 0, cooldownUntil: 0 })

  useEffect(() => {
    try { window.localStorage.setItem(PERSONALIZATION_KEY, JSON.stringify(personalization)) } catch {}
  }, [personalization])

  const updatePetOffset = (next: { x: number; y: number }) => {
    petOffsetRef.current = next
    setPetOffset(next)
  }

  const runPetHome = () => {
    if (petReturnFrameRef.current !== null) {
      window.cancelAnimationFrame(petReturnFrameRef.current)
    }
    const startOffset = petOffsetRef.current
    const distance = Math.hypot(startOffset.x, startOffset.y)
    if (distance < 1) {
      updatePetOffset({ x: 0, y: 0 })
      setPetReturning(false)
      return
    }

    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : Math.min(9600, Math.max(3200, distance * 22))
    const startedAt = performance.now()
    setPetReturning(true)
    playPetAction(startOffset.x >= 0 ? "move-left" : "move-right", duration + 120)

    const step = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration)
      const eased = progress < 0.5
        ? 2 * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 2) / 2
      updatePetOffset({
        x: startOffset.x * (1 - eased),
        y: startOffset.y * (1 - eased),
      })
      if (progress < 1) {
        petReturnFrameRef.current = window.requestAnimationFrame(step)
      } else {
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
      setSpeechText(isDashboard ? "TheLoi AI · Capybara" : "Hỗ trợ")
      speechTimerRef.current = null
    }, duration)
  }

  useEffect(() => {
    if (!isDashboard) return
    setMessages([{ role: "assistant", content: formatAssistantMarkdown(guide.content) }])
    setInput("")
    playPetAction("review", 1100)
  }, [guide, isDashboard])

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      if (document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches || event.pointerType === "touch" || sending || petAction !== null || hoveringPet) return
      const wiggle = pointerWiggleRef.current
      const now = Date.now()
      if (now >= wiggle.cooldownUntil) {
        if (now - wiggle.startedAt > 1100) {
          wiggle.startedAt = now
          wiggle.count = 1
        } else {
          wiggle.count += 1
          if (wiggle.count >= 18) {
            say(["Chuột chạy marathon à? 😄", "Khoan, chóng mặt rồi nha! 🌀", "Từ từ thôi, tôi vẫn đang nhìn đây 👀"][Math.floor(Math.random() * 3)])
            wiggle.cooldownUntil = now + 7000
            wiggle.count = 0
          }
        }
      }
      const rect = launcherRef.current?.getBoundingClientRect()
      if (!rect) return
      const dx = event.clientX - (rect.left + rect.width / 2)
      const dy = event.clientY - (rect.top + rect.height * 0.72)
      if (Math.hypot(dx, dy) < 42) {
        setLookDirection(null)
        return
      }
      const degree = (Math.atan2(dx, -dy) * 180) / Math.PI
      setLookDirection(Math.round(((degree + 360) % 360) / 22.5) % 16)
      if (lookTimerRef.current !== null) window.clearTimeout(lookTimerRef.current)
      lookTimerRef.current = window.setTimeout(() => {
        setLookDirection(null)
        lookTimerRef.current = null
      }, 900)
    }

    window.addEventListener("pointermove", handlePointerMove, { passive: true })
    return () => window.removeEventListener("pointermove", handlePointerMove)
  }, [hoveringPet, petAction, sending])

  useEffect(() => () => {
    if (petActionTimerRef.current !== null) window.clearTimeout(petActionTimerRef.current)
    if (lookTimerRef.current !== null) window.clearTimeout(lookTimerRef.current)
    if (speechTimerRef.current !== null) window.clearTimeout(speechTimerRef.current)
    if (petReturnFrameRef.current !== null) window.cancelAnimationFrame(petReturnFrameRef.current)
  }, [])

  useEffect(() => {
    if (open && isDashboard) {
      messageEndRef.current?.scrollIntoView({ behavior: "smooth" })
    }
  }, [messages, open, isDashboard])

  const historyForRequest = useMemo(() => messages.slice(-8), [messages])

  const sendMessage = async (text: string) => {
    const clean = text.trim()
    if (!clean || sending) return

    const nextUserMessage: AssistantMessage = { role: "user", content: clean }
    setMessages(current => [...current, nextUserMessage])
    setInput("")
    const presetAnswer = getPresetSupportAnswer(clean, guide)
    if (presetAnswer) {
      setMessages(current => [
        ...current,
        { role: "assistant", content: formatAssistantMarkdown(presetAnswer) },
      ])
      playPetAction("jump", 850)
      say("Có sẵn đáp án luôn nè ✨")
      return
    }
    setSending(true)
    try {
      const response = await agent.post<{ reply: string }>(
        "/support-assistant/chat",
        {
          message: clean,
          history: historyForRequest,
          pagePath: location.pathname,
          pageTitle: guide.title,
          personalization,
        },
      )
      setMessages(current => [
        ...current,
        { role: "assistant", content: formatAssistantMarkdown(response.data.reply) },
      ])
      playPetAction("jump", 900)
    } catch {
      setMessages(current => [
        ...current,
        {
          role: "assistant",
          content: formatAssistantMarkdown(
            "### ⚠️ Chưa thể kết nối trợ lý AI\n\nBạn có thể liên hệ trực tiếp qua **trang liên hệ** bên dưới.",
          ),
        },
      ])
      playPetAction("failed", 1450)
    } finally {
      setSending(false)
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    void sendMessage(input)
  }

  return (
    <aside
      className={`support-pet support-pet--${mode} ${open ? "is-open" : ""} ${className}`.trim()}
      aria-label={isDashboard ? "TheLoi AI · Capybara" : "Liên hệ hỗ trợ"}
    >
      {open ? (
        <section className="support-pet__panel">
          <header className="support-pet__header">
            <span className="support-pet__avatar">
              <CapySprite action={sending ? "working" : petAction || "waiting"} />
            </span>
            <span>
              <strong>{isDashboard ? "TheLoi AI · Capybara" : "Hỗ trợ TheLoi"}</strong>
              <small>{isDashboard ? guide.title : "Chọn kênh liên hệ"}</small>
            </span>
            <span className="support-pet__header-actions">
              {isDashboard ? (
                <button
                  type="button"
                  className={settingsOpen ? "is-active" : ""}
                  onClick={() => setSettingsOpen(current => !current)}
                  aria-label="Cài đặt cá nhân hóa"
                  title="Cá nhân hóa trợ lý"
                >
                  <SettingOutlined />
                </button>
              ) : null}
              <button type="button" onClick={() => setOpen(false)} aria-label="Đóng hỗ trợ">
                <CloseOutlined />
              </button>
            </span>
          </header>

          {isDashboard ? (
            settingsOpen ? (
              <div className="support-pet__settings">
                <div className="support-pet__settings-heading">
                  <strong>Cá nhân hóa trợ lý</strong>
                  <small>Chọn cách Capybara hướng dẫn bạn.</small>
                </div>
                <div className="support-pet__profile-list">
                  {ASSISTANT_PROFILES.map(profile => (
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
                  <span>Cách xưng hô</span>
                  <select
                    value={personalization.address}
                    onChange={event => setPersonalization(current => ({
                      ...current,
                      address: event.target.value as AssistantPersonalization["address"],
                    }))}
                  >
                    <option value="minh-ban">Mình – bạn</option>
                    <option value="em-anh-chi">Em – anh/chị</option>
                    <option value="toi-ban">Tôi – bạn</option>
                  </select>
                </label>
                <label className="support-pet__setting-field">
                  <span>Độ dài trả lời</span>
                  <select
                    value={personalization.responseLength}
                    onChange={event => setPersonalization(current => ({
                      ...current,
                      responseLength: event.target.value as AssistantPersonalization["responseLength"],
                    }))}
                  >
                    <option value="short">Ngắn gọn</option>
                    <option value="balanced">Cân bằng</option>
                    <option value="detailed">Chi tiết</option>
                  </select>
                </label>
                <label className="support-pet__setting-toggle">
                  <input
                    type="checkbox"
                    checked={personalization.proactive}
                    onChange={event => setPersonalization(current => ({
                      ...current,
                      proactive: event.target.checked,
                    }))}
                  />
                  <span><strong>Chủ động gợi ý</strong><small>Đề xuất bước tiếp theo khi phù hợp.</small></span>
                </label>
                <button type="button" className="support-pet__settings-done" onClick={() => setSettingsOpen(false)}>
                  Hoàn tất
                </button>
              </div>
            ) : (
            <>
              <div className="support-pet__messages" aria-live="polite">
                {messages.map((message, index) => (
                  <div
                    className={`support-pet__message support-pet__message--${message.role}`}
                    key={`${message.role}-${index}`}
                  >
                    {message.role === "assistant" ? (
                      <SupportMarkdown content={message.content} />
                    ) : (
                      message.content
                    )}
                  </div>
                ))}
                {sending ? (
                  <div className="support-pet__message support-pet__message--assistant support-pet__message--typing">
                    <LoadingOutlined /> Đang tìm câu trả lời…
                  </div>
                ) : null}
                <div ref={messageEndRef} />
              </div>
              {messages.length === 1 ? (
                <div className="support-pet__quick-list">
                  {guide.questions.map(question => (
                    <button type="button" key={question} onClick={() => void sendMessage(question)}>
                      {question}
                    </button>
                  ))}
                </div>
              ) : null}
              <form className="support-pet__composer" onSubmit={handleSubmit}>
                <input
                  value={input}
                  onChange={event => setInput(event.target.value)}
                  placeholder="Nhập câu hỏi của bạn…"
                  maxLength={1000}
                  disabled={sending}
                  aria-label="Nội dung cần hỗ trợ"
                />
                <button type="submit" disabled={!input.trim() || sending} aria-label="Gửi câu hỏi">
                  <SendOutlined />
                </button>
              </form>
              <div className="support-pet__handoff">
                <span>Cần trao đổi trực tiếp?</span>
                <a href={zaloUrl} target="_blank" rel="noreferrer">Liên hệ</a>
                <a href={facebookUrl} target="_blank" rel="noreferrer">GitHub</a>
              </div>
            </>
            )
          ) : (
            <nav className="support-pet__contacts" aria-label="Kênh liên hệ hỗ trợ">
              <a href={zaloUrl} target="_blank" rel="noreferrer">
                <b>Z</b>
                <span><strong>Liên hệ TheLoi</strong><small>{supportPhone || "Trang liên hệ"}</small></span>
              </a>
              <a href={facebookUrl} target="_blank" rel="noreferrer">
                <FacebookFilled />
                <span><strong>GitHub</strong><small>Liên hệ TheLoi</small></span>
              </a>
            </nav>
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
          playPetAction(nextOpen ? "move-right" : "move-left", 900)
          say(nextOpen ? "Hỏi đi, tôi biết khá nhiều đó 😎" : "Gọi là có mặt nha!")
        }}
        onPointerDown={event => {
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
          const rect = launcherRef.current?.getBoundingClientRect()
          if (rect) {
            const left = rect.left - petOffsetRef.current.x
            const top = rect.top - petOffsetRef.current.y
            updatePetOffset({
              x: Math.max(-left, Math.min(window.innerWidth - left - rect.width, dragRef.current.originX + x)),
              y: Math.max(-top, Math.min(window.innerHeight - top - rect.height, dragRef.current.originY + y)),
            })
          }
          if (Math.hypot(x, y) > 70) say("Ê ê, nhẹ tay thôi! 😅", 900)
        }}
        onPointerUp={event => {
          if (dragRef.current.pointerId !== event.pointerId) return
          if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
          if (dragRef.current.moved) {
            suppressClickRef.current = true
            window.setTimeout(() => { suppressClickRef.current = false }, 0)
            setPetDragging(false)
            runPetHome()
            say(["Chạy về chỗ cũ đây! 🏃", "Thả ra là tôi tự chạy về nha 😄", "Bốn chân hoạt động hết công suất! ✨"][Math.floor(Math.random() * 3)])
          }
          dragRef.current.pointerId = -1
        }}
        onPointerCancel={() => {
          dragRef.current.pointerId = -1
          setPetDragging(false)
          runPetHome()
        }}
        onPointerEnter={() => setHoveringPet(true)}
        onPointerLeave={() => setHoveringPet(false)}
        aria-expanded={open}
        aria-label={isDashboard ? "Mở trợ lý Capybara" : "Mở kênh hỗ trợ"}
      >
        <span className="support-pet__speech" aria-hidden="true">
          {speechText}
        </span>
        <CapySprite
          action={sending ? "working" : petAction || (hoveringPet ? "wave" : open ? "waiting" : "idle")}
          lookDirection={sending || petAction || hoveringPet ? null : lookDirection}
        />
      </button>
    </aside>
  )
}
