#!/bin/sh
# Checks the code for mistakes (ESLint). Prints only the problems: nothing (and "lint ok") when
# all's well. ESLint installs itself once into tools/.lint (git-ignored), not into the game's own
# packages, so package.json and package-lock.json never change.
set -e
cd "$(dirname "$0")/.."
D=tools/.lint
if [ ! -x "$D/node_modules/.bin/eslint" ]; then
  mkdir -p "$D"
  echo '{"private":true,"type":"module"}' > "$D/package.json"
  (cd "$D" && npm install --no-audit --no-fund --silent eslint@9 @eslint/js@9 globals@15 > /dev/null)
fi
cp tools/eslint.config.js "$D/eslint.config.js"
"$D/node_modules/.bin/eslint" -c "$D/eslint.config.js" --no-warn-ignored public/js server.js tools
node tools/split-map.mjs --check # (main.js being split up: see SPLIT-PLAN.md)
echo "lint ok"
