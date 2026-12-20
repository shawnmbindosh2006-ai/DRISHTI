import type { SegmentState } from "../api/types";

/**
 * Plain-language meaning of each corridor segment state (corridor.py).
 * `safe: false` marks the states where evidence is missing or contradictory —
 * none of them may ever be presented as a clear road.
 */
export const SEGMENT_STATE: Record<SegmentState, { label: string; short: string; color: string; hatch: boolean; desc: string }> = {
  CONFLICT: {
    label: "Cameras disagree",
    short: "CONFLICT",
    color: "var(--c-crit)",
    hatch: true,
    desc: "One camera reports poor visibility while another on the same road reports clear. The clear reading does not win; a person has to look.",
  },
  MULTIPLE_SIGNALS: {
    label: "Several cameras alerting",
    short: "MULTIPLE",
    color: "var(--c-crit)",
    hatch: false,
    desc: "More than one camera on this road reports reduced or poor visibility. Agreement across cameras strengthens the signal.",
  },
  SINGLE_SIGNAL: {
    label: "One camera alerting",
    short: "SINGLE",
    color: "var(--c-warn)",
    hatch: false,
    desc: "One camera reports reduced or poor visibility and nothing contradicts it.",
  },
  UNRESOLVED: {
    label: "Warning, then blind",
    short: "UNRESOLVED",
    color: "var(--c-warn)",
    hatch: true,
    desc: "A warning was raised and then the camera stopped giving usable frames. The warning stays latched; losing evidence never clears it.",
  },
  EVIDENCE_GAP: {
    label: "No usable evidence",
    short: "GAP",
    color: "var(--c-unknown)",
    hatch: true,
    desc: "No camera on this road is returning a usable frame, so there is nothing to judge. This is not a clear reading.",
  },
  MONITOR: {
    label: "Nothing flagged",
    short: "MONITOR",
    color: "var(--c-ok)",
    hatch: false,
    desc: "Cameras on this road report low attenuation. Not a safety clearance.",
  },
};

export const needsAttention = (s: SegmentState) => s !== "MONITOR";
