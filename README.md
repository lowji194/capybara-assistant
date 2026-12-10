# Mini Pet Engine — Capybara
Standalone adaptation of the HeyZalo support widget for TheLoi Dev. Preserves original Capybara sprite byte-for-byte, original React animation table, Markdown renderer and interaction logic. No redrawn assets. No HeyZalo backend, authentication, database, or secrets are included.
## Run
`npm ci` then `npm run dev` (local demo). Open the URL printed by Vite. Append `?theme=original` for the original light theme.
`npm run build` creates `dist/widget.js` and its assets.
## Integrate
Copy the entire dist directory to a versioned directory on the website. Before loading widget.js, set `window.TheLoiPetConfig={endpoint:'/your-same-origin-chat-api',theme:'dark'}`. Load the module using a script type="module". The endpoint must accept JSON messages, lang, pagePath, pageTitle and personalization, and return either JSON {reply:string} or NDJSON delta/done events. Use an independent server-side rate-limited API, never embed a key in the browser. This version reads a completed reply before displaying it (original HeyZalo behavior). Demo mode is explicit. No production deployment performed.
## Original sprite
1536x2288 WebP, 8 columns x 11 rows, 9 animated action groups and 16 directional frames. Copyright/license for original artwork not separately verified; no new open-source license for artwork is asserted. Source is public for review; third-party dependencies retain their respective licenses.


## Verification
Run `npm test` after building; requires Node 22+, Python 3 and Chrome. The test serves the production bundle on loopback under a nested path and checks sprite loading, gaze, chat, settings, drag/return and mobile layout. Screenshots in previews/ show the actual built widget. Original sprite SHA-256: 0d235a7f1d5ca26eb076ff50d784b2a42d75a5c5f58774a4356ecfef5c2d0724.
