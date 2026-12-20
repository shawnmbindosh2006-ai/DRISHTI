import { chromium } from "@playwright/test";
const b = await chromium.launch({ channel: "chrome", args: ["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto("http://127.0.0.1:5173/#/dispatch"); await p.waitForTimeout(5500);
await p.getByRole("button",{name:"Toggle perspective"}).click(); await p.waitForTimeout(1500);
await p.screenshot({path:"/tmp/flat.png"});
await b.close();
