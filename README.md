# Dogear

Short lessons on a few subjects, taught from trusted free sources, with quizzes. Search your subjects, pick up where you left off, and go deeper when you like.

A static page with no server. Claude writes the lessons using your own API key, which stays in your browser. The page checks that each quoted source was really opened and that the quote is on it. That catches made-up sources; it does not prove every sentence of a lesson.

- `logic.js` placement, source checks, cost (tests: `node logic.test.mjs`)
- `visuals.js` pictures, graphs, equations and sliders. Every section of a ready-made lesson needs at least one (the tests check), in its `visuals` list as `{ kind, title, text, rows, note }`:
  - `equation` `text` like `KE = {1}/{2} m v^{2}`, `rows` of [symbol, meaning]. Use one whenever a concept has one.
  - `bars` `rows` of [label, number], `unit`. `line` `rows` of [x, y], `unit`, `xUnit`. Say where the numbers come from in `note`.
  - `timeline` [date, event], `table` (first row is headings), `flow` [step, detail] (`text: "loop"` if it repeats), `guess` a question in `text` and `[[answer]]`
  - `play` sliders, `text` is a name from `PLAY`
  - `image` `src` in `img/`, `alt`, and for photos `credit`, `license`, `licenseUrl`, `page`. Only public domain or Creative Commons pictures.
- After changing a published subject, raise its `rev` in the file and in `READY` in `app.js`. Browsers that saved the old one update and keep their scores.
- `ai.js` prompts and API calls, `app.js` pages, `starter.json`, `physics.json`, `psychology.json`, `history.json`, `philosophy.json`, `systems.json` ready-made subjects (listed in `READY` in `app.js`)
- `anthropic.js` the official `@anthropic-ai/sdk` 1.25.0, bundled: `esbuild --bundle --minify --format=esm --platform=browser`

The ready-made subjects are adapted from free OpenStax textbooks. `starter.json` and `psychology.json` use [Psychology 2e](https://openstax.org/details/books/psychology-2e), `history.json` uses [World History Volume 1](https://openstax.org/details/books/world-history-volume-1), and `philosophy.json` uses [Introduction to Philosophy](https://openstax.org/details/books/introduction-philosophy), all CC BY-NC-SA 4.0 and shared here under the same license. `physics.json` uses [Physics](https://openstax.org/details/books/physics) by OpenStax and the Texas Education Agency, CC BY 4.0.

`systems.json` is original text. Each section links the free page that backs its main point: [Introduction to Computer Science](https://openstax.org/details/books/introduction-computer-science) (OpenStax), MDN, the OWASP Cheat Sheets, The Twelve-Factor App, Pro Git, The System Design Primer and the Claude Code docs.

Photos are from Wikimedia Commons, resized, each credited under the picture with its license. The SVG drawings were made for this site.
