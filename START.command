#!/bin/bash
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20 or later is required."
  read -r -p "Press Enter to close. "
  exit 1
fi
npm start
