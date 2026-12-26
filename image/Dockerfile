FROM --platform=$BUILDPLATFORM golang:1.27.5-alpine@sha256:8a75a689dd0c842764e6df05ff6d8a06fd2c2824f3668352f747bef28e6b39fa AS build
WORKDIR /server
COPY image/server ./
RUN test -z "$(gofmt -l .)" && go vet ./... && go test ./...
ARG TARGETOS TARGETARCH
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -tags nethttpomithttp2 -gcflags=all=-l -ldflags="-s -w" -o /serve . \
    && touch -d @0 /serve

FROM scratch
LABEL org.opencontainers.image.source=https://github.com/gsuquet/portfolio
COPY --from=build /serve /serve
COPY dist /site
USER 65532:65532
EXPOSE 8080
ENTRYPOINT ["/serve"]
