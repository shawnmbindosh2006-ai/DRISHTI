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
    browser.close()

