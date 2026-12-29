"""Run the packaged web extension in a VS Code Web virtual workspace."""
import os
from contextlib import ExitStack
from pathlib import Path
from socket import create_connection, socket
from subprocess import Popen
from tempfile import TemporaryDirectory
from time import monotonic, sleep
from urllib.parse import urlparse
from zipfile import ZipFile

from playwright.sync_api import expect, sync_playwright

from browser import ROOT, check_ink, examples


def launch_host(port, extension, folder):
    command = [
        "node", "node_modules/@vscode/test-web/out/server/index.js",
        "--browser", "none", "--host", "localhost", "--port", str(port),
        "--quality", "stable", "--extensionDevelopmentPath", str(extension),
    ]
    if commit := os.environ.get("VSCODE_WEB_COMMIT"):
        command.extend(["--commit", commit])
    return Popen([*command, str(folder)], cwd=ROOT)


def wait_for_host(server, port):
    deadline = monotonic() + 120
    while monotonic() < deadline and server.poll() is None:
        try:
            with create_connection(("localhost", port), timeout=1):
                return
        except OSError:
            sleep(0.25)
    raise RuntimeError("VS Code Web failed to start")


def check(page, port):
    # Block outbound requests even if the workbench tries to access the gallery.
    def local_only(route):
        url = urlparse(route.request.url)
        host = url.hostname or ""
        if url.path == "/static/mount/denied.DOCX" and not url.query:
            # Keep the directory listing and metadata available to Explorer.
            route.fulfill(status=403)
        elif host == "localhost" or host.endswith(".localhost"):
            route.continue_()
        else:
            route.abort()

    page.context.route("**/*", local_only)
    page.set_default_timeout(25000)
    page.goto(f"http://localhost:{port}/", timeout=60000)
    preview = page.frame_locator("iframe.webview").frame_locator("iframe#active-frame")
    main = preview.locator("main")
    failures = {
        "corrupt.docx": "Cannot display",
        "empty.docx": "empty or unsupported",
        "denied.DOCX": "Cannot read",
    }
    for name in ("demo.docx", "demo.xlsx", "demo.pptx", *failures):
        print("Opening", name, flush=True)
        page.get_by_text(name, exact=True).first.dblclick(timeout=60000)
        main.wait_for()
        frame = main.element_handle().owner_frame()
        workers = []
        if name in failures:
            expect(preview.get_by_role("status")).to_contain_text(failures[name], timeout=20000)
            expect(preview.locator("nav")).to_be_hidden()
        else:
            kind = name.split(".")[1]
            expect(main).to_have_attribute("data-format", kind, timeout=30000)
            main.locator("canvas").first.wait_for()
            check_ink(frame)
            if os.environ.get("SCREENSHOTS"):
                page.screenshot(path=Path(os.environ["SCREENSHOTS"]) / f"web-{kind}.png")
            worker_origin = "blob:http://" + urlparse(frame.url).netloc + "/"
            workers = [w for w in page.workers if w.url.startswith(worker_origin)]
            assert workers, "Expected a render worker in the webview"
            scale = preview.locator("#scale")
            initial = scale.inner_text()
            preview.locator("#out").click()
            expect(scale).not_to_have_text(initial)
            preview.locator("#scale").click()
            expect(scale).to_have_text("100%")
            preview.locator("#fit").click()
            if kind == "xlsx":
                first = preview.get_by_text("Main", exact=True)
                details = preview.get_by_text("Details", exact=True)
                active = first.evaluate("el => getComputedStyle(el).fontWeight")
                expect(details).not_to_have_css("font-weight", active)
                details.click()
                expect(details).to_have_css("font-weight", active)
                expect(first).not_to_have_css("font-weight", active)
            else:
                position = preview.locator("#position")
                expect(position).to_have_text("1 / 2")
                preview.locator("#next").click()
                expect(position).to_have_text("2 / 2")
                preview.locator("#previous").click()
                expect(position).to_have_text("1 / 2")
        with ExitStack() as closing:
            closing.enter_context(page.expect_event("framedetached", predicate=lambda f: f == frame))
            for worker in workers:
                closing.enter_context(worker.expect_event("close"))
            page.locator('.tab.active [aria-label^="Close"]').click()
        expect(main).to_have_count(0)
        print(name, "OK", flush=True)


def run():
    with TemporaryDirectory() as temp, sync_playwright() as pw:
        root = Path(temp)
        folder = root / "fixtures"
        folder.mkdir()
        examples(folder)
        (folder / "corrupt.docx").write_bytes(b"bad")
        (folder / "empty.docx").touch()
        (folder / "denied.DOCX").touch()
        with ZipFile(ROOT / "ooxml-web-preview.vsix") as package:
            assert b"__web_extension" in package.read("extension.vsixmanifest")
            package.extractall(root)
        with socket() as s:
            s.bind(("localhost", 0))
            port = s.getsockname()[1]
        server = launch_host(port, root / "extension", folder)
        try:
            wait_for_host(server, port)
            browser = pw.chromium.launch(channel="chromium", executable_path=os.environ.get("CHROME_PATH"))
            print("Chromium", browser.version)
            page = browser.new_page()
            try:
                check(page, port)
            except Exception as error:
                print("::error::" + str(error).replace("\n", " ")[:600])
                raise
            finally:
                browser.close()
        finally:
            server.terminate()
            server.wait(timeout=10)


if __name__ == "__main__":
    run()
