# Capybara Assistant `v0.5.2`

Interactive pixel-art virtual pet and AI chat assistant deployed in production on **https://theloi.io.vn/**. Preserves the 74-frame original HeyZalo sprite sheet (`0d235a7f...`) and 78-frame extension atlas (`21` animation groups, `16` gaze directions) while adding background Web Worker streaming, cross-page session resume, bilingual VI/EN UI, Markdown tables & syntax-highlighted code blocks, and full Shadow DOM theme integration.

![Capybara Assistant on TheLoi Studio](previews/desktop.png)

| Talking | Happy | Petted | Sleeping | Dizzy |
| :---: | :---: | :---: | :---: | :---: |
| ![Talking](previews/talking.gif) | ![Happy](previews/happy.gif) | ![Petted](previews/petted.gif) | ![Sleeping](previews/sleeping.gif) | ![Dizzy](previews/dizzy.gif) |

## Features (`v0.5.1`)

- **Shared Pet Engine & Full-Body Avatar Sync**: Unified animation timeline (`resolveSpriteRenderState`) drives both the floating Pet renderer and header Avatar renderer in lockstep (matching frame index, sprite atlas, expression, dizzy tilt, and 16-direction cursor gaze) with clean full-body centering inside the `46×50px` header frame.
- **Clean Independent Scope & Multi-Language Auto-Detection**: Removes all legacy support/sales relics; replies automatically adapt to the user's message language while enforcing prompt injection, safety, coding-scope (`~30` line illustrative snippet), and shared backend quota policies.

- **Preserved Sprite & Pet Engine**: 74 original frames (`1536×2288` lossless WebP) + 78 derived expression frames (`1536×2496`), 21 action groups, 16-direction cursor gaze (`requestAnimationFrame` throttled), idle sleep/wake, hover petting, rapid pointer reversal dizziness, drag-and-return easing, tab-hidden pause, and `prefers-reduced-motion` support.
- **Background Worker & Cross-Page Continuity**: In-flight streaming runs inside a Blob Web Worker backed by `localStorage`, `BroadcastChannel` tab sync, and `/api/assistant/job/:id` server job recovery so navigating pages or switching tabs never drops an active reply.
- **Dynamic Real-Time Streaming**: Connects directly via single verified gateway (`claude.autozalo.store` · `claude-haiku-4-5-20251001` behind same-origin Fastify API on `theloi.io.vn`) with dynamic status (`Đang kết nối...` -> `Đang suy nghĩ...` -> live incremental `Đang trả lời...`), stop/abort, regenerate, copy, and new conversation actions.
- **Zero-Cost AI Emotion Hints**: Optional allowlisted `[[CAPY_EMOTION:...]]` stream prefix maps to Capybara animations (`happy`, `greeting`, `thinking`, `love`, `sad`, etc.) with zero extra inference calls.
- **Rich Markdown & UI/UX**: Tables, fenced code blocks with syntax highlighting & copy button, auto-scroll, Light/Dark/Auto theme synced to `theloi.io.vn`, VI/EN language toggle, expandable chat panel, hide/restore pill, customizable Pet size, corner position, and animation speed.
- **Security**: Strict same-origin check (`Origin` + `X-TheLoi-Chat`), trusted Cloudflare/Nginx IP extraction, multi-bucket SQLite rate limiting (per-minute IP, per-day IP, session, daily global cap), bounded prompt/history lengths, XSS-safe link/Markdown rendering, and `<think>` block stripping.

## Quick Start (Local Demo — Zero API Keys)

```bash
npm ci
npm run dev
```

Open the Vite URL for the interactive demo (`demo: true` — no external AI calls) or `/studio.html` to preview all 21 animation groups, 16 gaze directions, and AI emotion mappings.

## Production Build & Integration

```bash
npm run build
npm test
```

Copy `dist/*` to `/assets/capybara/` (keeping `studio.html` optional for preview) and configure before loading `widget.js`:

```html
<script>
window.CapybaraAssistantConfig = {
  endpoint: '/api/assistant/chat',
  jobStatusEndpoint: '/api/assistant/job/',
  stopEndpoint: '/api/assistant/stop',
  theme: 'auto',
  storage: 'local',
  title: 'Capybara Assistant',
  contactUrl: 'https://theloi.io.vn/contact/',
  githubUrl: 'https://github.com/lowji194',
  language: 'vi'
};
</script>
<script type="module" src="/assets/capybara/widget.js?v=0.5.0"></script>
```

