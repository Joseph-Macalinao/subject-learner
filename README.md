# Subject Learner

Type in a subject, take a short starter test, and get a path of short lessons taught from trusted free sources, with quizzes. Go deeper, simpler or on to the next level as you like.

A static page with no server. Claude writes the lessons using your own API key, which stays in your browser. The page checks that each quoted source was really opened and that the quote is on it. That catches made-up sources; it does not prove every sentence of a lesson.

- `logic.js` placement, source checks, cost (tests: `node logic.test.mjs`)
- `ai.js` prompts and API calls, `app.js` pages, `starter.json`, `physics.json`, `psychology.json`, `history.json` ready-made subjects (listed in `READY` in `app.js`)
- `anthropic.js` the official `@anthropic-ai/sdk` 1.25.0, bundled: `esbuild --bundle --minify --format=esm --platform=browser`

The ready-made subjects are adapted from free OpenStax textbooks. `starter.json` and `psychology.json` use [Psychology 2e](https://openstax.org/details/books/psychology-2e) and `history.json` uses [World History Volume 1](https://openstax.org/details/books/world-history-volume-1), both CC BY-NC-SA 4.0 and shared here under the same license. `physics.json` uses [Physics](https://openstax.org/details/books/physics) by OpenStax and the Texas Education Agency, CC BY 4.0.
