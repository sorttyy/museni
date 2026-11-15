# MUSENI — website and server

Current design: CLEAN, without decorative 3D images. Rounded Nunito and SCENE animations preserved.

## Hosting
Node.js 24. No external runtime dependencies.
Build: `npm run build`
Start: `npm start`
Health check: `/api/status`

The asset-pack JSON files contain original local images, fonts, and three server data files encoded for convenient browser upload to GitHub. All files are verified by SHA-256 and restored automatically by unpack-assets.mjs. Do not edit or omit packs. No internet is needed to restore them.

Set HOST=0.0.0.0 and the host's PORT. For HTTPS deployments set PUBLIC_ORIGIN to the actual HTTPS origin, without a trailing slash.
For the prepared free-only AI adapter, add AI_PROVIDER=openrouter-free and OPENROUTER_API_KEY as a secret in the hosting dashboard. Never commit API keys or .env. Keep the repository private.

This upload does not publish a site or activate AI. No real provider key is bundled, and no live photo analysis has been verified. A working free vision route is subject to provider availability, request limits and data-policy compatibility; paid fallback is disabled by the server. A configured key alone is not a successful upstream test.

Before public launch: fill in the privacy-policy operator, public contact and domain; review provider photo processing; test both photo-upload entry points and chat. Wardrobe data is browser-local with no account synchronization. In-memory rate limiting is basic, not distributed abuse protection.
