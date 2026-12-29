# Subject Learner

Type in a subject, take a short starter test, and get a path of short lessons taught from trusted free sources, with quizzes. Go deeper, simpler or on to the next level as you like.

A static page with no server. Claude writes the lessons using your own API key, which stays in your browser. The page checks that each quoted source was really opened and that the quote is on it. That catches made-up sources; it does not prove every sentence of a lesson.

- `logic.js` placement, source checks, cost (tests: `node logic.test.mjs`)
- `ai.js` prompts and API calls, `app.js` pages, `starter.json` a ready-made subject
- `anthropic.js` the official `@anthropic-ai/sdk` 1.25.0, bundled: `esbuild --bundle --minify --format=esm --platform=browser`

The ready-made subject is adapted from [Psychology 2e](https://openstax.org/details/books/psychology-2e) by OpenStax, CC BY-NC-SA 4.0, and shared under the same license.
