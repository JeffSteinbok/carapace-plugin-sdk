# Agent instructions

- Never push directly to `main`, and never use admin/ruleset bypass. All changes go through a pull request.
- Wait for all required checks to pass before merging a PR.
- Do not create or move tags by hand. Releases are made with the **Prepare Release** workflow; the version is derived from the latest tag and set from the release tag at publish time. Nothing is committed to `main`, so `package.json` on `main` is not bumped by releases.
- Do not add personal access tokens to workflows; use the built-in `GITHUB_TOKEN`.
