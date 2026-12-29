# OOXML Web Preview

Open Word (.docx), Excel (.xlsx) and PowerPoint (.pptx) files from the
Explorer in a read-only VS Code for the Web editor tab. This extension
uses the published [OOXML viewer](https://github.com/yukiyokotani/office-open-xml-viewer)
and shares its rendering code with the Chrome extension in this repository.

## Use on github.dev

Marketplace publication is pending. A repository checkout or Chrome
extension installation does not install a VS Code Web extension.

Once published, open a repository on [github.dev](https://github.dev/),
select **Extensions**, search for **OOXML Web Preview**, confirm the
publisher, and install it. Open a document in **Explorer**. If another
viewer handles that file type, right-click the file, choose **Open With…**
and select **OOXML Word Preview**, **OOXML Excel Preview** or
**OOXML PowerPoint Preview**.

Use the arrows to move between pages or slides. Select a tab at the bottom
of a workbook to switch sheets. The toolbar also supports zoom and fit to
width. Close and reopen the tab to reload the file.

## Privacy and limitations

VS Code reads the selected file through the workspace file system using
your existing repository access. The extension runs the packaged renderer,
workers and WebAssembly parsers in the browser. It does not request a token,
call GitHub APIs directly, upload documents, store previews or write files.
Document links are inactive. The viewer retains its default resource limits.
Large files still require memory for the full file and rendered content.
Encrypted or damaged files may fail to open. Layout depends on local fonts.

## Build and test

Run these commands from the repository root using Node.js 24 and the
pnpm version pinned in package.json.

```sh
pnpm install --frozen-lockfile
pnpm build:web
pnpm package:web
```

`build:web` writes the extension host and webview to `vscode/dist/`.
`package:web` includes that build step and produces `ooxml-web-preview.vsix`.
The **Verify extension** workflow also provides the tested VSIX in the
**ooxml-web-preview** artifact. Neither command publishes anything.

For an interactive local test, put synthetic documents in a folder named
`samples` and run this command from the repository root. Open the printed
localhost URL in Chrome.

```sh
pnpm exec vscode-test-web --quality stable --browser none --extensionDevelopmentPath=./vscode ./samples
```

For the automated test, use Python 3.12 in a virtual environment after
packaging the extension.

```sh
pip install -r tests/requirements.txt
python -m playwright install chromium
pnpm e2e:web
```

The test extracts the VSIX, starts a loopback VS Code Web host and opens
generated documents from its virtual Explorer in Chromium. The host tool
downloads the stable VS Code build. Set `VSCODE_WEB_COMMIT` to pin a build
and `CHROME_PATH` to select a browser binary. The browser test blocks
non-local requests.

## Distribution and verification

For distribution through the [Visual Studio Marketplace](https://marketplace.visualstudio.com/),
a maintainer needs publishing rights for a Marketplace publisher. Confirm
that the `publisher` in the extension manifest matches the publisher ID
before packaging. Follow the [publishing guide](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)
to upload the VSIX or authenticate the publishing CLI. Keep publishing
credentials out of the extension and repository. The browser entry point
and virtual workspace support allow the web host to run the extension.
See the [web extension guide](https://code.visualstudio.com/api/extension-guides/web-extensions).

| Environment | Verification |
| --- | --- |
| Local VS Code Web host | The browser suite exercises rendering, navigation, zoom, error messages and worker cleanup using the packaged extension. |
| Hosted github.dev | Pending Marketplace distribution and a live test. The local suite does not establish that installation and asset loading work on the hosted service. |

For a live check, install the published extension on github.dev and open a
repository with synthetic files. From Explorer, advance and return in a
two-page DOCX, switch between two XLSX worksheets, and advance and return
in a two-slide PPTX. Try a damaged file, then close the tabs. Confirm that
no edits appear in Source Control. Record the extension version, browser,
date and results separately from local results.
