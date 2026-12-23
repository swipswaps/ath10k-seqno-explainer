#!/usr/bin/env bash
# Poll the deployed Pages URL until it returns HTTP 200 or MAX_WAIT_SECONDS.
URL="${1:-https://swipswaps.github.io/ath10k-seqno-explainer/}"
MAX_WAIT_SECONDS="${MAX_WAIT_SECONDS:-300}"
ELAPSED=0
while [ "${ELAPSED}" -lt "${MAX_WAIT_SECONDS}" ]; do
  if curl -fsSIL --max-redirs 10 -o /dev/null -w '%{http_code}' "${URL}" | grep -q '^200$'; then
    printf '[INFO] Pages live: %s\n' "${URL}"
    exit 0
  fi
  printf '[INFO] waiting for Pages (%ss elapsed): %s\n' "${ELAPSED}" "${URL}"
  sleep 5
  ELAPSED=$((ELAPSED + 5))
done
printf '[ERR] Pages not live within %ss: %s\n' "${MAX_WAIT_SECONDS}" "${URL}" >&2
exit 1
