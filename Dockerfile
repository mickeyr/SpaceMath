FROM nginx:1.30.7-alpine
COPY index.html style.css /usr/share/nginx/html/
COPY src/ /usr/share/nginx/html/src/
