# Compression on the live server

The app server (wrangler) sends scripts and styles without compression. nginx in front may add it. Check first:

```bash
F=$(curl -s https://usamif.com/ | grep -oE '/_next/static/[^"]+\.js' | head -1)
curl -sI -H 'Accept-Encoding: gzip' "https://usamif.com$F" | grep -i content-encoding
```

- It prints `content-encoding: gzip` (or `br`): nothing to do.
- It prints nothing: add the block below.

```bash
sudo tee /etc/nginx/conf.d/usam-gzip.conf >/dev/null <<'NGINX'
gzip on;
gzip_proxied any;
gzip_vary on;
gzip_min_length 1024;
gzip_comp_level 5;
gzip_types text/css application/javascript text/javascript application/json image/svg+xml text/plain application/xml;
NGINX
sudo nginx -t && sudo systemctl reload nginx
```

If `nginx -t` says `"gzip" directive is duplicate`, gzip is already set in `/etc/nginx/nginx.conf`: remove the new file and add the missing lines there instead.

Undo: `sudo rm /etc/nginx/conf.d/usam-gzip.conf && sudo nginx -t && sudo systemctl reload nginx`.
