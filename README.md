# Capybara Assistant

Interactive virtual pet and AI chat widget adapted from HeyZalo. Original pixel-art Capybara sprite preserved byte-for-byte. Includes independent embed, contextual support, streaming chat, and animation preview studio.

## Quick start

    npm ci
    npm run dev

Open the local Vite URL for the widget demo, or /studio.html for the animation studio. Demo mode never calls a real AI provider.

## Production build

    npm run build
    npm test

Copy dist/widget.js and the entire dist/assets/ directory to a versioned website asset directory. Studio is a separate demo entry and need not be deployed. Configure before loading the widget script:

    <script>
    window.CapybaraAssistantConfig = {
      endpoint: '/api/capybara/chat.php',
      theme: 'auto',
      title: 'Capybara Assistant',
      petSize: 72,
      storage: 'session',
      language: 'vi'
    };
    </script>
    <script type="module" src="/assets/capybara/widget.js"></script>

The previous TheLoiPetConfig option is still accepted. Configurable contactUrl, githubUrl, idleSleepMs, demo, and storage: 'none'. language currently controls the requested response language, not all UI labels. For SPA navigation dispatch a capybara:navigation event after the route changes.

## API

Server endpoint must be same-origin and accept POST JSON: messages, lang, pagePath, pageTitle, personalization. It may return JSON {reply, emotion} or application/x-ndjson events:

    {"type":"delta","text":"Hello"}
    {"type":"emotion","value":"happy"}
    {"type":"done"}

The widget reads chunks immediately, accepts only registered emotion names, and supports stopping a request. The PHP adapter can request a short optional model-selected emotion marker, strip it from displayed text, and emit an allowlisted emotion event without an extra model call. Set ai_emotion=false to disable it. An error event terminates a response. Never put API credentials in the browser.

## PHP server example

server/chat.php bridges an OpenAI-compatible SSE endpoint to NDJSON and applies request validation, a local SQLite rate limit, and bounded output. Use PHP with curl, mbstring and pdo_sqlite. Set CAPYBARA_CHAT_CONFIG to a protected PHP configuration file outside the webroot, based on server/config.example.php. Use a dedicated API credential and an available model. Configure GPT or Claude gateway on the server; do not expose the configuration or rate database. Serve only chat.php as the public handler, with knowledge.txt and emotion.php alongside it but restricted from direct access. Ensure the PHP/FastCGI and reverse proxy do not buffer SSE/NDJSON. No automatic provider failover or live-provider verification in this release. Set trusted proxy/real-IP policy and rate budgets before exposing the endpoint publicly. The built-in PHP demo is restricted to localhost development.

## Pet states

The original 1536x2288 WebP has 8 columns, 11 rows, 9 animated action groups and 16 directional frames. The 21 semantic names are classified into 4 native mappings, 5 suitable gesture aliases and 12 dedicated extension sequences. All 21 are mapped; five intentionally reuse suitable gestures. The original atlas has 58 animated frames plus 16 directional frames. Studio separates these categories. See [original sprite audit](docs/SPRITE-AUDIT.md) and [labeled atlas](previews/original-atlas.png). The separate extension atlas contains 78 pixel-local derived frames (12 sequences) including the 28 approved v0.3.0 frames. The additional 50 frames in v0.4.0 are pending visual approval. Both the original asset and the approved first batch are unchanged. No original sprite was overwritten. See [frame sheet](previews/expression-frames.png) and [talking](previews/talking.gif), [happy](previews/happy.gif), [laughing](previews/laughing.gif), [sleeping](previews/sleeping.gif). See [second-batch frame sheet](previews/expression-frames-v04.png) and individual GIFs in previews/. Regenerate assets with python3 tools/build-expression-atlas.py (Pillow required).

Original sprite SHA-256:
0d235a7f1d5ca26eb076ff50d784b2a42d75a5c5f58774a4356ecfef5c2d0724

## Tests and status

npm test exercises the production bundle on Chrome with a local demo and a delayed HTTP NDJSON fixture (including abort and session restore). Node 22+, Chrome, Python 3, Pillow and PHP CLI required. Atlas tests verify source SHA-256, every occupied cell and state priority. No live gateway credential or private HeyZalo backend is included. Screenshots are in previews/. Neither production website is modified by this release.

Copyright/license for the original artwork has not been independently verified. No new redistribution license is asserted. Third-party dependencies retain their licenses.

## Interactive behavior
Idle inactivity triggers breathing sleep; subsequent real input wakes the pet. A sustained mouse hover triggers the petting sequence. Repeated horizontal cursor reversals near the pet trigger dizziness with a cooldown. Drag and return take precedence over animation reactions. Autonomous roaming and lazy-loading the chat UI are not implemented in v0.4.0.
