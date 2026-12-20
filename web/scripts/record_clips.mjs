/**
 * Records the MargDrishti demo as separate 1920x1080 clips.
 *
 *   npx vite preview --port 4173
 *   node scripts/record_clips.mjs [outDir]
 *
 * Playwright captures webm; ffmpeg converts to 30 fps mp4 with no audio.
 * Every clip pads 3 s before the first action and 4 s after the last.
 */
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = process.argv[2] || "/home/claude/out/video_recordings";
const BASE = process.env.BASE_URL || "http://127.0.0.1:4173";
const SIZE = { width: 1920, height: 1080 };
const TMP = "/tmp/clip-raw";
const MFP = join(OUT, "manifest.json");
let manifest = [];
try { manifest = JSON.parse(readFileSync(MFP, "utf8")); } catch {}
const put = (e) => { manifest = manifest.filter((m) => m.clip !== e.clip).concat([e]); };
const ONLY = (process.env.CLIPS || "").split(",").filter(Boolean);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Captures with a screenshot loop. On a machine with real GPU acceleration this
 * keeps up with the 3D road scene; under software rendering only the 2D panels
 * reach a usable frame rate (see RECORDING.md).
 */
async function clip(name, title, steps) {
  if (ONLY.length && !ONLY.includes(name)) return;
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--hide-scrollbars", "--force-device-scale-factor=1"],
  });
  const ctx = await browser.newContext({ viewport: SIZE, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const frames = [];
  let capturing = false;
  let n = 0;
  const loop = async () => {
    while (capturing) {
      try {
        const buf = await page.screenshot({ type: "jpeg", quality: 82 });
        const file = join(TMP, `f${String(++n).padStart(6, "0")}.jpg`);
        writeFileSync(file, buf);
        frames.push({ file, ts: Date.now() / 1000 });
      } catch {
        break;
      }
    }
  };

  const marks = [];
  let t0 = 0;
  const mark = (label) => marks.push({ at: t0 ? +(Date.now() / 1000 - t0).toFixed(1) : 0, label });

  await steps.prepare?.({ page, wait });
  capturing = true;
  t0 = Date.now() / 1000;
  const pump = loop();
  await wait(3000); // head padding

  await steps.run({ page, mark, wait });
  await wait(4000); // tail padding
  capturing = false;
  await pump;
  await ctx.close();
  await browser.close();

  if (frames.length < 20) {
    console.log(`${name}: only ${frames.length} frames, skipped`);
    return;
  }
  const list = frames
    .map((f, i) => {
      const dur = i < frames.length - 1 ? Math.max(0.02, frames[i + 1].ts - f.ts) : 0.2;
      return `file '${f.file}'\nduration ${dur.toFixed(3)}`;
    })
    .join("\n");
  const listFile = join(TMP, "list.txt");
  writeFileSync(listFile, `${list}\nfile '${frames.at(-1).file}'\n`);
  const mp4 = join(OUT, `${name}.mp4`);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", listFile,
    "-vf", "fps=30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-an", mp4]);
  const dur = +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", mp4]).toString().trim();
  const fps = +(frames.length / (frames.at(-1).ts - frames[0].ts)).toFixed(1);
  put({ clip: `${name}.mp4`, title, seconds: +dur.toFixed(1), captured_fps: fps, marks, errors });
  console.log(`${name}.mp4  ${dur.toFixed(1)}s  captured ${fps} fps  ${errors.length ? "ERRORS: " + errors.join("; ") : "clean"}`);
  rmSync(TMP, { recursive: true, force: true });
}

const dispatch = async (page) => {
  await page.goto(`${BASE}/#/dispatch`);
  await page.waitForTimeout(5500);
};
const road = async (page) => {
  await page.goto(`${BASE}/`);
  await page.waitForTimeout(6500);
};
/** Picks a scenario preset. The road view hides them behind "Demo controls"; the dispatcher shows them inline. */
const sim = async (page, preset) => {
  const toggle = page.getByRole("button", { name: "Demo controls" });
  const behindToggle = (await toggle.count()) > 0;
  if (behindToggle) {
    await toggle.click();
    await page.waitForTimeout(700);
  }
  let b = page.getByRole("button", { name: preset, exact: true });
  if (!(await b.count())) {
    await page.getByRole("button", { name: /More/ }).click();
    await page.waitForTimeout(500);
    b = page.getByRole("button", { name: preset, exact: true });
  }
  await b.first().click();
  await page.waitForTimeout(1200);
  if (behindToggle) await toggle.click();
};

mkdirSync(OUT, { recursive: true });

/* Clip names and content follow VIDEO_HANDOFF.md. LIVE mode: the app calls
   server.py on 127.0.0.1:8765, so every number on screen is real inference. */

