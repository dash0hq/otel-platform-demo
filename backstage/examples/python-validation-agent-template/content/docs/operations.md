# Operations

## Deploy

```bash
bash services/${{ values.serviceName }}/deploy.sh
```

Builds the image, loads it into kind, applies the manifests and the dashboard. The
pod reads `ANTHROPIC_API_KEY` from the `anthropic` secret, which
`scripts/02_setup_secrets.sh` creates from `.env`.

## Switch the todo-service to it

```bash
scripts/use-validator.sh agent     # use this agent
scripts/use-validator.sh service   # the Node.js word list
scripts/use-validator.sh none      # no validation
```

The agent makes two model calls and one tool call per todo, so the script gives the todo-service a 20s
validation timeout instead of 5s.

## Try it

```bash
kubectl port-forward svc/${{ values.serviceName }} ${{ values.port }}:${{ values.port }}
curl -s -X POST localhost:${{ values.port }}/validate/todo-name \
  -H 'Content-Type: application/json' -d '{"name":"fix this sh1tty script"}'
```

Then look for `${{ values.serviceName }}` in Jaeger, or open its dashboard in Perses.
