#!/usr/bin/env bash
# Choose what the todo-service uses to validate new todo names:
#   agent    the Python LLM agent (validation-agent)
#   service  the Node.js word list (validation-service)
#   none     no validation
# Usage: scripts/use-validator.sh agent|service|none

set -eo pipefail

case "${1:-}" in
  agent)
    kubectl set env deployment/todo-service VALIDATION_SERVICE_ENABLED=true \
      VALIDATION_SERVICE_URL=http://validation-agent:3001 VALIDATION_SERVICE_TIMEOUT=20s ;;
  service)
    kubectl set env deployment/todo-service VALIDATION_SERVICE_ENABLED=true \
      VALIDATION_SERVICE_URL=http://validation-service:3001 VALIDATION_SERVICE_TIMEOUT=5s ;;
  none)
    kubectl set env deployment/todo-service VALIDATION_SERVICE_ENABLED=false ;;
  *)
    echo "usage: $0 agent|service|none" >&2; exit 1 ;;
esac

kubectl rollout status deployment/todo-service --timeout=180s

# The todo-service has no readiness probe, so "rolled out" comes before Spring Boot is
# serving. Wait until it answers, so the first click in the UI after a switch works.
echo "Waiting for todo-service to answer..."
for _ in $(seq 1 60); do
  if kubectl exec deploy/frontend -- wget -q -O /dev/null http://todo-service:3000/todos 2>/dev/null; then
    break
  fi
  sleep 2
done
echo "todo-service now validates with: $1"
