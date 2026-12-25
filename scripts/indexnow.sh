#!/bin/bash
# IndexNow: tell search engines which pages changed in the last deploy.
# Submits to the IndexNow.org hub, which passes the list to Bing, Yandex and others.
# Usage: npm run deploy, then: bash scripts/indexnow.sh [first date, such as 2026-12-28]
#
# Only changed pages are sent, as IndexNow asks (indexnow.org/faq): those dated on the day of
# the last deploy, or since the date given if several days of deploys were not submitted.
# The list is read from the live site, so a failed upload or a later build in dist/ cannot
# change it. Until 26 December 2026 this sent every page on each run, the noindex /embed/
# copies included.

# Bing IndexNow key (verified in Bing Webmaster Tools; public by design, served at /KEY.txt)
KEY="7882a51cf9404b5d99e2096ac5c9dd78"
HOST="calks.uk"
STATE=$(curl -fsS "https://${HOST}/app/page-dates.json?cb=$RANDOM") || { echo "Cannot read the list on ${HOST}: run npm run deploy first."; exit 1; }
SINCE="${1:-$(printf '%s' "$STATE" | jq -r .generated)}"
URLS=$(printf '%s' "$STATE" | jq -c --arg since "$SINCE" '[.pages | to_entries[] | select(.value.d >= $since) | .key] + (.removed // []) | .[:10000]')
COUNT=$(printf '%s' "$URLS" | jq length)
[ "${COUNT:-0}" -gt 0 ] || { echo "No page has changed since $SINCE, nothing to submit."; exit 0; }

printf '%s' "$URLS" | jq -c --arg host "$HOST" --arg key "$KEY" \
  '{host: $host, key: $key, keyLocation: "https://\($host)/\($key).txt", urlList: .}' |
  curl -s -X POST "https://api.indexnow.org/indexnow" -H "Content-Type: application/json" --data-binary @- \
    -w "\nHTTP %{http_code} — IndexNow: submitted $COUNT changed URLs\n"
