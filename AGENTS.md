# Agent instructions

These instructions apply throughout this repository. Read the
[contribution guide](CONTRIBUTING.md) and [security policy](SECURITY.md)
before making changes.

## Language

Use English for all repository content and GitHub communication you create,
including branch names, commit messages, pull requests, issues, discussions,
reviews, code comments, documentation, templates, changelogs, and release notes.
In private conversations, use the user's preferred language.

## Working on changes

- Inspect the working tree first. Preserve unrelated edits and keep each
  change focused. Update affected documentation in the same pull request.
- Keep document viewing read-only. When investigating a rendering bug,
  reproduce it in the viewer alone where possible. Check the relevant OOXML
  specification before adding format-specific behavior. Avoid workarounds
  tailored to a single file.
- Explain any new Chrome permission, host access, network request, or stored
  data. Follow the [security guidelines](SECURITY.md#extension-safeguards).
- Keep private documents, local paths, browser profiles, signing keys, and
  generated builds out of commits and GitHub discussions.

## Verification and review

- For a bug fix, reproduce the failure and add a focused regression test
  where feasible. Run the narrowest relevant checks first.
- For extension changes, load the unpacked build in a clean Chrome profile
  and exercise the changed behavior. Report what passed, failed, or could
  not be checked and why.
- For documentation changes, verify links, commands, and claims against the
  current repository.
- Review the diff before committing. Respect any request for pre-commit
  review. Never push directly to main or a release branch.
