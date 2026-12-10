# Original Capybara atlas audit

Source: assets/capy-support.webp, identical to HeyZalo's original capy-support.webp.
Canvas 1536×2288, grid 8×11, cell 192×208, nominal widget display 72×78.
Indices below are zero-based. 74 occupied cells, 14 transparent cells; no frames added or redrawn.

| Row | Frames | Runtime action | Visible content |
|---|---:|---|---|
| 0 | 7 | idle | upright, subtle breathing and blink |
| 1 | 8 | move-right | horizontal body walking/running right |
| 2 | 8 | move-left | horizontal body walking/running left |
| 3 | 4 | wave | raise/lower one paw |
| 4 | 5 | jump (legacy ID) | squat/stretch, paws spread; celebratory movement, no drawn smile |
| 5 | 8 | failed (legacy ID) | sad/tear sequence; single tear appears and disappears |
| 6 | 6 | waiting | slight changes in posture/eyes |
| 7 | 6 | working | paw gestures, not literal typing or lip-sync |
| 8 | 6 | review | thinking gesture, paw near muzzle and head tilt |
| 9 | 8 | directional frames 0–7 | up through right and lower-right |
| 10 | 8 | directional frames 8–15 | down through left and upper-left |

Direction indices follow the existing 22.5° clockwise mapping from up. These are directional poses, not emotion variants. Some adjacent poses are visually similar. Face elements must follow the head projection: left-facing and right-facing poses show a single visible eye and the mouth on the projected muzzle; never add a centered frontal mouth or second visible eye to a side-profile frame.

Rest uses row 0 col 3 (existing closed-eye frame) as a static approximation, not a dedicated sleep loop. All registered cell positions are verified against the original alpha channel by tests/atlas.cjs.

## Runtime mapping

- Open chat / hover: wave; close chat: idle.
- Idle: original blink loop; prolonged inactivity: hold original closed-eye frame.
- User composing: waiting.
- Awaiting first AI chunk: review; streaming: working (paws, not mouth).
- Successful reply: jump unless an allowed emotion is provided.
- Failed reply: original tear sequence.
- Drag and return: movement takes precedence; actual direction selects the corresponding sequence.
- Cursor tracking: original directional pose when no competing action.
- Preview events: capybara:action (registered action name) and capybara:emotion (registered emotion name).

21 previously registered semantic states remain compatible: 4 map directly to visible native content (sad, crying, greeting, patient), 7 use an existing suitable gesture (happy, thinking, coding, celebrating, listening, speaking, offline), 10 lack dedicated art (love, surprised, angry, anxious, sleeping, waking, laughing, confused, dizzy, petted). Fallback symbols are UI only. These counts do not represent distinct animation sets.

## Next artwork priorities (not implemented)

1. Speaking: controlled mouth changes at the actual muzzle; keep one eye on side views.
2. Happy/laughing: eye shape and mouth change, not just bouncing.
3. Sleep/wake: a coherent sequence distinct from blinking.
4. Surprise/confusion/dizziness: proper gaze and head motion.
5. Love/petted, anger/anxiety: separate expressive eye/muzzle states.

Use the matching source orientation as the master. Preserve body silhouette, pixel grid, palette, fruit/leaf, anchor and 192×208 transparent cell. Add new atlas rows or a separate compatible atlas; never overwrite original frames. Review at both original and 72×78 display scale before integration.

## Update v0.3.0
The first four priorities (speaking, happy, laughing, sleeping) now have a separate extension atlas. The historical table above describes the original asset only. Sleep uses a fixed foot anchor with at most two source pixels of vertical compression. Speaking is a text-stream-triggered loop, not phoneme or audio synchronization. All new facial art is frontal; the original 16 directional frames remain unchanged. See the GIF previews and generator for details. Wake and the other missing expressions remain unimplemented.

## Update v0.4.0
Eight additional sequences add 50 frames, for 78 extension frames and 152 total occupied frames including the original 16 directional poses. All earlier art is unchanged. The new expressions are frontal source-derived edits with separate UI symbols and optional dizziness tilt. The new batch is not yet visually approved by the owner. See previews/expression-frames-v04.png. All 21 semantic states now have a mapped animation; five intentionally reuse gestures. No claim of 16-direction variants for the new expressions is made.
