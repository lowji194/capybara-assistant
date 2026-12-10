import {
  CloseOutlined,
  GithubOutlined,
  LoadingOutlined,
  SendOutlined,
  SettingOutlined,
  StopOutlined,
  ReloadOutlined,
  CopyOutlined,
} from "@ant-design/icons"
import { type FormEvent, type CSSProperties, useEffect, useMemo, useRef, useState } from "react"
import { useLocation } from "./adapter"
import { useAppSettings } from "./adapter"
import agent, {config} from "./adapter"
import {PET_ANIMATIONS, EMOTIONS, isEmotion, isPetAction, resolveAction, spriteFrame, spriteAtlas, directionFor, type PetAction, type Emotion} from "./petEngine"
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

function CapySprite({
  action = "idle",
  lookDirection = null,
  paused = false,
}: {
  action?: PetAction
  lookDirection?: number | null
  paused?: boolean
}) {
  const [frame, setFrame] = useState(0)
  const lookIndex = lookDirection === null ? null : ((lookDirection % 16) + 16) % 16
  const animation = PET_ANIMATIONS[action]
  const frameCount = lookIndex === null ? animation.frames : 1
  const {row,col:visibleFrame}=spriteFrame(action,frame,lookIndex,paused)
  const atlas=spriteAtlas(action,lookIndex,paused)

  useEffect(() => {
    setFrame(0)
    if (paused || frameCount <= 1 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = window.setInterval(
      () => { if (!document.hidden) setFrame(current => (current + 1) % frameCount) },
      animation.interval,
    )
    return () => window.clearInterval(timer)
  }, [action, animation.interval, frameCount, paused])

  return (
    <span
      className="support-pet__sprite"
      style={{ ...(action==="dizzy"?{"--capy-tilt":[0,3,5,2,0,-3,-5,-2][visibleFrame]+"deg"}:{}), backgroundPosition: `${-visibleFrame * 72}px ${-row * 78}px` } as CSSProperties}
      data-sprite-action={action}
      data-sprite-atlas={atlas}
      data-sprite-row={row}
      data-sprite-col={visibleFrame}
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
  const [partial, setPartial] = useState("")
  const [emotion, setEmotion] = useState<Emotion|null>(null)
  const [sleeping, setSleeping] = useState(false)
  const asleepRef=useRef(false)
  const petHoverTimer=useRef<number|null>(null)
  const interactionRef=useRef({busy:false,dragging:false,returning:false,open:false,action:null as PetAction|null})
  const [movement, setMovement] = useState<PetAction>("move-left")
  const requestRef=useRef<AbortController|null>(null)
  const emotionTimer=useRef<number|null>(null)
  const messageKey="capybara:conversation:v2"
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [personalization, setPersonalization] = useState(loadPersonalization)
  const [hoveringPet, setHoveringPet] = useState(false)
  const [lookDirection, setLookDirection] = useState<number | null>(null)
  const [petAction, setPetAction] = useState<PetAction | null>(null)
  const [petOffset, setPetOffset] = useState({ x: 0, y: 0 })
  const [petDragging, setPetDragging] = useState(false)
  const [petReturning, setPetReturning] = useState(false)
  const [speechText, setSpeechText] = useState(isDashboard ? "Capybara Assistant" : "Hỗ trợ")
  const welcome:AssistantMessage={role:"assistant",content:formatAssistantMarkdown(guide.content)}
  const [messages,setMessages]=useState<AssistantMessage[]>(()=>{
    if(config().storage==="none")return [welcome]
    try{const saved=JSON.parse(sessionStorage.getItem(messageKey)||"[]");if(Array.isArray(saved)&&saved.length){const valid=saved.filter(m=>m&&["user","assistant"].includes(m.role)&&typeof m.content==="string").slice(-40);if(valid.length)return valid}}catch{}
    return [welcome]
  })
  useEffect(()=>{if(config().storage!=="none")try{sessionStorage.setItem(messageKey,JSON.stringify(messages.slice(-40)))}catch{}},[messages])
  useEffect(()=>()=>{requestRef.current?.abort();if(emotionTimer.current!==null)clearTimeout(emotionTimer.current)},[])
  useEffect(()=>{
    let timer:number;const reset=()=>{
      if(asleepRef.current){asleepRef.current=false;const state=interactionRef.current;if(!state.busy&&!state.dragging&&!state.returning&&!state.open)express("waking")}
      setSleeping(false);clearTimeout(timer);timer=window.setTimeout(()=>setSleeping(true),Math.max(10000,config().idleSleepMs||60000))
    }
    let last=0;const motion=()=>{if(Date.now()-last>1000){last=Date.now();reset()}}
    reset();window.addEventListener("pointerdown",reset);window.addEventListener("keydown",reset);window.addEventListener("pointermove",motion,{passive:true});return()=>{clearTimeout(timer);window.removeEventListener("pointerdown",reset);window.removeEventListener("keydown",reset);window.removeEventListener("pointermove",motion)}
  },[])
  const express=(e:Emotion)=>{if(emotionTimer.current!==null)clearTimeout(emotionTimer.current);setEmotion(e);const a=EMOTIONS[e].action;const duration=Math.max(1800,PET_ANIMATIONS[a].frames*PET_ANIMATIONS[a].interval);playPetAction(a,duration);emotionTimer.current=window.setTimeout(()=>setEmotion(null),duration)}
  useEffect(()=>{const fn=(event:Event)=>{const e=(event as CustomEvent).detail;if(isEmotion(e))express(e)};const action=(event:Event)=>{const a=(event as CustomEvent).detail;if(isPetAction(a)){setEmotion(null);playPetAction(a,Math.max(1800,PET_ANIMATIONS[a].frames*PET_ANIMATIONS[a].interval))}};window.addEventListener("capybara:emotion",fn);window.addEventListener("capybara:action",action);return()=>{window.removeEventListener("capybara:emotion",fn);window.removeEventListener("capybara:action",action)}},[])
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
  const pointerWiggleRef = useRef({ count: 0, startedAt: 0, cooldownUntil: 0,lastX:0,lastDir:0,seen:false })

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
    setMovement(startOffset.x >= 0 ? "move-left" : "move-right")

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
      setSpeechText(isDashboard ? "Capybara Assistant" : "Hỗ trợ")
      speechTimerRef.current = null
    }, duration)
  }

  useEffect(() => {
    if (!isDashboard) return
    // Preserve session conversation across public pages; context changes independently.
    playPetAction("review", 1100)
  }, [guide, isDashboard])

  useEffect(() => {
    let frame=0
    const processPointerMove = (event: PointerEvent) => {
      if (document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches || event.pointerType === "touch" || sending || petAction !== null || hoveringPet || petDragging || petReturning) return
      const rect = launcherRef.current?.getBoundingClientRect()
      if (!rect) return
      const dx=event.clientX-(rect.left+rect.width/2),dy=event.clientY-(rect.top+rect.height*.72)
      const wiggle=pointerWiggleRef.current,now=Date.now(),step=wiggle.seen?event.clientX-wiggle.lastX:0
      wiggle.lastX=event.clientX;wiggle.seen=true
      if(Math.hypot(dx,dy)<210&&now>=wiggle.cooldownUntil&&Math.abs(step)>12){
        const dir=Math.sign(step)
        if(now-wiggle.startedAt>1500){wiggle.startedAt=now;wiggle.count=0;wiggle.lastDir=0}
        if(wiggle.lastDir&&wiggle.lastDir!==dir)wiggle.count++
        wiggle.lastDir=dir
        if(wiggle.count>=7){express("dizzy");say("Khoan, chóng mặt rồi nha! 🌀");wiggle.cooldownUntil=now+7000;wiggle.count=0;return}
      }
      if (Math.hypot(dx, dy) < 42) {
        setLookDirection(null)
        return
      }
      setLookDirection(directionFor(dx,dy))
      if (lookTimerRef.current !== null) window.clearTimeout(lookTimerRef.current)
      lookTimerRef.current = window.setTimeout(() => {
        setLookDirection(null)
        lookTimerRef.current = null
      }, 900)
    }

    const handlePointerMove=(event:PointerEvent)=>{if(frame)return;frame=requestAnimationFrame(()=>{frame=0;processPointerMove(event)})}
    window.addEventListener("pointermove", handlePointerMove, { passive: true })
    return () => {window.removeEventListener("pointermove", handlePointerMove);cancelAnimationFrame(frame)}
  }, [hoveringPet, petAction, sending, petDragging, petReturning])

  useEffect(() => () => {
    if (petActionTimerRef.current !== null) window.clearTimeout(petActionTimerRef.current)
    if (lookTimerRef.current !== null) window.clearTimeout(lookTimerRef.current)
    if (speechTimerRef.current !== null) window.clearTimeout(speechTimerRef.current)
    if (petReturnFrameRef.current !== null) window.cancelAnimationFrame(petReturnFrameRef.current)
    if(petHoverTimer.current!==null)window.clearTimeout(petHoverTimer.current)
  }, [])

  useEffect(() => {
    if (open && isDashboard) {
      messageEndRef.current?.scrollIntoView({ behavior: "smooth" })
    }
  }, [messages, partial, open, isDashboard])

  const historyForRequest = useMemo(() => messages.slice(-8), [messages])

  const sendMessage = async (text: string) => {
    const clean = text.trim()
    if (!clean || sending || requestRef.current) return

    const nextUserMessage: AssistantMessage = { role: "user", content: clean }
    setMessages(current => [...current, nextUserMessage])
    setInput("")
    const presetAnswer = getPresetSupportAnswer(clean, guide)
    if (presetAnswer) {
      setMessages(current => [
        ...current,
        { role: "assistant", content: formatAssistantMarkdown(presetAnswer) },
      ])
      express("happy")
      say("Có sẵn đáp án luôn nè ✨")
      return
    }
    const controller=new AbortController();requestRef.current=controller;setPartial("");setSending(true)
    let collected="";let replyEmotion:Emotion|null=null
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
        {signal:controller.signal,onDelta:(delta)=>{collected+=delta;setPartial(collected)},onEmotion:(e)=>{replyEmotion=e}}
      )
      setMessages(current => [
        ...current,
        { role: "assistant", content: formatAssistantMarkdown(response.data.reply) },
      ])
      express(replyEmotion||"happy")
    } catch {
      if(controller.signal.aborted){if(collected.trim())setMessages(current=>[...current,{role:"assistant",content:collected+"\n\n(Đã dừng)"}]);return}
      setMessages(current => [
        ...current,
        {
          role: "assistant",
          content: formatAssistantMarkdown(
            (collected.trim()?collected+"\n\n":"")+"### ⚠️ Phản hồi bị gián đoạn\n\nBạn có thể thử lại hoặc liên hệ trực tiếp qua **trang liên hệ** bên dưới.",
          ),
        },
      ])
      express("offline")
    } finally {
      requestRef.current=null;setPartial("");setSending(false)
    }
  }

  const isResting=(sleeping&&!open&&!sending&&!petDragging&&!petReturning&&!petAction&&!hoveringPet)||(emotion==="sleeping"&&petAction==="sleeping"&&!sending&&!petDragging&&!petReturning)
  useEffect(()=>{asleepRef.current=isResting&&sleeping&&petAction===null;interactionRef.current={busy:sending,dragging:petDragging,returning:petReturning,open,action:petAction}},[isResting,sleeping,petAction,sending,petDragging,petReturning,open])
  const activeAction=resolveAction({dragging:petDragging,returning:petReturning,movement,busy:sending,streaming:!!partial,action:petAction,hover:hoveringPet,open,sleep:isResting,typing:!!input.trim()})
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if(sending){requestRef.current?.abort();return}
    void sendMessage(input)
  }

  return (
    <aside
      className={`support-pet support-pet--${mode} ${open ? "is-open" : ""} ${className}`.trim()}
      aria-label={isDashboard ? "Capybara Assistant" : "Liên hệ hỗ trợ"}
    >
      {open ? (
        <section className="support-pet__panel" role="dialog" aria-label="Capybara Assistant">
          <header className="support-pet__header">
            <span className="support-pet__avatar">
              <CapySprite action={sending ? (partial?"talking":"review") : petAction || "waiting"} />
            </span>
            <span>
              <strong>{config().title||"Capybara Assistant"}</strong>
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
              <button type="button" disabled={sending} onClick={()=>{setMessages([welcome]);setInput("");setSettingsOpen(false)}} aria-label="Hội thoại mới" title="Hội thoại mới"><ReloadOutlined/></button>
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
                      <><SupportMarkdown content={message.content} /><button className="capy-copy" type="button" title="Sao chép" aria-label="Sao chép" onClick={()=>void navigator.clipboard?.writeText(message.content).catch(()=>{})}><CopyOutlined/></button></>
                    ) : (
                      message.content
                    )}
                  </div>
                ))}
                {sending ? (
                  <div className="support-pet__message support-pet__message--assistant support-pet__message--typing">
                    {partial?<SupportMarkdown content={partial}/>:<><LoadingOutlined /> Đang tìm câu trả lời…</>}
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
                <button type="submit" disabled={!input.trim() && !sending} aria-label={sending?"Dừng phản hồi":"Gửi câu hỏi"}>
                  {sending?<StopOutlined/>:<SendOutlined/>}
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
                <GithubOutlined />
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
          playPetAction(nextOpen ? "wave" : "idle", nextOpen?900:700)
          say(nextOpen ? "Hỏi đi, tôi biết khá nhiều đó 😎" : "Gọi là có mặt nha!")
        }}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return
          if(petHoverTimer.current!==null){clearTimeout(petHoverTimer.current);petHoverTimer.current=null}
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
          setMovement(x<0?"move-left":"move-right")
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
        onPointerEnter={event => {setHoveringPet(true);if(event.pointerType!=="mouse")return;if(petHoverTimer.current!==null)clearTimeout(petHoverTimer.current);petHoverTimer.current=window.setTimeout(()=>{const state=interactionRef.current;if(!state.busy&&!state.dragging&&!state.returning&&!state.open){express("petted");say("Dễ chịu quá! ♥")}},1400)}}
        onPointerLeave={() => {setHoveringPet(false);if(petHoverTimer.current!==null){clearTimeout(petHoverTimer.current);petHoverTimer.current=null}}}
        data-pet-action={activeAction}
        data-pet-emotion={emotion||undefined}
        data-pet-rest={isResting?"true":undefined}
        aria-expanded={open}
        aria-label={isDashboard ? "Mở trợ lý Capybara" : "Mở kênh hỗ trợ"}
      >
        <span className="support-pet__speech" aria-hidden="true">
          {emotion?EMOTIONS[emotion].symbol+" "+speechText:isResting?"Zz…":speechText}
        </span>
        <CapySprite
          action={activeAction}
          lookDirection={activeAction!=="idle" || sending || petAction || hoveringPet || petDragging || petReturning || isResting ? null : lookDirection}
        />
      </button>
    </aside>
  )
}
