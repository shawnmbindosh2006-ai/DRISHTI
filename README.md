# DRISHTI
**Winter visibility review for school bus dispatchers** · WeMakeDevs × AWS Winter Hacks 2026

A dispatcher needs to know which pickups a disappearing landmark affects. DRISHTI compares a fixed camera with its clear reference, checks the quality of the evidence and traces the affected buses before asking a human to decide.

## Development
- AI, local service and AWS integration live at the repository root.
- [Transport client handoff](HANDOFF.md) defines the independent frontend scope.
- [Example exchange](contract.json) is the shared v1 API fixture.

This research prototype uses simulated routes. Relative depth has no metre scale. No automatic dispatch, driving instructions or messages to real families.

## Credits
Development assistance so far — OpenAI Codex and ChatGPT. Model target — [Depth Anything 3 Small](https://huggingface.co/depth-anything/DA3-SMALL), Apache 2.0. Weights are external.
Research inspiration — [Clear2Fog](https://arxiv.org/abs/2605.12608) and [contrast-aware fog detection](https://diglib.eg.org/items/ed91e29c-e637-4311-8f65-3b7ea278f6cb).
