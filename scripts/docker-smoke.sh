#!/usr/bin/env bash
# Smoke test for the Docker setup: start the stack, exercise the API through nginx,
# restart the backend, check the data survived. Run from the repo root. Used by CI.
set -euo pipefail

# Own project name: the cleanup below (down -v) must never delete the volume of a real stack.
export COMPOSE_PROJECT_NAME=careerpilot-smoke
BASE=http://localhost:8080
trap 'status=$?; [ $status -ne 0 ] && docker compose logs; docker compose down -v; exit $status' EXIT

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

# Recreate all containers (volume kept): migrations must be idempotent, the record must persist.
docker compose down
docker compose up -d --wait
curl -fsS "$BASE/api/applications/$id" > /dev/null

echo "Docker smoke test passed"
