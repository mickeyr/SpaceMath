FROM nginx:1.30.7-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html style.css /usr/share/nginx/html/
COPY src/ /usr/share/nginx/html/src/
# The page loads its style and script under a hash of the game's files, so a
# deploy that changes them gives them an address no device has cached. The
# build then serves itself once and fails unless the page and headers are
# right, so the workflow never pushes a bad image.
RUN set -eu; \
    cd /usr/share/nginx/html; \
    fail() { echo "Dockerfile: $1. Update the rewrite in the Dockerfile together with index.html." >&2; exit 1; }; \
    v=$(find index.html style.css src -type f -exec sha256sum {} + | LC_ALL=C sort -k 2 | sha256sum | cut -c 1-16); \
    sed -i -e "s#href=\"./style.css\"#href=\"./$v/style.css\"#" -e "s#src=\"./src/main.js\"#src=\"./$v/src/main.js\"#" index.html; \
    for ref in "href=\"./$v/style.css\"" "src=\"./$v/src/main.js\""; do \
      grep -qF "$ref" index.html || fail "index.html has no $ref after the rewrite"; \
    done; \
    for ref in 'href="./style.css"' 'src="./src/main.js"'; do \
      ! grep -qF "$ref" index.html || fail "index.html still has $ref after the rewrite"; \
    done; \
    m=$(sed -nE "s#^.*from '\./([^']+)';.*#\1#p" src/main.js | head -n 1); \
    [ -n "$m" ] || fail "src/main.js has no import from './...' for the self-test to fetch"; \
    need() { printf '%s\n' "$2" | grep -qiF "$3" || { echo "Self-test: $1 has no '$3'" >&2; exit 1; }; }; \
    headers() { wget -qSO /dev/null "http://127.0.0.1$1" 2>&1 || true; }; \
    nginx; \
    page=$(wget -qO- http://127.0.0.1/); \
    need / "$page" "href=\"./$v/style.css\""; \
    need / "$page" "src=\"./$v/src/main.js\""; \
    need / "$(headers /)" "Cache-Control: no-cache"; \
    need "[::1]/" "$(wget -qO- 'http://[::1]/' || true)" "src=\"./$v/src/main.js\""; \
    for path in "/$v/style.css" "/$v/src/main.js" "/$v/src/$m"; do \
      h=$(headers "$path"); \
      need "$path" "$h" "200 OK"; \
      need "$path" "$h" "Cache-Control: public, max-age=31536000, immutable"; \
    done; \
    nginx -s stop; \
    while [ -e /run/nginx.pid ]; do sleep 0.1; done; \
    rm -rf /var/cache/nginx/*; \
    echo "Self-test passed: / answers on IPv4 and IPv6 and is no-cache; /$v/style.css, /$v/src/main.js and /$v/src/$m are immutable."
# The deploy job waits for this before it calls a deploy done.
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1/ || exit 1
