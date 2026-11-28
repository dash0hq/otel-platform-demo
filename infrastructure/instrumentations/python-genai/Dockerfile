# The platform's Python auto-instrumentation image: the operator's stock image plus
# the OpenTelemetry GenAI instrumentations (opentelemetry-python-genai).
#
# The stock image has no GenAI instrumentation, so an agent built with LangChain,
# LangGraph, Anthropic or OpenAI only gets HTTP spans. With these packages added,
# the same inject-python annotation produces invoke_agent / chat / execute_tool spans.
#
# Python 3.14 to match the stock image (operator 0.162.0). The packages are pure
# Python apart from wrapt, which the stock image already carries.
ARG BASE=ghcr.io/open-telemetry/opentelemetry-operator/autoinstrumentation-python:0.66b1

FROM python:3.14 AS build
WORKDIR /build
COPY requirements.txt .
RUN pip install --target workspace -r requirements.txt

FROM ${BASE}
COPY --from=build /build/workspace /autoinstrumentation
RUN chmod -R go+r /autoinstrumentation
