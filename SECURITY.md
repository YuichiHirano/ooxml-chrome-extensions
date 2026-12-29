# Security policy

## Reporting a vulnerability

Please report suspected vulnerabilities privately through
[GitHub Private Vulnerability Reporting](https://github.com/YuichiHirano/ooxml-chrome-extensions/security/advisories/new).
Do not disclose vulnerabilities in public issues, pull requests, or discussions.

Include the following in your private report where possible.

- The affected extension version or commit, Chrome version, and operating system.
- Reproduction steps and the permissions needed to trigger the problem.
- The expected behavior, observed behavior, and potential impact.
- A minimal synthetic sample if needed. Remove personal data and secrets.

Allow time for investigation and coordination before public disclosure.
Ordinary rendering problems without security implications can go through
the [public bug reporting process](CONTRIBUTING.md#reporting-a-problem).

## Extension safeguards

Treat documents, web pages, and messages from content scripts as untrusted.
Apply these rules when implementing or reviewing extension features.

- Request only the Chrome permissions and host access needed for the feature.
  Validate the sender, requested action, and payload before a service worker
  performs a privileged operation.
- Keep document processing local by default. Do not upload files or expose
  document contents, filenames, passwords, or private URLs in logs or telemetry.
  External fonts and linked resources can reveal information about a document.
- Preserve viewer resource limits for compressed files and large worksheets.
  A worker can keep the UI responsive but does not bound memory use.
- Render document text with safe DOM APIs such as `textContent`. Validate
  link schemes before navigation and require a user action to open links.
  Never execute scripts or macros embedded in documents.
