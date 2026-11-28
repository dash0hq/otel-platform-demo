# ${{ values.serviceName }}

${{ values.description }}

An LLM agent that decides whether a todo name contains bad language or duplicates an
existing todo. It was created
from the **Python Validation Agent** template in Backstage, and it is one file of
Python with no OpenTelemetry code in it.

Owned by **${{ values.owner }}**.

## At a glance

| | |
|---|---|
| Language / runtime | Python 3.14, FastAPI, LangChain `create_agent` |
| Model | Anthropic, `claude-haiku-5-5` (override with `MODEL`) |
| Listens on | `${{ values.port }}` |
| Endpoints | `POST /validate/todo-name`, `GET /health` |
| Called by | `todo-service`, after `scripts/use-validator.sh agent` |
| Telemetry | Injected by the OpenTelemetry Operator, including GenAI spans and metrics |

## Why it matters in the demo

The service is an agent, and nothing about its observability is different from any
other service: the same `inject-python` annotation, the same Instrumentation. The
platform decided what that injection includes, once. So the developer writes the
agent, and the trace shows the agent run, each model call with its prompt, answer
and tokens, and the tool call with the request it made to the todo-service.

## Where to look next

- [Architecture](architecture.md): where the telemetry comes from
- [Operations](operations.md): deploying it and switching the todo-service to it
