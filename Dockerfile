FROM node:22-alpine

LABEL org.opencontainers.image.source="https://github.com/metaxxoo/filzra-compliance-mcp"
LABEL org.opencontainers.image.url="https://www.filzra.com/tools/"
LABEL org.opencontainers.image.description="Zero-dependency MCP server for ICAO 9303 MRZ, ISO 13616 IBAN/SWIFT, bank statement reconciliation & 300DPI layout QA"
LABEL org.opencontainers.image.licenses="MIT"

WORKDIR /app

COPY package.json ./
COPY src ./src

USER node

ENTRYPOINT ["node", "src/index.js"]
