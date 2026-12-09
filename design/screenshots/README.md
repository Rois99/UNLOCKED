# Screenshots

iPhone-size captures (390x844 viewport, 2x pixel density) of every screen, in
English (`en/`) and Hebrew (`he/`). `full/` holds the same screens at full
scroll height.

Captured against a local Supabase seeded with `npm run seed`
(user `rois@unlocked.app` for the app, `alex@unlocked.app` for onboarding).

To refresh them: `npm run build && npm start`, then
`node scripts/screenshots.mjs` (needs Playwright).
