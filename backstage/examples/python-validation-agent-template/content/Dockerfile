# Python 3.14 on glibc, to match the operator's Python auto-instrumentation image:
# the injected packages are built for that interpreter and copied into this container.
FROM python:3.14-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py .
EXPOSE ${{ values.port }}
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "${{ values.port }}"]
