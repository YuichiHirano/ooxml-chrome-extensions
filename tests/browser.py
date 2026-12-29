"""Exercise the built extension with synthetic documents in an isolated profile."""
import filecmp
import gzip
import json
import os
import shutil
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from docx import Document
from openpyxl import Workbook
from PIL import Image
from playwright.sync_api import sync_playwright, expect
from pptx import Presentation

ROOT = Path(__file__).resolve().parents[1]
TEXT = "Tokyo \u6771\u4eac"


def examples(folder):
    doc = Document()
    doc.add_heading(TEXT, 0)
    doc.add_page_break()
    doc.add_heading("Second page", 1)
    doc.save(folder / "demo.docx")

    book = Workbook()
    book.active.title = "Main"
    book.active.column_dimensions["A"].width = 30
    book.active["A1"] = TEXT
    book.create_sheet("Details")["A1"] = "Second sheet"
    book.save(folder / "demo.xlsx")

    deck = Presentation()
    for title in (TEXT, "Second slide"):
        deck.slides.add_slide(deck.slide_layouts[0]).shapes.title.text = title
    deck.save(folder / "demo.pptx")


def check_ink(page):
    # Retry while the render worker paints the first visible surface.
    for _ in range(40):
        image = Image.open(BytesIO(page.locator("main").screenshot())).convert("L")
        hist = image.histogram()
        if sum(hist[:125]) > 200 and sum(hist[245:]) > 10000:
            return
        page.wait_for_timeout(150)
    raise AssertionError("No visible document content")


def check(ctx, folder):
    extension = ctx.browser.new_browser_cdp_session().send(
        "Extensions.loadUnpacked", {"path": str(ROOT / "dist")}
    )["id"]
    page = ctx.pages[0]
    page.set_default_timeout(8000)
    errors, network, workers = [], [], []
    page.on("pageerror", lambda error: (print(error), errors.append(str(error))))
    page.on("console", lambda msg: print(msg.type, msg.text[:250]) if msg.type == "error" else None)
    page.on("worker", lambda worker: workers.append(worker.url))
    ctx.on("request", lambda r: network.append(r.url) if r.url.startswith(("http:", "https:")) else None)
    ctx.set_offline(True)
    page.goto(f"chrome-extension://{extension}/viewer.html")
    if os.environ.get("SCREENSHOTS"):
        page.screenshot(path=Path(os.environ["SCREENSHOTS"]) / "start.png")
    picker = page.locator("input[type=file]")
    picker.set_input_files({"name": "corrupt.docx", "mimeType": "application/octet-stream", "buffer": b"bad"})
    expect(page.get_by_role("status")).to_contain_text("Cannot open")
    for kind in ("docx", "xlsx", "pptx"):
        workers.clear()
        page.locator("input[type=file]").set_input_files(folder / f"demo.{kind}")
        expect(page.locator("main")).to_have_attribute("data-format", kind, timeout=15000)
        page.locator("main canvas").first.wait_for()
        check_ink(page)
        if os.environ.get("SCREENSHOTS"):
            page.screenshot(path=Path(os.environ["SCREENSHOTS"]) / f"{kind}.png")
        assert workers, "Expected a worker for the first load of each format"
        assert page.workers, "Expected an active document worker"
        scale = page.locator("#scale")
        initial = scale.inner_text()
        page.locator("#minus").click()
        expect(scale).not_to_have_text(initial)
        page.locator("#scale").click()
        expect(scale).to_have_text("100%")
        page.locator("#width").click()
        if kind != "xlsx":
            page.locator("#next").click()
            expect(page.locator("#page")).to_have_value("2")
            page.locator("#prev").click()
            expect(page.locator("#page")).to_have_value("1")
        if kind == "docx":
            page.locator("#fullscreen").click()
            page.wait_for_function("!!document.fullscreenElement")
            page.locator("#fullscreen").click()
            page.wait_for_function("!document.fullscreenElement")
            page.set_viewport_size({"width": 540, "height": 680})
            page.locator("#fit").click()
            page.set_viewport_size({"width": 1280, "height": 720})
        page.keyboard.press("Control+f")
        query = page.locator("#search input")
        query.fill(TEXT)
        query.press("Enter")
        expect(page.locator("#search span")).to_have_text("1 / 1")
        query.fill("o")
        query.press("Enter")
        expect(page.locator("#search span")).to_have_text("1 / 3")
        query.press("Enter")
        expect(page.locator("#search span")).to_have_text("2 / 3")
        query.press("Shift+Enter")
        expect(page.locator("#search span")).to_have_text("1 / 3")
        query.press("Escape")
        expect(query).not_to_be_visible()
        if kind != "xlsx":
            page.locator("#thumbs").click()
            page.locator("aside canvas").nth(1).wait_for()
            page.locator("aside button").nth(1).click()
            expect(page.locator("#page")).to_have_value("2")
            page.keyboard.press("PageUp")
            expect(page.locator("#page")).to_have_value("1")
            page.locator("#thumbs").click()
        if kind == "xlsx":
            page.get_by_text("Details", exact=True).click()
        print(kind, "rendered offline", len(page.workers), "workers")
    page.evaluate("""async bytes => {
        const data = new DataTransfer()
        data.items.add(new File([new Uint8Array(bytes)], "dropped.pptx"))
        document.dispatchEvent(new DragEvent("drop", {dataTransfer: data}))
    }""", list((folder / "demo.pptx").read_bytes()))
    expect(page.locator("#filename")).to_have_text("dropped.pptx")
    # Increase the on-disk size without making the rendered document complex.
    large = folder / "large.docx"
    shutil.copyfile(folder / "demo.docx", large)
    with ZipFile(large, "a") as archive, archive.open("customXml/extra.xml", "w") as part:
        part.write(b"<extra>")
        block = b" " * (1024 * 1024)
        for _ in range(65):
            part.write(block)
        part.write(b"</extra>")
    assert large.stat().st_size > 64 * 1024 * 1024
    picker.set_input_files(large)
    expect(page.locator("#filename")).to_have_text("large.docx", timeout=30000)
    check_ink(page)
    print("Local DOCX over 64 MiB rendered offline")
    assert not errors, errors
    assert not network, network
    ctx.set_offline(False)
    check_links(ctx, folder, extension)


