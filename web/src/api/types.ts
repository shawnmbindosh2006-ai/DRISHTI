// Types mirror ../../contract.json and the backend in dispatch.py / timeline.py.
// contract.json is authoritative; do not add fields the backend does not return.

export type Status = "GREEN" | "AMBER" | "RED" | "UNKNOWN";
export type Action = "MONITOR" | "VERIFY_CAMERA" | "REQUEST_REVIEW";
export type Scenario = "fog" | "blocked" | "clear" | "stale" | "blur" | "partial" | "glare";
export type Phase = "MONITOR" | "FIRST_SIGNAL" | "SUSTAINED" | "VERIFY_CAMERA" | "RECOVERING";
export type Retention = [number, number, number] | [];

export interface RouteSpec {
  id: string;
  segments: string[];
  stops: string[];
}

export interface ReviewRequest {
  camera: string;
  scenario: Scenario;
  density: number;
  age_seconds: number;
  segment: string;
  routes: RouteSpec[];
}

export interface CheckCameraResult {
  status: Status;
  reason: string;
  retention: Retention;
  age_seconds: number;
}
export interface TestHazeResult {
  best_simulated_density: number;
  depth_error: number;
  uniform_error: number;
  favours_depth: boolean;
}
export interface TraceRoutesResult {
  buses: string[];
  stop_visits: number;
}
export interface CheckAlternativeResult {
  simulated_density: number;
  simulated_status: Status;
  forecast: false;
}
export interface SkippedResult {
  skipped: string;
}

export type TraceStep =
  | { tool: "check_camera"; result: CheckCameraResult }
  | { tool: "test_haze"; result: TestHazeResult | SkippedResult }
  | { tool: "trace_routes"; result: TraceRoutesResult | SkippedResult }
  | { tool: "check_alternative"; result: CheckAlternativeResult | SkippedResult };

export type ToolName = TraceStep["tool"];

export interface ReviewResponse {
  incident: string;
  camera: string;
  status: Status;
  reason: string;
  action: Action;
  affected: string[];
  retention: Retention;
  source: string;
  planner: string;
  selected_tools: string[];
  trace: TraceStep[];
  /** data: URLs. Present on the backend; recorded separately in SAMPLE mode. */
  image?: string;
  depth?: string;
  reference?: string;
  /** Unix seconds. Not in contract.json's example but returned by dispatch.py. */
  expires?: number;
}

export interface ApproveRequest {
  incident: string;
  delay_minutes: number;
}
export interface ApproveResponse {
  message: string;
  hindi: string;
  affected: string[];
  delivery: "preview-only" | string;
}

export type TimelineFrame = number | "blocked" | "blur" | "stale";
export interface TimelinePoint {
  index: number;
  status: Status;
  phase: Phase;
  retention: Retention;
  reason: string;
  review_latched: boolean;
}
export interface TimelineResponse {
  points: TimelinePoint[];
  source: string;
  diagnostic_only: boolean;
  policy: { consecutive_alerts: number; consecutive_clear: number };
}

/* ---- POST /v1/corridor (corridor.py) ---- */
export type SegmentState = "CONFLICT" | "MULTIPLE_SIGNALS" | "SINGLE_SIGNAL" | "UNRESOLVED" | "EVIDENCE_GAP" | "MONITOR";

export interface CameraReport extends TimelinePoint {
  camera: string;
}
export interface SegmentIntel {
  state: SegmentState;
  reports: CameraReport[];
  has_gap: boolean;
  buses: string[];
}
export interface InspectionPlan {
  inspect: string[];
  covered_routes: string[];
  stop_visits: number;
  pending: string[];
}
export interface CorridorCamera {
  camera: string;
  segment: string;
  frames: TimelineFrame[];
}
export interface CorridorRequest {
  budget: number;
  routes: RouteSpec[];
  cameras: CorridorCamera[];
}
export interface CorridorResponse {
  source: string;
  diagnostic_only: boolean;
  segments: Record<string, SegmentIntel>;
  plan: InspectionPlan;
  expanded_plan: InspectionPlan;
}

export interface Health {
  ready: boolean;
  mode: string;
}

export type DataMode = "live" | "sample";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly kind: "network" | "http" | "invalid" | "aborted",
    readonly status?: number,
  ) {
    super(message);
  }
}

export interface MargDrishtiApi {
  mode: DataMode;
  health(signal?: AbortSignal): Promise<Health>;
  review(req: ReviewRequest, signal?: AbortSignal): Promise<ReviewResponse & { sampleDensity?: number }>;
  approve(req: ApproveRequest, signal?: AbortSignal): Promise<ApproveResponse>;
  timeline(frames: TimelineFrame[], signal?: AbortSignal): Promise<TimelineResponse>;
  corridor(req: CorridorRequest, signal?: AbortSignal): Promise<CorridorResponse>;
}
