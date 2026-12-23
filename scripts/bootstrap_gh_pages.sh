#!/usr/bin/env bash
OWNER="${1:-swipswaps}"
REPO="${2:-ath10k-seqno-explainer}"
GH_BIN="$(command -v gh || true)"
if [ -z "${GH_BIN}" ]; then
  printf '[WARN] gh CLI not found; enable Pages manually.\n' >&2
  return 0
fi
pages_bt="$(timeout 30 "${GH_BIN}" api "repos/${OWNER}/${REPO}/pages" \
  --jq '.build_type // empty' 2>&1 || true)"
case "${pages_bt}" in
  workflow|legacy) ;;
  *) pages_bt="" ;;
esac
if [ -z "${pages_bt}" ]; then
  printf '[INFO] Creating Pages site (build_type=workflow)\n'
  "${GH_BIN}" api --method POST "repos/${OWNER}/${REPO}/pages" -f build_type=workflow
elif [ "${pages_bt}" = "legacy" ]; then
  printf '[INFO] Migrating Pages legacy -> workflow via PUT\n'
  "${GH_BIN}" api --method PUT "repos/${OWNER}/${REPO}/pages" -f build_type=workflow
else
  printf '[INFO] Pages already build_type=%s\n' "${pages_bt}"
fi
