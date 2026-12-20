// Rebuild the documentation screenshots from the current production bundle.
// Run after npm run build: node scripts/record_screenshots.mjs
import { chromium } from "@playwright/test";
import { preview } from "vite";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const server = await preview({ preview: { host: "127.0.0.1", port: 4183, strictPort: true } });
const out = new URL("../docs/screenshots/", import.meta.url);
await mkdir(out, { recursive: true });
const base = "http://127.0.0.1:4183";
let browser;
try {
  browser = await chromium.launch({ channel: process.env.PW_CHANNEL || "chrome", args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const shot = async (name, marker) => {
    if (marker) await marker.waitFor({ state: "visible" });
    await page.screenshot({ path: fileURLToPath(new URL(name, out)), animations: "disabled" });
  };
  await page.goto(`${base}/#/dispatch`);
  await page.getByText("No departure review requested.").waitFor();
  await page.getByText("Loading map…").waitFor({ state: "hidden" });
  await shot("01-clear.png");
  await page.getByRole("button", { name: "Dense fog" }).first().click();
  await shot("02-dense-fog.png", page.getByRole("button", { name: /Review 2 departures/ }).first());
  await page.getByRole("tab", { name: "Investigation" }).click();
  await shot("03-investigation.png", page.getByRole("tab", { name: "Investigation", selected: true }));
  await page.getByRole("button", { name: /Review 2 departures/ }).first().click();
  await page.getByRole("radio", { name: "10m" }).click();
  await shot("04-approval.png", page.getByRole("button", { name: /Approve 10-minute delay preview/ }));
  await page.getByRole("button", { name: /Approve 10-minute delay preview/ }).click();
  await page.getByRole("button", { name: /Open parent preview/ }).click();
  await shot("05-parent.png", page.getByText(/not delivered/).first());
  await page.goto(`${base}/#/dispatch`);
  await page.reload();
  await page.getByRole("button", { name: "Dense fog" }).first().click();
  await page.getByRole("button", { name: /Review 2 departures/ }).first().waitFor();
  await page.getByRole("button", { name: "Camera obstruction" }).first().click();
  await shot("06-obstruction.png", page.getByText(/Warning held from/));
  await page.getByRole("tab", { name: "Timeline" }).click();
  await page.getByRole("button", { name: "Contract example" }).click();
  await shot("07-timeline.png", page.getByRole("slider", { name: "Timeline sample" }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/#/`);
  await page.reload();
  await shot("08-mobile.png", page.getByRole("heading", { name: /Camera ahead/ }).first());
  await page.close();
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
