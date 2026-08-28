#!/usr/bin/env bash

set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
safari_project="$project_root/packages/safari/SpeedPlay/SpeedPlay.xcodeproj"
output_path="$project_root/packages/safari/speedplay-safari.zip"
apple_team_id="${APPLE_TEAM_ID:-7CD3VWWGM3}"
notary_profile="${NOTARYTOOL_PROFILE:-SpeedPlay-notary}"
release_tmp_dir="$(mktemp -d "${TMPDIR:-/tmp}/speedplay-safari-release.XXXXXX")"
archive_path="$release_tmp_dir/SpeedPlay.xcarchive"
export_path="$release_tmp_dir/export"
export_options="$release_tmp_dir/ExportOptions.plist"
notary_upload="$release_tmp_dir/SpeedPlay-notary.zip"

cleanup() {
  rm -rf "$release_tmp_dir"
}
trap cleanup EXIT

for command_name in codesign ditto plutil security spctl xcodebuild xcrun; do
  command -v "$command_name" >/dev/null || {
    echo "Required command is unavailable: $command_name" >&2
    exit 1
  }
done

if ! security find-identity -v -p codesigning | \
  grep -F "Developer ID Application:" | grep -Fq "($apple_team_id)"; then
  echo "No Developer ID Application identity was found for team $apple_team_id." >&2
  exit 1
fi

if ! xcrun notarytool history --keychain-profile "$notary_profile" >/dev/null 2>&1; then
  echo "No working notarytool profile named $notary_profile was found." >&2
  echo "Configure it once with:" >&2
  echo "xcrun notarytool store-credentials $notary_profile --apple-id YOUR_APPLE_ID --team-id $apple_team_id --password YOUR_APP_SPECIFIC_PASSWORD" >&2
  exit 1
fi

plutil -create xml1 "$export_options"
plutil -insert method -string developer-id "$export_options"
plutil -insert destination -string export "$export_options"
plutil -insert signingStyle -string automatic "$export_options"
plutil -insert teamID -string "$apple_team_id" "$export_options"

xcodebuild \
  -project "$safari_project" \
  -scheme SpeedPlay \
  -configuration Release \
  -destination "generic/platform=macOS" \
  -archivePath "$archive_path" \
  -allowProvisioningUpdates \
  -quiet \
  DEVELOPMENT_TEAM="$apple_team_id" \
  archive

xcodebuild \
  -exportArchive \
  -archivePath "$archive_path" \
  -exportPath "$export_path" \
  -exportOptionsPlist "$export_options" \
  -allowProvisioningUpdates \
  -quiet

app_path="$export_path/SpeedPlay.app"
if [[ ! -d "$app_path" ]]; then
  echo "The signed SpeedPlay.app was not found after export." >&2
  exit 1
fi

codesign --verify --deep --strict --verbose=2 "$app_path"
ditto -c -k --keepParent "$app_path" "$notary_upload"

if ! xcrun notarytool submit "$notary_upload" \
  --keychain-profile "$notary_profile" \
  --wait; then
  echo "Notarization failed. Configure credentials once with:" >&2
  echo "xcrun notarytool store-credentials $notary_profile --apple-id YOUR_APPLE_ID --team-id $apple_team_id --password YOUR_APP_SPECIFIC_PASSWORD" >&2
  exit 1
fi

xcrun stapler staple "$app_path"
xcrun stapler validate "$app_path"
spctl --assess --type execute --verbose=2 "$app_path"

ditto -c -k --keepParent "$app_path" "$output_path"
echo "Built signed and notarized Safari package at $output_path."
