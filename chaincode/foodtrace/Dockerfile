FROM hyperledger/fabric-ccenv:2.5 AS builder

USER root

ENV CGO_ENABLED=0
ENV GOFLAGS=-mod=vendor

WORKDIR /chaincode
COPY . .
RUN go build -trimpath -o /tmp/foodtrace .

FROM scratch

COPY --from=builder /tmp/foodtrace /foodtrace

EXPOSE 9999
ENTRYPOINT ["/foodtrace"]
