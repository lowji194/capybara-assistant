import { createRoot } from "react-dom/client"
import SupportBubbles from "./SupportBubbles"
import style from "./support.css?inline"
import sprite from "../assets/capy-support.webp?url"
import extension from "../assets/capy-expressions.webp?url"
import { config } from "./adapter"

let mounted: HTMLElement | null = null

export function mount() {
  if (mounted || document.querySelector("theloi-pet-widget")) return
  // Never initialize inside speculative prerender until activation
  const doc = document as Document & { prerendering?: boolean }
  if (doc.prerendering) {
    document.addEventListener("prerenderingchange", mount, { once: true })
    return
  }

  const host = document.createElement("theloi-pet-widget")
  host.style.setProperty("--tl-pet-sprite", 'url("' + new URL(sprite, document.baseURI).href + '")')
  host.style.setProperty("--tl-pet-expression", 'url("' + new URL(extension, document.baseURI).href + '")')
  const size = config().petSize
  if (typeof size === "number" && Number.isFinite(size)) {
    host.style.setProperty("--capy-scale", String(Math.max(0.65, Math.min(1.65, size / 72))))
  }
  const t = config().theme
  const docTheme = document.documentElement.getAttribute("data-theme")
  host.setAttribute(
    "data-theme",
    t === "dark" || t === "original"
      ? t
      : docTheme === "dark"
        ? "dark"
        : docTheme === "light"
          ? "original"
          : matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "original",
  )
  const shadow = host.attachShadow({ mode: "open" })
  const css = document.createElement("style")
  css.textContent = style
  const container = document.createElement("div")
  shadow.append(css, container)
  document.body.append(host)
  const root = createRoot(container)
  root.render(<SupportBubbles mode="dashboard" />)
  mounted = host
  return () => {
    root.unmount()
    host.remove()
    mounted = null
  }
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true })
else mount()
