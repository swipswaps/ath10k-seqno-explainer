#!/usr/bin/env bash
OWNER="${1:-swipswaps}"
REPO="${2:-ath10k-seqno-explainer}"
GH_BIN="$(command -v gh || true)"
if [ -z "${GH_BIN}" ]; then
  printf '[WARN] gh CLI not found; enable Pages manually.\n' >&2
  return 0
fi
pages_json="$("${GH_BIN}" api "repos/${OWNER}/${REPO}/pages" 2>&1 || true)"
if [ -z "${pages_json}" ]; then
  "${GH_BIN}" api --method POST "repos/${OWNER}/${REPO}/pages" -f build_type=workflow
else
  bt="$(printf '%s' "${pages_json}" \
    | python3 -c 'import sys,json; d=json.load(sys.stdin); print(d.get("build_type") or "")')"
  if [ "${bt}" = "legacy" ] || [ -z "${bt}" ]; then
    printf '[INFO] Migrating Pages build_type=%s -> workflow\n' "${bt}"
    "${GH_BIN}" api --method PUT "repos/${OWNER}/${REPO}/pages" -f build_type=workflow
  else
    printf '[INFO] Pages already build_type=%s\n' "${bt}"
  fi
fi
