#!/usr/bin/env bash

set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$project_root"

manifest_version="$(node -p "require('./extension/manifest.json').version")"
release_tag="${1:-v$manifest_version}"

if [[ "$release_tag" != "v$manifest_version" ]]; then
  echo "Release tag $release_tag does not match manifest version $manifest_version." >&2
  exit 1
fi

if [[ -n "$(git status --porcelain --untracked-files=normal)" ]]; then
  echo "Commit or stash all changes before creating a release." >&2
  exit 1
fi

for command_name in git gh node rsync xcodebuild zip xcrun; do
  if ! command -v "$command_name" >/dev/null 2>&1; then
    echo "Required command is unavailable: $command_name" >&2
    exit 1
  fi
done

if ! git remote get-url origin >/dev/null 2>&1; then
  echo "No origin remote is configured. Add the SpeedPlay GitHub repository as origin first." >&2
  exit 1
fi

./scripts/build-packages.sh
./scripts/build-safari-release.sh
gh auth status

current_commit="$(git rev-parse HEAD)"
current_branch="$(git branch --show-current)"
if [[ -z "$current_branch" ]]; then
  echo "Release must be created from a named branch." >&2
  exit 1
fi

if git rev-parse --verify --quiet "refs/tags/$release_tag" >/dev/null; then
  tagged_commit="$(git rev-list -n 1 "$release_tag")"
  if [[ "$tagged_commit" != "$current_commit" ]]; then
    echo "Tag $release_tag already points to a different commit." >&2
    exit 1
  fi
else
  git tag -a "$release_tag" -m "SpeedPlay $release_tag"
fi

git push origin "HEAD:refs/heads/$current_branch"
git push origin "refs/tags/$release_tag"

release_assets=(
  "packages/chrome/speedplay-chrome.zip"
  "packages/edge/speedplay-edge.zip"
  "packages/safari/speedplay-safari.zip"
)

if gh release view "$release_tag" >/dev/null 2>&1; then
  gh release upload "$release_tag" "${release_assets[@]}" --clobber
else
  gh release create "$release_tag" "${release_assets[@]}" \
    --verify-tag \
    --generate-notes \
    --title "SpeedPlay $release_tag"
fi

echo "Published SpeedPlay $release_tag from locally built packages."
