#!/usr/bin/env bash
set -euo pipefail

workflows="$(cd "$(dirname "$0")/../.github/workflows" && pwd)"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"

# Run the actual inline shell from each workflow without pushing or publishing.
step_script() {
  awk -v step="$2" '
    $0 == "      - name: " step { found = 1; next }
    found && /^        run: \|$/ { script = 1; next }
    script && /^          / { print substr($0, 11); next }
    script && NF { exit }
  ' "$workflows/$1"
}

check_bump() {
  local bump="$1" label="$2" version="$3" tag="$4"
  : > "$GITHUB_OUTPUT"
  VERSION_BUMP="$bump" PRERELEASE="$label" bash bump.sh
  grep -Fx "new=$version" "$GITHUB_OUTPUT"
  grep -Fx "npm_tag=$tag" "$GITHUB_OUTPUT"
  jq -e --arg version "$version" '.version == $version and .packages[""].version == $version' package-lock.json
}

export GITHUB_OUTPUT="$tmp/output"
for workflow in release.yml plugin-release.yml; do
  step_script "$workflow" 'Bump version' > bump.sh
  printf '%s\n' '{"name":"sample","version":"1.2.3"}' > package.json
  npm install --package-lock-only --ignore-scripts
  check_bump patch beta 1.2.4-beta.0 beta
  check_bump patch beta 1.2.4-beta.1 beta
  check_bump patch stable 1.2.4 latest
  check_bump minor alpha 1.3.0-alpha.0 alpha
  check_bump patch rc 1.3.0-rc.0 rc
  check_bump patch '' 1.3.0 latest
  check_bump major '' 2.0.0 latest
  printf '%s\n' '{"name":"sample","version":"2.1.0-beta"}' > package.json
  check_bump patch beta 2.1.0-beta.0 beta

  if VERSION_BUMP=invalid PRERELEASE=beta bash bump.sh; then
    echo "Expected $workflow to reject an invalid bump" >&2
    exit 1
  fi
  if VERSION_BUMP=patch PRERELEASE=invalid bash bump.sh; then
    echo "Expected $workflow to reject an invalid prerelease label" >&2
    exit 1
  fi
done

# Exercise the staging commands with no package-lock.json in the checkout.
mkdir shrinkwrap
(
  cd shrinkwrap
  printf '%s\n' '{"name":"sample","version":"1.2.3"}' > package.json
  npm install --package-lock-only --ignore-scripts
  npm shrinkwrap
  test ! -e package-lock.json

  git init -q
  git add package.json npm-shrinkwrap.json
  git -c user.name=Fixture -c user.email=fixture@example.invalid commit -qm 'Fixture'
  step_script plugin-release.yml 'Bump version' > bump.sh
  VERSION_BUMP=patch PRERELEASE=beta bash bump.sh
  step_script plugin-release.yml 'Commit version bump and tag' |
    sed '/^git commit /,$d' | bash

  git diff --cached --name-only --exit-code -- package-lock.json
  git diff --cached --name-only | grep -Fx npm-shrinkwrap.json
  git show :npm-shrinkwrap.json | jq -e '.version == "1.2.4-beta.0" and .packages[""].version == "1.2.4-beta.0"'
)

for workflow in publish.yml plugin-publish.yml; do
  step_script "$workflow" 'Determine npm tag' > tag.sh
  for tag in alpha beta rc latest; do
    version=1.2.3
    if [[ "$tag" != latest ]]; then
      version="$version-$tag.1"
    fi
    printf '{"version":"%s"}\n' "$version" > package.json
    : > "$GITHUB_OUTPUT"
    RELEASE_TAG="v$version" bash tag.sh
    grep -Fx "tag=$tag" "$GITHUB_OUTPUT"
  done

  printf '%s\n' '{"version":"1.2.3-beta"}' > package.json
  : > "$GITHUB_OUTPUT"
  RELEASE_TAG=v1.2.3-beta bash tag.sh
  grep -Fx 'tag=beta' "$GITHUB_OUTPUT"
  if RELEASE_TAG=v1.2.3 bash tag.sh; then
    echo "Expected $workflow to reject a mismatched release tag" >&2
    exit 1
  fi
  printf '%s\n' '{"version":"1.2.3-rc.foo-beta.1"}' > package.json
  : > "$GITHUB_OUTPUT"
  RELEASE_TAG=v1.2.3-rc.foo-beta.1 bash tag.sh
  grep -Fx 'tag=rc' "$GITHUB_OUTPUT"

  printf '%s\n' '{"version":"1.2.3-preview-beta.1"}' > package.json
  if RELEASE_TAG=v1.2.3-preview-beta.1 bash tag.sh; then
    echo "Expected $workflow to reject an unknown prerelease label" >&2
    exit 1
  fi
done
