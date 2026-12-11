FROM node:24-alpine AS frontend-build
WORKDIR /build
COPY package.json package-lock.json ./
COPY frontend/package.json ./frontend/package.json
RUN npm ci
COPY frontend ./frontend
RUN npm run build

FROM golang:1.26-alpine AS backend-build
RUN apk add --no-cache build-base
WORKDIR /build/backend
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend ./
RUN CGO_ENABLED=1 go build -trimpath -o /out/roleprep ./cmd/api

FROM alpine:3.23
RUN apk add --no-cache ca-certificates \
    && adduser -D -u 10001 roleprep \
    && mkdir -p /data /app/backend \
    && chown roleprep:roleprep /data
COPY --from=backend-build /out/roleprep /usr/local/bin/roleprep
COPY --from=frontend-build /build/frontend/dist /app/frontend/dist
WORKDIR /app/backend
ENV ROLEPREP_ADDR=0.0.0.0:8080 \
    ROLEPREP_CONTAINER=true \
    ROLEPREP_DB=/data/roleprep.db \
    ROLEPREP_WEB_DIR=/app/frontend/dist
USER roleprep
EXPOSE 8080
ENTRYPOINT ["roleprep"]
