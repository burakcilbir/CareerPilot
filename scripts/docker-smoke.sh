#!/usr/bin/env bash
# Smoke test for the Docker setup: start the stack, exercise the API through nginx,
# recreate the containers, check the data (including an uploaded CV) survived. Run from the repo root. Used by CI.
set -euo pipefail

# Own project name: the cleanup below (down -v) must never delete the volume of a real stack.
export COMPOSE_PROJECT_NAME=careerpilot-smoke
BASE=http://localhost:8080
tmp=$(mktemp -d)
trap 'status=$?; [ $status -ne 0 ] && docker compose logs; docker compose down -v; rm -rf "$tmp"; exit $status' EXIT

docker compose up -d --build --wait

curl -fsS "$BASE/" | grep -q '<div id="root">'
curl -fsS "$BASE/api/health/db" > /dev/null

id=$(curl -fsS -X POST "$BASE/api/applications" \
  -H 'Content-Type: application/json' \
  -d '{"company": "Smoke Test Ltd", "position": "Tester", "status": "interview"}' |
  python3 -c 'import json, sys; print(json.load(sys.stdin)["id"])')

# Query string and nested path must survive the /api prefix being stripped.
curl -fsS "$BASE/api/applications?status=interview" |
  python3 -c "import json, sys; assert $id in [a['id'] for a in json.load(sys.stdin)]"
curl -fsS "$BASE/api/applications/$id/events" > /dev/null

# CV upload through nginx: a fictional PDF padded past nginx's default 1 MB body limit.
python3 backend/tests/pdf_factory.py "$tmp/cv.pdf"
{ printf '%%'; head -c 1200000 /dev/zero | tr '\0' x; printf '\n'; } >> "$tmp/cv.pdf"
cv_id=$(curl -fsS -F "file=@$tmp/cv.pdf;type=application/pdf" "$BASE/api/cvs" |
  python3 -c 'import json, sys; cv = json.load(sys.stdin); assert cv["text_extracted"]; print(cv["id"])')

# Recreate all containers (volume kept): migrations must be idempotent, the record must persist.
docker compose down
docker compose up -d --wait
curl -fsS "$BASE/api/applications/$id" > /dev/null
curl -fsS "$BASE/api/cvs/$cv_id/file" -o "$tmp/back.pdf"
cmp "$tmp/cv.pdf" "$tmp/back.pdf"

echo "Docker smoke test passed"
