#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "Node.js 18+ not found. Install it from https://nodejs.org then re-run."; exit 1; }
MAJ=$(node -p 'process.versions.node.split(".")[0]')
[ "$MAJ" -ge 18 ] || { echo "Node 18+ required (found $MAJ)"; exit 1; }
echo "BlazeNodes AI - no dependencies to install."
exec node server.js
