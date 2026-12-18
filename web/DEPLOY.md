# Deployment: YSM-Transaktions-App auf einem Webserver mit SSL

Die App (`ysm.html`) ist eine rein statische Seite: kein Backend, keine Datenbank –
der gesamte Zustand (GUID, Guthaben, Transaktionszähler, Verlauf) liegt pro Browser
im Speicher und ist nach dem Neuladen weg.

## Dateien

- `ysm.html` – die komplette App (einzige erforderliche Datei)
- Optional: `qrcode.min.js` und `html5-qrcode.min.js` lokal ablegen, damit die Seite
  nicht von CDNs (jsdelivr / cdnjs) abhängt. Dazu die beiden `<script src=...>`-Tags
  auf lokale Pfade umbiegen.

## Minimal-Anforderungen

| Komponente | Minimal |
|---|---|
| Webserver | nginx, Apache oder Caddy (statische Dateien) |
| Domain | (Sub-)Domain mit DNS-A/AAAA-Record auf den Server |
| SSL | Let's Encrypt Zertifikat, z. B. via `certbot` – **Pflicht**, sobald die Kamera-QR-Scanner-Funktion genutzt wird, da Browser `getUserMedia` (Kamera) nur unter HTTPS (oder localhost) erlauben |
| Ports | 443 offen; 80 nur für HTTP→HTTPS-Weiterleitung |

## Beispiel: Caddy (automatisches SSL via Let's Encrypt)

`ysm.html` nach `/srv/ysm/ysm.html` legen, Caddyfile:

```
yard-sale.example.com {
    root * /srv/ysm
    file_server
}
```

Aufruf dann unter `https://yard-sale.example.com/ysm.html`.

## Beispiel: nginx + certbot

```
server {
    listen 80;
    server_name yard-sale.example.com;
    return 301 https://$host$request_uri;
}
server {
    listen 443 ssl;
    server_name yard-sale.example.com;
    ssl_certificate     /etc/letsencrypt/live/yard-sale.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yard-sale.example.com/privkey.pem;
    root /srv/ysm;
    location / { try_files $uri $uri/ =404; }
}
```

Zertifikat erzeugen/erneuern mit: `certbot --nginx -d yard-sale.example.com`

## Hinweis zum QR-Austausch auf Smartphones

- Init- und Bestätigungs-QR-Codes werden auf dem einen Handy angezeigt und auf dem
  anderen per Kamera-Scanner ("Per Kamera scannen") direkt eingelesen – kein
  Copy-Paste nötig (erfordert HTTPS).
- Fallback ohne Kamera: CSV-Text aus der Textarea kopieren und in das Textfeld
  einfügen.
- Der Export des kompletten Verlaufs erzeugt bei vielen Transaktionen mehrere
  QR-Codes (`YSMCHUNK i/n`, je ~2.000 Zeichen); der Visualizer setzt sie beim
  Scannen/Pasten automatisch wieder zusammen. Fallback bleibt die CSV-Textarea.
