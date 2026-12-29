# OOXML Chrome Extensions

This project aims to bring read-only viewing of Office Open XML documents
to Chrome using [office-open-xml-viewer](https://github.com/yukiyokotani/office-open-xml-viewer).

## Open a document

Choose a file or drop it onto the viewer tab. Open one DOCX, XLSX or PPTX
at a time, up to 64 MiB. Documents are read locally without saving a copy.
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
