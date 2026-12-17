# Agent instructions

- Submit every change through a pull request. Never push directly to `main`, including force pushes.
- Never bypass or ask anyone to bypass branch protection or rulesets. Never use an admin merge or `--admin`.
- Wait for all required checks to pass before merging. Never enable auto-merge to skip the wait.
- Never commit secrets or tokens.

## SDK versions

Change versions only through a normal pull request. Do not run Prepare Release
to make a version change. It currently pushes the version commit and tag
directly, then creates a draft GitHub release. Publishing the draft triggers
the npm publish workflow.

## Local checks

Use Node.js 24 and run these commands in order.

```sh
npm ci
npm run build
npm test
npm run test:compat
bash tests/release-workflows.sh
```
