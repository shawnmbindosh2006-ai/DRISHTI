# web/ handoff

Read `README.md` first. The frontend touches nothing outside `web/` and never changes `contract.json`.

- **Contract types** live in `src/api/types.ts`. If the backend adds a field, add it there and to the validators in `src/api/live.ts`.
- **Recorded samples:** after any model change run `python3 web/scripts/record_fixtures.py` from the repo root and commit `web/public/sample/`.
- **Network:** segment geometry is in `src/data/encoded.ts`. Membership in `src/data/network.ts` must match `contract.json` (`CONTRACT_ROUTES` is sent verbatim).
- **State:** a single Zustand store (`src/state/store.ts`). The review is fetched by TanStack Query in `useReview()`; logging and the latched warning are in `useReviewLog()` (called once, in `App.tsx`).
- **Honesty rules to keep:** no fallback to samples in LIVE mode; label simulated data; never say "safe" or "delivered"; UNKNOWN disables approval; camera faults do not clear warnings; the agent has no approval tool.
- **Demo script:** `src/demo/DemoController.tsx`. The `STEPS` array has captions and timings; step 10 waits for a real click.
- **Checks:** `npm run typecheck`, `npm run build`, `PW_CHANNEL=chrome npm run test:e2e`.
- **AI tools used:** Claude (Anthropic) for this frontend.
