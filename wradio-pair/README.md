# wradio-pair

Tiny relay that carries a Spotify sign-in from a phone to a watch without typing on the watch.

- Phone page (`projects/wradio.html`): after the Spotify approval it makes an 8-digit code, locks the refresh token with it (PBKDF2 + AES-GCM) and posts the locked blob under a hash of the code.
- Watch page: the owner taps the code on a big number pad; the page fetches the blob once, unlocks it, and refreshes the token with Spotify.
- The server never sees the code or the token. Blobs live 2 minutes, are handed out once, and wrong guesses are rate-limited (10 per minute, all callers).
- Endpoints: `POST /offer {id,blob}`, `GET /claim?id=`, `GET /health`. Only `https://acmeproducts.github.io` is allowed by CORS.
- Deploys from `.github/workflows/deploy-wradio-pair.yml` on pushes to main that touch this folder. Own worker, own Durable Object; nothing shared with the devstream worker.
