#!/usr/bin/env bash

set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source_dir="$project_root/extension"
chrome_dir="$project_root/packages/chrome/unpacked"
edge_dir="$project_root/packages/edge/unpacked"
safari_root="$project_root/packages/safari"
safari_project="$safari_root/SpeedPlay/SpeedPlay.xcodeproj"
safari_resources="$safari_root/SpeedPlay/SpeedPlay Extension/Resources"

"$project_root/scripts/build-icons.sh"

node --check "$source_dir/background.js"
node --check "$source_dir/content.js"
node --check "$source_dir/progress-checkpoint.js"
node --test "$source_dir"/test/*.test.js

for destination in "$chrome_dir" "$edge_dir" "$safari_resources"; do
  mkdir -p "$destination"
  rsync -a --delete --exclude "test/" "$source_dir/" "$destination/"
done

(
  cd "$chrome_dir"
  zip -q -FS -r ../speedplay-chrome.zip . -x "*.DS_Store"
)

(
  cd "$edge_dir"
  zip -q -FS -r ../speedplay-edge.zip . -x "*.DS_Store"
)

if command -v xcodebuild >/dev/null 2>&1; then
  derived_data="$(mktemp -d "${RUNNER_TEMP:-/tmp}/speedplay.XXXXXX")"
  xcodebuild \
    -project "$safari_project" \
    -scheme "SpeedPlay" \
    -configuration Release \
    -destination "generic/platform=macOS" \
    -derivedDataPath "$derived_data" \
    CODE_SIGNING_ALLOWED=NO \
    -quiet \
    build
else
  echo "xcodebuild is unavailable; packaged the Safari Xcode project without build validation."
fi

(
  cd "$safari_root"
  zip -q -FS -r speedplay-safari-xcode.zip "SpeedPlay" \
    -x "*.DS_Store" "*/xcuserdata/*" "*.xcuserstate"
)

echo "Built Chrome, Edge, and Safari packages under $project_root/packages."
