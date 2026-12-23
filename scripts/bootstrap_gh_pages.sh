#!/usr/bin/env bash
OWNER="${1:-swipswaps}"
REPO="${2:-ath10k-seqno-explainer}"
GH_BIN="$(command -v gh || true)"
if [ -z "${GH_BIN}" ]; then
  printf '[WARN] gh CLI not found; enable Pages manually.\n' >&2
  return 0
fi
if "${GH_BIN}" api "repos/${OWNER}/${REPO}/pages" > /dev/null; then
  printf '[INFO] Pages already configured for %s/%s\n' "${OWNER}" "${REPO}"
else
  "${GH_BIN}" api --method POST "repos/${OWNER}/${REPO}/pages" -f build_type=workflow
fi
