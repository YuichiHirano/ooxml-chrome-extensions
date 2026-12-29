# Contributing

## Reporting a problem

Report potential vulnerabilities [privately](SECURITY.md). For other bugs,
open an issue with the Chrome version, operating system, extension version
or commit, steps to reproduce, and expected and actual results.

For rendering problems, include the document format and the affected page,
sheet, or slide. If possible, describe whether the same problem occurs in
[office-open-xml-viewer](https://github.com/yukiyokotani/office-open-xml-viewer).
Share only minimal synthetic examples that you have permission to publish.
Check screenshots and document metadata for sensitive information.

## Submitting changes

1. Work on a topic branch based on main. Keep unrelated changes separate.
2. Add tests for changed behavior where feasible and update affected guides.
3. Run relevant checks and inspect the diff for private data or generated files.
4. Open a draft pull request using the [template](.github/pull_request_template.md).
   Explain the user impact, verification results, and any changes to permissions
   or document handling. Mark it ready when the change is ready for review.

Contributors are responsible for the correctness and licensing of their
submissions, including AI-assisted work. Contributions use the project's
[MIT license](LICENSE). Coding agents must follow [AGENTS.md](AGENTS.md).
