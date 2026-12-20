# Transport client · independent build brief
Branch from main into frontend-transport. Own only web/ and its tests. Read ../contract.json. Build a responsive, keyboard-friendly React + TypeScript command centre with an SVG route schematic for a fictitious school. Use the fixture immediately. No AWS secrets or real child data. Label all sample cameras, routes and alerts as simulations.

1. Show a selected camera, timestamp, three near-to-far landmark retention bars, evidence status and a scrubber for simulated density. Offer blocked lens and stale feed scenarios.
2. Draw the route graph. S1 is shared by BUS-7 and BUS-9. BUS-2 bypasses it. Highlight only affected buses and list stops. Make the difference between UNKNOWN and RED obvious without colour.
3. Present agent tool calls and a review drawer. Only after a human clicks Approve delay, POST /v1/approve with the returned incident id and delay_minutes. Render the returned message in a separate phone preview. No automatic clearance, rerouting or actual notifications.
4. Use VITE_API_URL or http://127.0.0.1:8765 with POST /v1/review. Match contract.json exactly. Use sample data only in explicit demo mode. Show errors when offline. Add loading states and cancel obsolete requests. Document dependencies and AI tools used.
5. Push your branch at working milestones. Keep screenshots free of personal data.
