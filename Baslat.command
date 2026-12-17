#!/bin/zsh
cd "$(dirname "$0")" || exit 1
if [[ ! -d node_modules/three ]]; then
  npm install --fetch-retries=1 --no-audit --no-fund
fi
npm run dev -- --open
