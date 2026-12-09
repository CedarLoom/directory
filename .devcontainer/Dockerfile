# node:26.14.0-bookworm-slim
FROM docker.io/library/node:26.14.0-bookworm-slim@sha256:c54438ba7af5c051f986abcbd084d07111a0c442343f3c27941806a4dddcb57c

# uv 0.13.13, which runs the gate tools of tools/requirements.txt through uvx.
COPY --from=ghcr.io/astral-sh/uv:0.13.13@sha256:b22461f453ec935bce4a4c3f81f6a0b108868936a28d19ba268187a561bb27af /uv /uvx /usr/local/bin/

# shortcut: exact Debian versions stop resolving after the next bookworm security release; bump them when the build fails
RUN apt-get update \
  && apt-get install -y --no-install-recommends git=1:2.39.5-0+deb12u3 ca-certificates=20250419~deb12u2 \
  && rm -rf /var/lib/apt/lists/*

# The same pnpm version as packageManager in package.json.
RUN npm install --global pnpm@12.20.0

# The browsers of the playwright version in pnpm-workspace.yaml, with their system libraries, readable by the user node.
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN npx --yes playwright@1.65.2 install --with-deps chromium firefox webkit \
  && rm -rf /var/lib/apt/lists/* /root/.npm \
  && chmod -R a+rX /ms-playwright

USER node
