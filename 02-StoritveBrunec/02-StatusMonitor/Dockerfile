# build stage
FROM python:3.12-alpine AS build
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt

# run stage
FROM python:3.12-alpine
WORKDIR /app
COPY --from=build /install /usr/local
COPY app ./app
RUN adduser -S -D -H app
USER app
ENV PORT=8000
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port $PORT"]
