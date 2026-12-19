#!/usr/bin/env bash
# Publishes the web build to the gh-pages branch, which GitHub Pages serves.
#   publish-site.sh ""            -> dist/ becomes the live app at the root (previews are kept)
#   publish-site.sh pr-4          -> dist/ becomes the preview at /pr-4/
#   publish-site.sh pr-4 --remove -> deletes the preview at /pr-4/
# If /tmp/live exists (first run), it is put at the root too, so the live site never goes empty.
set -euo pipefail

TARGET="${1:-}"
MODE="${2:-}"
SRC="$PWD/dist"
SITE="$(mktemp -d)"
REPO_URL="$(git config --get remote.origin.url)"

if git ls-remote --exit-code --heads origin gh-pages >/dev/null; then
  git -c "http.extraheader=$(git config --get http.https://github.com/.extraheader || true)" \
    clone -q --depth 1 --branch gh-pages "$REPO_URL" "$SITE"
else
  git init -q -b gh-pages "$SITE"
  git -C "$SITE" remote add origin "$REPO_URL"
fi
# Reuse the checkout's credentials for the push.
HEADER="$(git config --get http.https://github.com/.extraheader || true)"
[ -n "$HEADER" ] && git -C "$SITE" config http.https://github.com/.extraheader "$HEADER"

cd "$SITE"
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
touch .nojekyll

if [ -n "$TARGET" ]; then
  rm -rf "./$TARGET"
  if [ "$MODE" != "--remove" ]; then
    cp -r "$SRC" "./$TARGET"
  fi
  if [ -d /tmp/live ]; then
    cp -r /tmp/live/. .
  fi
else
  # Replace the live app, keep the previews.
  find . -mindepth 1 -maxdepth 1 ! -name '.git' ! -name 'pr-*' ! -name '.nojekyll' -exec rm -rf {} +
  cp -r "$SRC/." .
fi

git add -A
if git diff --cached --quiet; then
  echo "nothing to publish"
  exit 0
fi
git commit -q -m "Publish ${TARGET:-live app}${MODE:+ ($MODE)}"
for i in 1 2 3 4; do
  if git push -q origin gh-pages; then exit 0; fi
  sleep $((i * 3))
  git pull -q --rebase origin gh-pages || true
done
exit 1
