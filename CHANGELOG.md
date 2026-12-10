# Changelog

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
