from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(viewport={"width":1280,"height":960})
    page.goto(Path("DRISHTI.html").resolve().as_uri())
    expect(page.locator("#status")).to_have_text("RED")
    page.locator("#depth").click()
    expect(page.locator("#depth")).to_have_attribute("aria-pressed","true")
    page.locator("#depth").click()
    page.screenshot(path="lab.png",full_page=True)
    page.locator("#review").click()
    expect(page.locator("#notice")).to_contain_text("15 minutes")
    page.get_by_role("button",name="Lens covered").click()
    expect(page.locator("#status")).to_have_text("UNKNOWN")
    expect(page.locator("#review")).to_be_disabled()
    page.get_by_role("button",name="Clear",exact=True).click()
    expect(page.locator("#status")).to_have_text("GREEN")
    expect(page.locator("#planner")).to_contain_text("Browser inference")
    slider=page.locator("#density")
    slider.press("Home")
    expect(page.locator("#status")).to_have_text("GREEN")
    for _ in range(4):
        slider.press("PageUp")
    expect(page.locator("#status")).to_have_text("AMBER")
    slider.press("End")
    expect(page.locator("#status")).to_have_text("RED")
    page.get_by_role("button",name="Blur",exact=True).click()
    expect(page.locator("#status")).to_have_text("UNKNOWN")
    page.get_by_role("button",name="Stale",exact=True).click()
    expect(page.locator("#status")).to_have_text("UNKNOWN")
    page.get_by_role("button",name="Partial cover").click()
    expect(page.locator("#impact")).to_contain_text("saturated")
    expect(page.locator("#review")).to_be_disabled()
    browser.close()


