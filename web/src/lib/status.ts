import type { Action, Phase, Status } from "../api/types";

export const STATUS_META: Record<Status, { label: string; short: string; color: string; desc: string }> = {
  GREEN: {
    label: "Low attenuation",
    short: "LOW",
    color: "var(--c-ok)",
    desc: "Far-band contrast close to the clear reference. Not a safety clearance.",
  },
  AMBER: {
    label: "Moderate attenuation",
    short: "MODERATE",
    color: "var(--c-warn)",
    desc: "Distant landmarks are losing contrast in a depth-dependent pattern.",
  },
  RED: {
    label: "Severe attenuation",
    short: "SEVERE",
    color: "var(--c-crit)",
    desc: "Distant landmarks have largely faded; depth pattern matches haze.",
  },
  UNKNOWN: {
    label: "No usable evidence",
    short: "UNKNOWN",
    color: "var(--c-unknown)",
    desc: "The camera frame cannot be trusted. The system abstains instead of guessing.",
  },
};

export const ACTION_META: Record<Action, { label: string; desc: string }> = {
  MONITOR: { label: "Continue monitoring", desc: "No departure review requested." },
  VERIFY_CAMERA: {
    label: "Verify camera",
    desc: "Evidence unavailable. Send someone to check the camera; delay approval is disabled.",
  },
  REQUEST_REVIEW: { label: "Dispatcher review", desc: "Review departures on the affected segment." },
};

export const PHASE_META: Record<Phase, { label: string; color: string; desc: string }> = {
  MONITOR: { label: "Monitor", color: "var(--c-ok)", desc: "No active signal." },
  FIRST_SIGNAL: { label: "First signal", color: "var(--c-warn)", desc: "One elevated sample. Not yet sustained." },
  SUSTAINED: { label: "Sustained", color: "var(--c-crit)", desc: "Two or more consecutive elevated samples." },
  VERIFY_CAMERA: {
    label: "Verify camera",
    color: "var(--c-unknown)",
    desc: "Missing evidence. Interrupts the streak but cannot clear a latched warning.",
  },
  RECOVERING: { label: "Recovering", color: "var(--c-accent)", desc: "Low attenuation, but the warning stays latched until three clear samples." },
};

export const REASON_TEXT: Record<string, string> = {
  usable: "Frame usable",
  "stale frame": "Feed is stale (frame older than allowed)",
  "new black or saturated regions": "Lens covered, obstructed or saturated",
  "near features missing or misaligned": "Near features missing — blur or camera shift",
  "uniform or obscured lens": "Uniform image — lens obscured",
  "regional texture loss": "Part of the frame lost texture",
  "invalid frame age": "Invalid frame timestamp",
  "Ambiguous depth pattern": "Contrast loss does not match haze physics",
};
export const reasonText = (r: string) => REASON_TEXT[r] ?? r;

export const BANDS = ["Near", "Middle", "Far"] as const;
