FROM nginx:1.30.7-alpine
COPY index.html style.css /usr/share/nginx/html/
COPY src/ /usr/share/nginx/html/src/
# The deploy job waits for this before it calls a deploy done.
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1/ || exit 1
