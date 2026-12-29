from pathlib import Path
from playwright.sync_api import sync_playwright
import json

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page()
    network, errors = [], []
    page.on("request", lambda r: network.append(r.url))
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(Path("index.html").resolve().as_uri())
    assert page.locator("article").count() == 5
    page.get_by_text("Intentional", exact=True).first.click()
    page.click("#filter")
    assert page.locator("article:visible").count() == 4
    with page.expect_download() as result:
        page.click("#export")
    assert json.loads(result.value.path().read_text())["changes"][0]["decision"] == "Intentional"
    page.fill("#a", "<img src=x> $20")
    assert page.is_hidden("#review")
    page.fill("#b", "<img src=x> $50")
    page.click("#run")
    assert page.locator("img").count() == 0
    for width in [375, 1366]:
        page.set_viewport_size({"width":width, "height":800})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert all(url.startswith("file:") for url in network) and not errors
    browser.close()