For SPA routers, dispatch `window.dispatchEvent(new Event('capybara:navigation'))` after route changes. Disable globally at any time via `localStorage.setItem('theloi:capybara-disabled', '1')` or `window.__THELOI_CAPYBARA_ENABLED = false`.

## Backend Protocol

Same-origin `POST /api/assistant/chat` accepts JSON (`jobId`, `sessionId`, `messages`, `lang`, `pagePath`, `pageTitle`, `personalization`) and streams `application/x-ndjson`:

```json
{"type":"status","status":"thinking","jobId":"job_123"}
{"type":"emotion","value":"happy"}
{"type":"delta","text":"Xin chào! "}
{"type":"done","model":"claude-haiku-4-5-20251001","jobId":"job_123"}
```

Additional lifecycle endpoints for cross-page persistence:
- `GET /api/assistant/job/:id` — returns `{ jobId, status, text, emotion, error }` so a reloaded page resumes an active stream seamlessly.
- `POST /api/assistant/stop` — explicitly cancels `{ jobId }` on the server.

A standalone PHP adapter (`server/chat.php`, `server/emotion.php`, `server/knowledge.txt`, `server/config.example.php`) is also included. Keep real credentials strictly outside public webroot (`/etc/capybara-assistant/config.php`).

## Original Sprite Integrity

- Original atlas SHA-256: `0d235a7f1d5ca26eb076ff50d784b2a42d75a5c5f58774a4356ecfef5c2d0724`
- Sprite audit & mapping: [docs/SPRITE-AUDIT.md](docs/SPRITE-AUDIT.md)

> Copyright/license for the original pixel-art artwork has not been independently verified for redistribution; no new redistribution license is asserted on third-party artwork. Code dependencies retain their respective licenses.

---

## Donate

<div align="center">

<a href="https://theloi.io.vn/pay/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://theloi.io.vn/pay/embed/header-dark.svg?lang=en"><img src="https://theloi.io.vn/pay/embed/header-light.svg?lang=en" alt="Support open source" width="100%"></picture></a>

<a href="https://theloi.io.vn/pay/?tier=banh-mi"><picture><source media="(prefers-color-scheme: dark)" srcset="https://theloi.io.vn/pay/embed/banh-mi-dark.svg?lang=en"><img src="https://theloi.io.vn/pay/embed/banh-mi-light.svg?lang=en" alt="Treat a banh mi – 10,000 VND" width="48%"></picture></a>
<a href="https://theloi.io.vn/pay/?tier=ca-phe"><picture><source media="(prefers-color-scheme: dark)" srcset="https://theloi.io.vn/pay/embed/ca-phe-dark.svg?lang=en"><img src="https://theloi.io.vn/pay/embed/ca-phe-light.svg?lang=en" alt="Buy a coffee – 25,000 VND" width="48%"></picture></a>

<a href="https://theloi.io.vn/pay/?tier=pho"><picture><source media="(prefers-color-scheme: dark)" srcset="https://theloi.io.vn/pay/embed/pho-dark.svg?lang=en"><img src="https://theloi.io.vn/pay/embed/pho-light.svg?lang=en" alt="Treat a bowl of pho – 50,000 VND" width="48%"></picture></a>
<a href="https://theloi.io.vn/pay/?tier=bua-an"><picture><source media="(prefers-color-scheme: dark)" srcset="https://theloi.io.vn/pay/embed/bua-an-dark.svg?lang=en"><img src="https://theloi.io.vn/pay/embed/bua-an-light.svg?lang=en" alt="Treat a nice meal – 100,000 VND" width="48%"></picture></a>

<a href="https://theloi.io.vn/pay/?tier=tuy-tam"><picture><source media="(prefers-color-scheme: dark)" srcset="https://theloi.io.vn/pay/embed/tuy-tam-dark.svg?lang=en"><img src="https://theloi.io.vn/pay/embed/tuy-tam-light.svg?lang=en" alt="Custom support" width="48%"></picture></a>

<a href="https://theloi.io.vn/pay/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://theloi.io.vn/pay/embed/footer-dark.svg?lang=en"><img src="https://theloi.io.vn/pay/embed/footer-light.svg?lang=en" alt="VietQR, PayPal and USDT" width="100%"></picture></a>

</div>
