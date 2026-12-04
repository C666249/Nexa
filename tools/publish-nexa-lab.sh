#!/usr/bin/env bash
set -euo pipefail

repo=C666249/Nexa
branch=lab-todo-gold34
channel=nexa-lab-todo-channel
source_dir=${1:?Pass the verified APK and manifest directory}
manifest=$source_dir/nexa-lab-update.json
code=$(jq -er .versionCode "$manifest")
name=$(jq -er .versionName "$manifest")
commit=$(jq -er .sourceCommit "$manifest")
tag=nexa-lab-todo-$code
filename=Nexa-Lab-$code.apk
apk=$source_dir/$filename
test "$(jq -er .sourceBranch "$manifest")" = "$branch"
test "$(gh api "repos/$repo/branches/$branch" --jq .commit.sha)" = "$commit"
printf '%s  %s\n' "$(jq -er .sha256 "$manifest")" "$apk" | sha256sum --check

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
if gh release view "$channel" --repo "$repo" >/dev/null 2>&1; then
  gh release download "$channel" --repo "$repo" --pattern nexa-lab-update.json --dir "$tmp"
  old=$tmp/nexa-lab-update.json
  previous=$(jq -er .versionCode "$old")
  if [ "$previous" -gt "$code" ]; then
    echo "The Lab channel already points to a newer build."
    exit 1
  fi
  if [ "$previous" -eq "$code" ]; then
    test "$(jq -er .sourceCommit "$old")" = "$commit"
    echo "The Lab channel already points to this commit and version."
    exit 0
  fi
fi

if gh release view "$tag" --repo "$repo" >/dev/null 2>&1; then
  # A retry may finish a published version after a failed channel update.
  gh release download "$tag" --repo "$repo" --pattern nexa-lab-update.json --pattern "$filename" --dir "$tmp/version"
  published=$tmp/version/nexa-lab-update.json
  test "$(jq -er .sourceCommit "$published")" = "$commit"
  printf '%s  %s\n' "$(jq -er .sha256 "$published")" "$tmp/version/$filename" | sha256sum --check
  manifest=$published
else
  gh release create "$tag" "$apk" "$manifest" --repo "$repo" --target "$commit" \
    --title "Nexa $name" --notes 'Independent fixed-signature Todo Lab based on Nexa Stable 1.0.34.' --prerelease --latest=false
fi

if gh release view "$channel" --repo "$repo" >/dev/null 2>&1; then
  gh release upload "$channel" "$manifest" --repo "$repo" --clobber
else
  gh release create "$channel" "$manifest" --repo "$repo" --target "$commit" \
    --title 'Nexa Todo Lab update channel' --notes 'Machine-readable current Lab release for in-app updates.' --prerelease --latest=false
fi