await clip("02_depth", "Spatial AI: reference vs fog, DA3 depth, attenuation bands, depth-vs-uniform fit", {
  prepare: async ({ page }) => {
    await dispatch(page);
    await sim(page, "Dense fog");
    await page.waitForTimeout(2500);
  },
  run: async ({ page, mark }) => {
    mark("dense fog, camera tab, reference vs current");
    await page.waitForTimeout(4000);
    const divider = page.getByRole("slider", { name: "Comparison divider" });
    await divider.focus();
    for (let i = 0; i < 8; i++) { await page.keyboard.press("ArrowLeft"); await page.waitForTimeout(260); }
    for (let i = 0; i < 14; i++) { await page.keyboard.press("ArrowRight"); await page.waitForTimeout(260); }
    mark("comparison slider swept across the frame");
    await page.waitForTimeout(2500);
    await page.getByRole("tab", { name: /DA3 depth/ }).click();
    mark("Depth Anything 3 relative depth map");
    await page.waitForTimeout(6000);
    await page.getByRole("tab", { name: /Reference/ }).click();
    await page.waitForTimeout(2500);
    mark("near 61%, middle 29%, far 8% retention bands");
    await page.waitForTimeout(5000);
    await page.getByRole("tab", { name: /Investigation/ }).click();
    await page.waitForTimeout(2500);
    mark("depth-vs-uniform fit: 0.034 against 0.384");
    await page.waitForTimeout(6000);
  },
});

await clip("03_agent_routes", "Agentic investigation and route exposure", {
  prepare: async ({ page }) => {
    await dispatch(page);
    await sim(page, "Dense fog");
    await page.waitForTimeout(2500);
    await page.getByRole("tab", { name: /Investigation/ }).click();
    await page.waitForTimeout(2000);
  },
  run: async ({ page, mark }) => {
    mark("four read-only tools in policy order");
    await page.waitForTimeout(5000);
    await page.getByRole("tabpanel").getByText("Raw tool output").first().click();
    mark("raw check_camera output from the live backend");
    await page.waitForTimeout(5000);
    await page.getByRole("tabpanel").getByText("Raw tool output").first().click();
    await page.getByRole("tabpanel").evaluate((n) => n.scrollTo({ top: 520, behavior: "smooth" }));
    mark("trace_routes: BUS-7 and BUS-9 on S1, BUS-2 not on S1");
    await page.waitForTimeout(5000);
    await page.getByRole("tabpanel").evaluate((n) => n.scrollTo({ top: 1100, behavior: "smooth" }));
    mark("counterfactual at half the fitted density");
    await page.waitForTimeout(5000);
  },
});

await clip("04_corridor", "Corridor intelligence: conflict, failure, stale evidence, inspection optimiser", {
  prepare: async ({ page }) => {
    await dispatch(page);
    await page.getByRole("tab", { name: /Corridor/ }).click();
    await page.waitForTimeout(2500);
  },
  run: async ({ page, mark }) => {
    mark("five cameras, four roads, three flagged");
    await page.waitForTimeout(5000);
    await page.getByRole("button", { name: /S1 Canal approach/ }).click();
    mark("S1 conflict: CAM-01 poor and sustained, CAM-02 clear");
    await page.waitForTimeout(6000);
    await page.getByRole("tabpanel").evaluate((n) => n.scrollTo({ top: 420, behavior: "smooth" }));
    mark("S2 warning then blind, S4 stale evidence");
    await page.waitForTimeout(5000);
    await page.getByRole("tabpanel").evaluate((n) => n.scrollTo({ top: 980, behavior: "smooth" }));
    await page.waitForTimeout(2000);
    const slider = page.getByRole("slider", { name: /inspection slots/i });
    await slider.fill("1");
    mark("budget 1: inspect S1, 2 buses, 3 pickups cleared");
    await page.waitForTimeout(5000);
    await slider.fill("2");
    mark("budget 2: S1 and S4, 3 buses, 4 pickups cleared");
    await page.waitForTimeout(5500);
    await page.getByRole("tabpanel").evaluate((n) => n.scrollTo({ top: 0, behavior: "smooth" }));
    await page.waitForTimeout(1500);
    await page.getByRole("checkbox").check();
    mark("CAM-02 agrees: conflict becomes several cameras alerting");
    await page.waitForTimeout(6000);
  },
});

