# Transport client · independent build brief
Branch from main into frontend-transport. Own only web/ and its tests. Read ../contract.json. Build a responsive, keyboard-friendly React + TypeScript command centre with an SVG route schematic for a fictitious school. Use the fixture immediately. No AWS secrets or real child data. Label all sample cameras, routes and alerts as simulations.

1. Show a selected camera, timestamp, three near-to-far landmark retention bars, evidence status and a scrubber for simulated density. Offer blocked lens and stale feed scenarios.
2. Draw the route graph. S1 is shared by BUS-7 and BUS-9. BUS-2 bypasses it. Highlight only affected buses and list stops. Make the difference between UNKNOWN and RED obvious without colour.
3. Present agent tool calls and a review drawer. Only after a human clicks Approve delay, POST /v1/approve with the returned incident id and delay_minutes. Render the returned message in a separate phone preview. No automatic clearance, rerouting or actual notifications.
4. Use VITE_API_URL or http://127.0.0.1:8765 with POST /v1/review. Match contract.json exactly. Use sample data only in explicit demo mode. Show errors when offline. Add loading states and cancel obsolete requests. Document dependencies and AI tools used.
5. Push your branch at working milestones. Keep screenshots free of personal data.

## Arctic_FROGs · product direction

Build the first screen around one decision. Can the coordinator identify which departures need a call within ten seconds? Start in the working console. No landing-page gate. Use a restrained midnight palette, warm ivory text, one icy accent, and a small original frog mark formed from two camera apertures. Keep the team signature in the footer. Reserve amber and red for evidence. Use a legible sans with tabular times and keyboard focus rings. No decorative KPI cards or fake live counters.

- Desktop: coordinated route schematic and incident inspector with a shared timeline. Mobile: route summary first, camera and evidence below, sticky review control. Keep the map legible at 360px and 1440px. Show BUS-2 bypassing S1 even during a red incident.
- Build a native range control with keyboard stepping, visible labels and reduced-motion support. Sync road image, contrast bars and trace on the same response. Cancel stale requests. Include loading, empty, error, expired and retry states. Never hide a failed API request behind mock results.
- Provide a draggable clear/current comparison, DA3 depth toggle, and human-readable tool explanations. Contrast loss is relative. Never label roads safe. All supplied camera data is simulated.
- Optional timeline: POST /v1/timeline with {"frames":[0.1,0.65,0.85,"blocked",0.1,0.1,0.1]}. Each item is a synthetic density or fault. Plot points by index, status and phase. Show missing evidence as a gap. This diagnostic endpoint does not authorize approval. For the selected frame call /v1/review and use its incident only. Approval creates a bilingual preview, never an actual message.
- Use React + TypeScript and a local SVG map. Include a deterministic mock mode labelled SAMPLE. Support localhost:5173. Never place cloud keys in web/. Test mobile and desktop in Playwright. Include setup commands, screenshots and attribution in web/README.md. Deliver a pull request with a short demo recording if possible.

## Corridor review · optional frontend integration
POST /v1/corridor with the body in corridor.json. Display segment states, the latest observation per camera and the inspection queue. Compare plan with expanded_plan to show what one extra inspection slot buys. Highlight CONFLICT when cameras disagree, UNRESOLVED when a persistent warning loses evidence, and EVIDENCE_GAP for missing readings. A camera gap is never a green reading.

The optimizer checks every combination within the budget. It maximizes scheduled stop visits on distinct routes touched by the inspection plan, then distinct routes, then uses fewer inspections. Ties use lexical segment order. Counting a route once prevents shared road segments from inflating the result. All pending sites remain visible. This is an operations workload comparison, not a safety score or an instruction to release a bus.

Limits are 12 segments, 12 cameras, 24 frames per camera, 72 frames total and a budget from zero to four. The demo reuses the same simulated scene at different densities. Multiple reports are not independent evidence from deployed hardware. Only /v1/review can create a reviewable incident.
