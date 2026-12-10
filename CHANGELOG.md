# Changelog

## 0.5.2
- Add transparent single-use SHA-256 Proof-of-Work session challenge (`X-TheLoi-Proof` via `/api/assistant/session`) inside `chatWorker.ts` and `adapter.ts` to protect AI endpoints against replay and external script automation.
- Enforce strict in-flight lock (`inFlightRef`) and separate Stop button (`support-pet__stop`) so the Send button (`.support-pet__send`), quick suggestions, and Enter submit remain disabled while awaiting or streaming a reply.
- Self-guard against excluded routes (`/dev/`, `/pay/`, `/studio-admin/`, etc.) directly inside `widget.tsx` with clean DOM/React teardown (`TheLoiPetDestroy` / `capybara:destroy`).

## 0.5.1
- Synchronize Header Avatar Renderer and Main Pet Renderer onto a single shared Pet Engine timeline (`resolveSpriteRenderState` + unified tick in `SupportBubbles.tsx`), preserving exact animation state, frame index, sprite atlas, dizzy tilt, and look direction across open/close transitions.
- Fix `.support-pet__avatar` CSS positioning & full-body aspect-ratio scaling (`46×50px`, centered `72×78px` sprite at `0.5` scale) so the full Capybara silhouette is centered without ear/feet clipping on desktop and mobile.
- Remove all legacy HeyZalo business relics (`SupportMode`, `"landing"`, `"sales"` profile, unused contact shortcuts) while preserving HeyZalo strictly as an ordinary verified project in the public TheLoi catalog.
- Sync `1500`-char prompt validation, auto-language decoupling (`adapter.ts`), server error propagation (`chatWorker.ts`), optional `👍`/`👎` feedback telemetry, and automated avatar sync E2E assertions.

## 0.5.0
- Add Web Worker streaming transport (`src/chatWorker.ts`) with `localStorage` persistence, `BroadcastChannel` tab sync, and server job resume (`/api/assistant/job/:id`, `/api/assistant/stop`).
- Upgrade `SupportMarkdown.tsx` to render Markdown tables, fenced code blocks with syntax highlighting, and copy buttons cleanly without technical backend jargon in UI copy.
- Add animated loading/streaming phases (`Đang kết nối...`, `Đang suy nghĩ...`, `Đang trả lời...` + animated dots), sticky auto-scroll, regenerate reply, expand/collapse panel, hide/restore control, and VI/EN bilingual UI.
- Add Light/Dark/Auto theme syncing with `theloi.io.vn`, plus customizable Pet size, left/right corner position, and animation speed persisted in `localStorage`.
- Add `requestAnimationFrame` throttling to cursor gaze and speculative prerender guards (`document.prerendering` + `prerenderingchange`).
- Select `https://claude.autozalo.store/v1/chat/completions` (`claude-haiku-4-5-20251001`) as the single official production gateway after live streaming benchmark vs `gpt.theloi.io.vn`.
- Deploy production assets to `https://theloi.io.vn/assets/capybara/` across public portfolio pages, `/tools/` (non-embed), and `/cv/` while excluding `/pay/`, `/dev/`, and `/ajx/`.
- Add GitHub Actions CI workflow (`.github/workflows/ci.yml`) and verify all 70 automated tests plus live end-to-end production browser verification.

## 0.4.0
- Extend the atlas with 50 source-derived frames (waking, surprised, dizzy, confused, love, petted, angry, anxious).
- Preserve the original atlas and all 28 approved v0.3.0 frames pixel-identically.
- Add idle wake-up, hover/petting, nearby pointer reversal detection and dizziness tilt.
- Add optional allowlisted AI emotion metadata to PHP streaming adapter; no extra inference request.
- Verify all 21 animation groups and 12 extended sequences in Studio and live widget. Visual approval of the second batch and authenticated AI gateway testing remain pending.

## 0.3.0
- Add 28 source-derived frames in a separate lossless WebP atlas: talking, happy, laughing and sleeping.
- Route streamed text to the talking loop, completed replies to happy, and idle rest to breathing.
- Retain original muzzle geometry, silhouette for facial edits, directional poses and original asset hash.
- Add Studio playback, GIF previews and extension atlas regression tests. Visual approval pending.

## 0.2.1
- Audit and classify all 74 original sprite frames; no artwork changes.
- Distinguish native expressions, gesture aliases and missing artwork.
- Correct emotion fallback and AI phase mapping, rest frame and click/drag behavior.
- Add atlas integrity checks, Studio review controls, and browser regression coverage.

## 0.2.0
- Centralized original sprite animation registry and action priority resolver.
- 21 semantic emotions and animation preview Studio.
- Preserved source sprite, 16-direction gaze, drag and return.
- Incremental NDJSON chat, abort, session history, copy and reset.
- PHP gateway example with validation, rate limits and legacy thinking block filtering.
- Added delayed HTTP streaming browser tests.

No new sprites or production deployment. Live gateway authentication and latency verification pending.
