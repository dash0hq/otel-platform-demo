# Architecture

```mermaid
flowchart LR
  todo[todo-service] -->|POST /validate/todo-name| agent[${{ values.serviceName }}]
  agent -->|chat| llm[Anthropic API]
  agent -->|execute_tool list_todos| todo
```

`todo-service` asks this service about every new todo. The agent calls the
`list_todos` tool, which reads the existing todos back from the todo-service, and the
model returns a verdict (`valid`, `reason`): bad language or a duplicate, even a
reworded one, is rejected. There is no word list: the model decides. A rejection is an HTTP 400 with the reason in the body, and the
todo-service passes that reason through to the UI.

## Where the telemetry comes from

There is no OpenTelemetry code in `app.py`. The pod template carries one annotation:

```yaml
instrumentation.opentelemetry.io/inject-python: "opentelemetry/instrumentation"
```

The operator's webhook then adds an init container that copies the Python
auto-instrumentation into the pod, and sets `PYTHONPATH` so it loads first. What is in
that copy is the platform's decision, made in
`infrastructure/instrumentations/instrumentation.yaml`:

- **`spec.python.image`** points at the platform's own image: the operator's stock
  Python image plus `opentelemetry-python-genai` (LangChain/LangGraph, Anthropic,
  OpenAI). With the stock image you get HTTP spans and, because the Anthropic SDK has
  its own tracing, one span per model call, but no agent span.
- **`OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT`** decides whether prompts and
  responses are recorded. The demo sets `SPAN_AND_EVENT` to show everything; the
  library default is `NO_CONTENT`.
- **`ANTHROPIC_OPEN_TELEMETRY=false`** turns off the Anthropic SDK's own spans, which
  would otherwise duplicate every model call.

## What you get

| Signal | What |
|---|---|
| Traces | `invoke_agent ${{ values.serviceName }}`, `chat <model>`, and `execute_tool list_todos` with the `GET /todos` and database query it caused in the todo-service, all under the todo-service's request |
| Metrics | `gen_ai_client_token_usage`, `gen_ai_client_operation_duration`, `gen_ai_invoke_agent_duration`, `gen_ai_execute_tool_duration`, plus HTTP and runtime metrics |
| Logs | Python `logging` as OTel logs, with trace context |

The GenAI conventions are at Development status (first release v0.1.0, November
2026), so attribute names can still change.
