import { expect, test } from "@playwright/test";

// All tests run in SAMPLE mode: outputs recorded from the real backend.

test("opens straight into the command centre with simulation labels", async ({ page }) => {
  await page.goto("/#/dispatch");
  await expect(page.getByText("CURRENT DECISION · CAM-01", { exact: false })).toBeVisible();
  await expect(page.getByText("No departure review requested.")).toBeVisible();
  await expect(page.getByText("SYNTHETIC SCENE")).toBeVisible();
});

test("dense fog flags BUS-7 and BUS-9 but never BUS-2", async ({ page }) => {
  await page.goto("/#/dispatch");
  await page.getByRole("button", { name: "Dense fog" }).first().click();
  await expect(page.getByRole("button", { name: /Review 2 departures/ }).first()).toBeVisible();
  const bus2 = page.locator("li", { hasText: "BUS-2" }).first();
  await expect(bus2).toContainText("NOT FLAGGED");
  await expect(page.locator("li", { hasText: "BUS-7" }).first()).toContainText("EXPOSED");
});

test("dispatcher approval returns a preview-only bilingual message", async ({ page }) => {
  await page.goto("/#/dispatch");
  await page.getByRole("button", { name: "Dense fog" }).first().click();
  await page.getByRole("button", { name: /Review 2 departures/ }).first().click();
  await page.getByRole("radio", { name: "10m" }).click();
  await page.getByRole("button", { name: /Approve 10-minute delay preview/ }).click();
  await expect(page.getByText("Pickup delayed by 10 minutes.")).toBeVisible();
  await expect(page.getByText("स्कूल बस 10 मिनट देर से आएगी।")).toBeVisible();
  await expect(page.getByText(/nothing was sent to parents/)).toBeVisible();
  await page.getByRole("button", { name: /Open parent preview/ }).click();
  await expect(page.getByText(/not delivered/).first()).toBeVisible();
});

test("camera obstruction abstains, disables approval and holds the earlier warning", async ({ page }) => {
  await page.goto("/#/dispatch");
  await page.getByRole("button", { name: "Dense fog" }).first().click();
  await expect(page.getByRole("button", { name: /Review 2 departures/ }).first()).toBeVisible();
  await page.getByRole("button", { name: "Camera obstruction" }).first().click();
  await expect(page.getByText("Approval disabled until evidence is restored")).toBeVisible();
  await expect(page.getByText(/Warning held from/)).toBeVisible();
});

test("timeline shows the backend's phases for the contract example", async ({ page }) => {
  await page.goto("/#/dispatch");
  await page.getByRole("tab", { name: /Timeline/ }).click();
  await page.getByRole("button", { name: "Contract example" }).click();
  const slider = page.getByRole("slider", { name: "Timeline sample" });
  const expected = ["MONITOR", "FIRST SIGNAL", "SUSTAINED", "VERIFY CAMERA", "RECOVERING", "RECOVERING", "MONITOR"];
  for (let i = 0; i < expected.length; i++) {
    await slider.fill(String(i));
    await expect(page.getByText(expected[i], { exact: true }).first()).toBeVisible();
  }
});

test("parent route renders standalone in Hindi", async ({ page }) => {
  await page.goto("/#/parent");
  await page.getByRole("radio", { name: "हिं" }).click();
  await expect(page.getByText("स्कूल बस").first()).toBeVisible();
  await expect(page.getByText("स्कूल से कोई बदलाव नहीं")).toBeVisible();
});

test.describe("road view", () => {
  test("opens on the traveller view and warns in plain words", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Camera ahead sees clearly" })).toBeVisible();
    await page.getByRole("button", { name: "Demo controls" }).click();
    await page.getByRole("button", { name: "Dense fog" }).click();
    await expect(page.getByRole("heading", { name: "Thick fog ahead" })).toBeVisible();
    await expect(page.getByText("Slow down", { exact: true })).toBeVisible();
  });

  test("walk mode shows the child's bus and Hindi works", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("radio", { name: /Walk/ }).click();
    await expect(page.getByText(/Aarav's bus/)).toBeVisible();
    await page.getByRole("radio", { name: "हिं" }).first().click();
    await expect(page.getByRole("heading", { name: "आगे कैमरे में साफ़ दिख रहा है" })).toBeVisible();
  });

  test("blocked camera says it can't see, never clear", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Demo controls" }).click();
    await page.getByRole("button", { name: "Camera obstruction" }).click();
    await expect(page.getByRole("heading", { name: "Camera ahead can't see" })).toBeVisible();
  });

  test("Why? explains the evidence", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Why\?/ }).click();
    await expect(page.getByText("How MargDrishti knows")).toBeVisible();
  });
});

test.describe("corridor intelligence", () => {
  test("shows conflicting cameras and never calls a gap clear", async ({ page }) => {
    await page.goto("/#/dispatch");
    await page.getByRole("tab", { name: /Corridor/ }).click();
    const panel = page.getByRole("tabpanel");
    await expect(panel.getByText("Cameras disagree", { exact: true })).toBeVisible();
    await expect(panel.getByText("No usable evidence", { exact: true })).toBeVisible();
    await expect(panel.getByText(/This is not a clear reading/)).toBeVisible();
  });

  test("an extra inspection slot covers more buses", async ({ page }) => {
    await page.goto("/#/dispatch");
    await page.getByRole("tab", { name: /Corridor/ }).click();
    const panel = page.getByRole("tabpanel");
    await expect(panel.getByText(/inspect first/)).toBeVisible();
    await expect(panel.getByText(/would add BUS-2/)).toBeVisible();
  });

  test("agreeing cameras change the segment state", async ({ page }) => {
    await page.goto("/#/dispatch");
    await page.getByRole("tab", { name: /Corridor/ }).click();
    await page.getByRole("checkbox").check();
    await expect(page.getByRole("tabpanel").getByText("Several cameras alerting")).toBeVisible();
  });
});

test.describe("measured evidence", () => {
  test("reports the exposure ablation from the repository files", async ({ page }) => {
    await page.goto("/#/dispatch");
    await page.getByRole("tab", { name: /Evidence/ }).click();
    const panel = page.getByRole("tabpanel");
    await expect(panel.getByText("278", { exact: true })).toBeVisible();
    await expect(panel.getByText("24", { exact: true })).toBeVisible();
    await expect(panel.getByText("8", { exact: true })).toBeVisible();
    await expect(panel.getByText(/not metres of visibility and not road/)).toBeVisible();
  });
});
