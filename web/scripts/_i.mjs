import { chromium } from "@playwright/test";
const b = await chromium.launch({ channel: "chrome", args: ["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1440, height: 980 } });
const errs=[]; p.on("pageerror", e => errs.push(e.message));
await p.goto("http://127.0.0.1:5173/#/dispatch"); await p.waitForTimeout(5000);
await p.getByRole("button",{name:"Dense fog"}).click(); await p.waitForTimeout(1800);
await p.getByRole("tab",{name:/Investigation/}).click(); await p.waitForTimeout(2000);
await p.screenshot({path:"/tmp/i1.png", clip:{x:1020,y:48,width:420,height:930}});
console.log(errs); await b.close();
