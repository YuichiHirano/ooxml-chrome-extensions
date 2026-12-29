# OOXML Chrome Extensions

View Office Open XML documents in Chrome with the read-only
viewer powered by [office-open-xml-viewer](https://github.com/yukiyokotani/office-open-xml-viewer).

## Open a document

Choose a file or drop it onto the viewer tab. Open one DOCX, XLSX or PPTX
at a time. The extension sets no file size cap for local files. It reads
each file into memory without saving a copy. Available memory and the
[viewer's resource limits](https://github.com/yukiyokotani/office-open-xml-viewer/blob/5c2b335d23adc6b655337930214d30c4a446fed1/README.md#security--privacy)
still apply.
Encrypted documents are unsupported. Layout depends on installed fonts,
and some Office features may not render exactly. Embedded links are inactive.

Use the toolbar to zoom, reset to 100%, fit the width or page, and enter
fullscreen. Jump to a page or slide by number, or switch worksheets with
the tabs at the bottom of the workbook.

Use **Find** (Ctrl+F or Command+F) to search across pages, slides or sheets.
Press Enter for the next result, Shift+Enter for the previous result and
Escape to close search. Outside text fields, + and - zoom, and 0 resets
the scale. For DOCX and PPTX, use Page Up and Page Down to navigate or
select a preview in the thumbnail sidebar.

## Open a web link

Right-click an HTTPS link and choose **Open in OOXML Viewer**. The link path
must end in .docx, .xlsx or .pptx. The menu also appears on other HTTPS
links, which the viewer rejects before downloading.

The extension uses `contextMenus` to add the command. Chrome asks for optional
access to the file host the first time. This covers all HTTPS paths and ports
on that host. Revoke access in Chrome extension settings. No site access is
needed to open a local file.

Only use trusted sources. The file host receives the request, including any
query string. The viewer omits cookies and referrers, refuses redirects,
and allows 30 seconds of transfer time. It does not save source URLs or
upload files. For sign-in or redirected downloads, save the file yourself
and open it locally.

### Large web files

Files up to and including 64 MiB open without a size prompt. For larger
files the viewer pauses reading and asks what to do. If the server omits
or understates the size, the prompt appears when the response crosses
64 MiB. The time you spend deciding does not count toward the timeout.

- **Open anyway** continues reading and opens the document. This may use
  significant memory. The viewer's normal resource limits still apply.
- **Download** saves the file through Chrome without parsing it.
- **Cancel** or Escape stops the transfer.

Each choice applies only to the current request. The extension uses the
same response for opening and saving. Chrome may buffer data while the
prompt is visible.

## Open links automatically

Automatic opening is off by default. In a viewer tab, choose **Link settings**,
enter an exact site such as `https://files.example.com`, and choose
**Enable for site**. Approve the host in Chrome and reload existing site tabs.

The `scripting` permission registers a click listener only on sites you enable.
Chrome persists the registered host patterns. The extension keeps no list of
visited pages or opened documents. Choose **Turn off** to remove the listener
for a site. Chrome retains host access for the context menu until you revoke
it in the extension settings.

Only ordinary clicks on same-origin HTTPS document links in the top frame
open a new viewer tab. Links in frames, links targeting other windows,
download attributes, modified clicks, address-bar navigation and scripted
downloads keep their normal behavior. Use the context menu for links to
other hosts. Download failures appear in the viewer without a second request.

## Development

Use Node.js 24 and the pnpm version specified in package.json.

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

Enable developer mode at `chrome://extensions`, choose **Load unpacked**,
and select `dist/`. Click the extension icon to open a viewer tab.

For browser tests, install Python 3.12 and run these commands in a virtual environment.

```sh
pip install -r tests/requirements.txt
python -m playwright install chromium
pnpm e2e
```

Set `CHROME_PATH` to test another Chrome binary. The tests use an isolated
profile and synthetic files. The build bundles the viewer, its WASM parsers,
workers and license notices locally.

## Contributing

See the [contribution guide](CONTRIBUTING.md) for the review workflow.
Coding agents should start with [AGENTS.md](AGENTS.md).

Report suspected vulnerabilities privately through the
[security policy](SECURITY.md).

## License

[MIT](LICENSE)