def menu_open(ctx, extension, url):
    # Headless Chrome has no native context menu. Dispatch its extension event.
    worker = next(w for w in ctx.service_workers if extension in w.url)
    with ctx.expect_page(timeout=8000) as opened:
        worker.evaluate("""url => chrome.contextMenus.onClicked.dispatch({
          menuItemId: 'open-ooxml', linkUrl: url
        })""", url)
    page = opened.value
    page.set_default_timeout(8000)
    return page


def check_links(ctx, folder, extension):
    origin = "https://files.example"
    url = origin + "/report.docx?key=private"
    page = menu_open(ctx, extension, url)
    expect(page.locator("#source")).to_be_visible()
    assert "private" not in page.url
    page.locator("#cancel").click()
    expect(page.locator("#source")).not_to_be_visible()
    page.close()

    # A second temporary build pre-grants the fixture host only. No real network.
    fixture = folder / "permitted"
    shutil.copytree(ROOT / "dist", fixture)
    manifest = fixture / "manifest.json"
    config = json.loads(manifest.read_text())
    config["host_permissions"] = [origin + "/*"]
    manifest.write_text(json.dumps(config))
    granted = ctx.browser.new_browser_cdp_session().send(
        "Extensions.loadUnpacked", {"path": str(fixture)}
    )["id"]
    if not any(granted in w.url for w in ctx.service_workers):
        ctx.wait_for_event("serviceworker", predicate=lambda w: granted in w.url, timeout=8000)

    requests = []

    large = origin + "/large.docx"

    # Keep the large fixture compact on Playwright's control channel. Inflate
    # it at the fetch boundary to test a real 65 MiB response stream.
    with (folder / "large.docx").open("rb") as source, gzip.open(folder / "fixture.gz", "wb") as out:
        shutil.copyfileobj(source, out)
    ctx.add_init_script("""
      const originalFetch = window.fetch
      window.fetch = async (...args) => {
        const response = await originalFetch(...args)
        if (response.url !== 'https://files.example/large.docx') return response
        return new Response(response.body.pipeThrough(new DecompressionStream('gzip')), {
          headers: { 'Content-Length': response.headers.get('X-Fixture-Size') }
        })
      }
    """)

    def respond(route):
        requests.append(route.request.url)
        assert "cookie" not in route.request.headers
        if route.request.url == url:
            route.fulfill(path=folder / "demo.docx")
        elif route.request.url == large:
            route.fulfill(path=folder / "fixture.gz", headers={
                "X-Fixture-Size": str((folder / "large.docx").stat().st_size),
            })
        else:
            route.fulfill(status=403)

    ctx.route(origin + "/**", respond)
    page = menu_open(ctx, granted, url)
    expect(page.locator("main")).to_have_attribute("data-format", "docx", timeout=15000)
    assert "private" not in page.url
    page.close()
    blocked = origin + "/blocked.xlsx"
    page = menu_open(ctx, granted, blocked)
    expect(page.locator("#status")).to_contain_text("Cannot download")
    assert requests == [url, blocked], requests
    print("Context menu, access cancellation, HTTPS document and 403 OK")
    check_auto(ctx, page, origin, url, requests)
    for action in ("cancel", "download", "preview"):
        before = len(requests)
        tab = menu_open(ctx, granted, large)
        expect(tab.locator("#source p")).to_contain_text("64 MiB", timeout=30000)
        expect(tab.locator("main")).to_be_hidden()
        if action == "preview" and os.environ.get("SCREENSHOTS"):
            tab.screenshot(path=Path(os.environ["SCREENSHOTS"]) / "large-web.png")
        if action == "download":
            with tab.expect_download(timeout=30000) as saved:
                tab.locator("#download").click()
            assert saved.value.suggested_filename == "large.docx"
            assert filecmp.cmp(saved.value.path(), folder / "large.docx", shallow=False)
            expect(tab.locator("main")).to_be_hidden()
        elif action == "preview":
            tab.locator("#preview").click()
            expect(tab.locator("#filename")).to_have_text("large.docx", timeout=30000)
            check_ink(tab)
        else:
            tab.keyboard.press("Escape")
            expect(tab.locator("#source")).to_be_hidden()
            expect(tab.locator("#start")).to_be_visible()
        assert requests[before:] == [large]
        tab.close()
        print("Large web document:", action, "OK")


