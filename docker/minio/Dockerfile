FROM golang:1.25-alpine AS builder

ARG MINIO_VERSION=RELEASE.2025-04-22T22-12-26Z

RUN apk add --no-cache git \
    && GOBIN=/out go install github.com/minio/minio@${MINIO_VERSION}

FROM alpine:3.22

RUN apk add --no-cache ca-certificates curl
COPY --from=builder /out/minio /usr/local/bin/minio

EXPOSE 9000 9001
ENTRYPOINT ["minio"]
