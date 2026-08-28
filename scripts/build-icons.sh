#!/usr/bin/env bash

set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
icon_dir="$project_root/extension/icons"
app_icon_dir="$project_root/packages/safari/SpeedPlay/SpeedPlay/Assets.xcassets/AppIcon.appiconset"
icon_tmp_dir="$(mktemp -d "${TMPDIR:-/tmp}/speedplay-icons.XXXXXX")"

cleanup() {
  rm -rf "$icon_tmp_dir"
}
trap cleanup EXIT

command -v qlmanage >/dev/null || { echo "qlmanage is required to build icons." >&2; exit 1; }
command -v sips >/dev/null || { echo "sips is required to build icons." >&2; exit 1; }

qlmanage -t -s 1024 -o "$icon_tmp_dir" \
  "$icon_dir/icon.svg" \
  "$icon_dir/icon-available.svg" \
  "$icon_dir/icon-active.svg" \
  "$icon_dir/icon-disabled.svg" >/dev/null

resize_set() {
  local source="$1"
  local prefix="$2"
  local size
  for size in 16 32 48 128; do
    sips -z "$size" "$size" "$source" --out "$icon_dir/$prefix-$size.png" >/dev/null
  done
}

resize_set "$icon_tmp_dir/icon.svg.png" "icon"
resize_set "$icon_tmp_dir/icon-available.svg.png" "icon-available"
resize_set "$icon_tmp_dir/icon-active.svg.png" "icon-active"
resize_set "$icon_tmp_dir/icon-disabled.svg.png" "icon-disabled"

while read -r filename size; do
  sips -z "$size" "$size" "$icon_tmp_dir/icon.svg.png" --out "$app_icon_dir/$filename" >/dev/null
done <<'SIZES'
mac-icon-16@1x.png 16
mac-icon-16@2x.png 32
mac-icon-32@1x.png 32
mac-icon-32@2x.png 64
mac-icon-128@1x.png 128
mac-icon-128@2x.png 256
mac-icon-256@1x.png 256
mac-icon-256@2x.png 512
mac-icon-512@1x.png 512
mac-icon-512@2x.png 1024
SIZES

echo "Built badge-free SpeedPlay extension and Safari app icons."
