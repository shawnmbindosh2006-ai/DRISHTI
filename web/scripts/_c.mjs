import { chromium } from "@playwright/test";
const b = await chromium.launch({ channel: "chrome", args: ["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs=[]; p.on("pageerror", e => errs.push(e.message));
await p.goto("http://127.0.0.1:5173/#/dispatch"); await p.waitForTimeout(5500);
await p.getByRole("tab",{name:/Corridor/}).click(); await p.waitForTimeout(2500);
await p.screenshot({path:"/tmp/c1.png"});
console.log(errs); await b.close();