await clip("05_approval_parent", "Human approval and bilingual parent preview", {
  prepare: async ({ page }) => {
    await dispatch(page);
    await sim(page, "Dense fog");
    await page.waitForTimeout(2500);
  },
  run: async ({ page, mark }) => {
    mark("two departures flagged for review");
    await page.waitForTimeout(3500);
    await page.getByRole("button", { name: /Review 2 departures/ }).first().click();
    mark("incident drawer: evidence, affected buses, pickup times");
    await page.waitForTimeout(6000);
    await page.getByRole("radio", { name: "10m" }).click();
    mark("dispatcher selects a 10-minute delay");
    await page.waitForTimeout(3500);
    await page.getByRole("button", { name: /Approve 10-minute/ }).click();
    mark("approved: preview-only, nothing sent");
    await page.waitForTimeout(5000);
    await page.getByRole("button", { name: /Open parent preview/ }).click();
    mark("parent phone, English");
    await page.waitForTimeout(4000);
    await page.getByRole("radio", { name: "हिं" }).first().click();
    mark("parent phone, Hindi, marked not delivered");
    await page.waitForTimeout(6000);
  },
});

await clip("06_fault_timeline", "Responsible AI: camera fault and temporal analysis", {
  prepare: async ({ page }) => {
    await dispatch(page);
    await sim(page, "Dense fog");
    await page.waitForTimeout(2500);
  },
  run: async ({ page, mark }) => {
    mark("dense fog, poor visibility, review requested");
    await page.waitForTimeout(3500);
    await sim(page, "Camera obstruction");
    mark("lens covered: no reading, not a clear road");
    await page.waitForTimeout(5000);
    mark("earlier warning held, approval disabled");
    await page.waitForTimeout(4000);
    await page.getByRole("tab", { name: /Timeline/ }).click();
    await page.waitForTimeout(2000);
    await page.getByRole("button", { name: "Contract example" }).click();
    await page.waitForTimeout(2500);
    mark("contract example sequence loaded");
    const s = page.getByRole("slider", { name: "Timeline sample" });
    for (const [i, label] of [["1", "first signal"], ["2", "sustained"], ["3", "verify camera, evidence gap"], ["4", "recovering, warning still latched"], ["6", "monitor, warning cleared"]]) {
      await s.fill(i);
      await page.waitForTimeout(2600);
      mark(label);
    }
    await page.waitForTimeout(3000);
  },
});

await clip("07_evidence", "Scientific validation: measured synthetic benchmark", {
  prepare: async ({ page }) => {
    await dispatch(page);
    await page.getByRole("tab", { name: /Evidence/ }).click();
    await page.waitForTimeout(2500);
  },
  run: async ({ page, mark }) => {
    mark("278 scored frames, 24 raw errors, 8 after correction (66.7% fewer)");
    await page.waitForTimeout(6000);
    await page.getByRole("tabpanel").evaluate((n) => n.scrollTo({ top: 430, behavior: "smooth" }));
    mark("errors at each camera gain, raw against corrected");
    await page.waitForTimeout(5500);
    await page.getByRole("tabpanel").evaluate((n) => n.scrollTo({ top: 950, behavior: "smooth" }));
    mark("camera perturbation stress table");
    await page.waitForTimeout(5500);
    await page.getByRole("tabpanel").evaluate((n) => n.scrollTo({ top: 1560, behavior: "smooth" }));
    mark("confusion matrices and the synthetic-only limitation");
    await page.waitForTimeout(6000);
  },
});

await clip("08_aws_proof", "AWS verification, local emulation: SAM build, Lambda handler, Powertools logs and EMF metrics", {
  prepare: async ({ page }) => {
    await page.goto(`${BASE}/_awsterm.html`);
    await page.waitForTimeout(1200);
  },
  run: async ({ page, mark }) => {
    mark("sam validate --lint: valid SAM template");
    await page.waitForTimeout(9000);
    mark("aws_check.py: Powertools JSON logs and CloudWatch EMF metrics");
    await page.waitForTimeout(11000);
    mark("PASS: review, conditional approval, private audio, retry, conflict, covered lens");
    await page.waitForTimeout(6000);
    mark("sam build succeeded; 21 backend tests OK");
    await page.waitForTimeout(8000);
  },
});

await clip("09_end", "Hero view: network, cameras and team", {
  prepare: async ({ page }) => {
    await dispatch(page);
    await page.waitForTimeout(1500);
    await page.getByRole("tab", { name: /Corridor/ }).click();
    await page.waitForTimeout(2000);
  },
  run: async ({ page, mark }) => {
    mark("MargDrishti, Arctic_FROGs, full corridor on the map");
    await page.waitForTimeout(9000);
  },
});
execFileSync("sh", ["-c", `cat > ${OUT}/manifest.json <<'J'\n${JSON.stringify(manifest, null, 2)}\nJ`]);
console.log("\nmanifest written to", join(OUT, "manifest.json"));