def check_auto(ctx, settings, origin, url, requests):
    # Observe defaultPrevented after the extension's document_start listener.
    # Cancel any remaining navigation so no test link leaves this fixture.
    html = """
      <a href="/report.docx?key=private" id="file">Open</a>
      <a href="/report.docx" download id="download">Download</a>
      <a href="/blocked.xlsx" id="blocked">Denied</a>
      <a href="/other" id="normal">Other</a>
      <a href="https://other.example/report.docx" id="other">External</a>
      <script>
        window.addEventListener("click", e => {
          window.intercepted = e.defaultPrevented
          e.preventDefault()
        })
      </script>
    """
    ctx.route(origin + "/index", lambda route: route.fulfill(content_type="text/html", body=html))
    site = ctx.new_page()
    site.goto(origin + "/index")
    site.click("#file")
    assert site.evaluate("window.intercepted === false")
    settings.locator("#sites").click()
    settings.locator("#site").fill(origin)
    settings.get_by_text("Enable for site").click()
    expect(settings.locator("#feedback")).to_contain_text("Enabled")
    site.reload()
    for target in ("#normal", "#other", "#download"):
        site.click(target)
        assert site.evaluate("window.intercepted === false")
    site.click("#file", modifiers=["Shift"])
    assert site.evaluate("window.intercepted === false")
    with ctx.expect_page(timeout=8000) as opened:
        site.click("#file")
    preview = opened.value
    expect(preview.locator("main")).to_have_attribute("data-format", "docx", timeout=15000)
    assert requests[-1] == url
    preview.close()
    before = len(requests)
    with ctx.expect_page(timeout=8000) as denied:
        site.click("#blocked")
    expect(denied.value.locator("#status")).to_contain_text("Cannot download")
    assert requests[before:] == [origin + "/blocked.xlsx"]
    denied.value.close()
    settings.get_by_text("Turn off").click()
    expect(settings.locator("#settings li")).to_have_count(0)
    site.click("#file")
    assert site.evaluate("window.intercepted === false")
    site.reload()
    site.click("#file")
    assert site.evaluate("window.intercepted === false")
    print("Opt-in, normal links, direct preview and disabling OK")


with TemporaryDirectory() as temp, sync_playwright() as pw:
    folder = Path(temp)
    examples(folder)
    context = pw.chromium.launch_persistent_context(
        folder / "profile", channel="chromium", headless=True,
        executable_path=os.environ.get("CHROME_PATH"),
        ignore_default_args=["--disable-extensions"],
        args=["--enable-unsafe-extension-debugging"],
    )
    try:
        print("Chrome", context.browser.version)
        check(context, folder)
    finally:
        context.close()
