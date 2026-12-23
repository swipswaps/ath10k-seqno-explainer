ATH10K-SEQNO-EXPLAINER
======================

One-shot generated repository. Frame audit source:
https://youtu.be/8lRIRAMPvhM?t=1342

Dual-plane architecture:
- GitHub Pages static plane: React 18.3.1 + Vite 6.0.7 + D3.js modulo-4096
  sequence visualizer, ErrorBoundary, localStorage outbox.
- Local Docker plane: FastAPI + SQLite WAL + FTS5 + graceful sqlite-vec
  fallback, Nginx SPA.

Mixed content: HTTPS Pages cannot fetch http://127.0.0.1. Run npm run dev
locally or allow insecure localhost in browser settings.

Builder env knobs:
  FAIL_FAST=1   abort on first critical failure
  WORK_DIR=...  override ${HOME}/projects/ath10k-seqno-explainer

Docker rootless (Fedora, if daemon not running):
  dockerd-rootless-setuptool.sh install
  systemctl --user start docker

Pages readiness:
  The builder polls the GitHub Actions workflow run that deploys Pages
  (filtered by head_sha == local HEAD, workflow path contains "pages").
  It does NOT poll /pages/builds/latest, which is only populated for the
  legacy Jekyll pipeline and stays empty for build_type=workflow deploys.
