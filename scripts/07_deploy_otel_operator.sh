#!/usr/bin/env bash

set -eo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Already installed by step 5, but kept here so this step stands on its own.
"$SCRIPT_DIR/deploy_cert_manager.sh"

# Pinned so a fresh run gets the versions the demo was tested with. The Python GenAI
# image (infrastructure/instrumentations/python-genai) matches this operator's
# Python auto-instrumentation (0.66b1), so bump them together.
OPERATOR_CHART_VERSION=0.129.1    # operator 0.162.0
COLLECTOR_CHART_VERSION=0.183.0   # collector 0.165.0

echo "Deploying OpenTelemetry Operator..."
helm repo add open-telemetry https://open-telemetry.github.io/opentelemetry-helm-charts || true
helm repo update open-telemetry
helm upgrade --install opentelemetry-operator open-telemetry/opentelemetry-operator --version "$OPERATOR_CHART_VERSION" \
    --set "manager.collectorImage.repository=otel/opentelemetry-collector-k8s" \
    --namespace opentelemetry --create-namespace

echo "Deploying OpenTelemetry Collector (Deployment)..."
helm upgrade --install otel-collector-deployment open-telemetry/opentelemetry-collector --version "$COLLECTOR_CHART_VERSION" \
    --namespace opentelemetry -f ./infrastructure/collector/deployment-values.yaml

echo "Deploying OpenTelemetry Collector (DaemonSet)..."
helm upgrade --install otel-collector-daemonset open-telemetry/opentelemetry-collector --version "$COLLECTOR_CHART_VERSION" \
    --namespace opentelemetry -f ./infrastructure/collector/daemonset-values.yaml

echo "Waiting for OpenTelemetry operator to be ready..."
kubectl wait --for=condition=available --timeout=300s deployment/opentelemetry-operator -n opentelemetry

echo "Waiting for webhook to be ready..."
kubectl wait --for=condition=ready --timeout=300s pod -l app.kubernetes.io/name=opentelemetry-operator -n opentelemetry
sleep 30

echo "Applying instrumentation..."
kubectl apply -f ./infrastructure/instrumentations/instrumentation.yaml

echo "OpenTelemetry operator and collector deployed successfully!"
