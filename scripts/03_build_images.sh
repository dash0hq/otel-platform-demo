#!/usr/bin/env bash

set -eo pipefail

VERSION=${VERSION:-v1}
CLUSTER_NAME=${CLUSTER_NAME:-otel-platform-demo}

echo "Building Docker images..."
docker build -f ./services/frontend/Dockerfile -t frontend:$VERSION ./services/frontend
docker build -f ./services/todo-service/Dockerfile -t todo-service:$VERSION ./services/todo-service
docker build -f ./services/notification-service/Dockerfile -t notification-service:$VERSION ./services/notification-service
# The platform's Python auto-instrumentation image (stock operator image + GenAI instrumentation)
docker build -t autoinstrumentation-python-genai:0.66b1 ./infrastructure/instrumentations/python-genai

echo "Loading images into kind cluster..."
kind load docker-image --name $CLUSTER_NAME frontend:$VERSION
kind load docker-image --name $CLUSTER_NAME todo-service:$VERSION
kind load docker-image --name $CLUSTER_NAME notification-service:$VERSION
kind load docker-image --name $CLUSTER_NAME autoinstrumentation-python-genai:0.66b1

echo "Images built and loaded successfully!"
