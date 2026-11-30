# thetastebud

The Taste Bud by Joy web application.

## Development

```sh
npm install
npm run dev
```

For local API testing, run the Worker from `../server` with `npm run dev`.
Vite proxies `/api` requests to `http://127.0.0.1:8787`. Production builds use
`https://api.thetastebudbyjoy.ng`; set `VITE_API_BASE_URL` to another API origin
when testing a different deployment such as the Worker `workers.dev` URL.
Google sign-in also requires the backend `API_ORIGIN` and registered OAuth
callback URL to match the selected API host.

## Validation and production build

```sh
npm run lint
npm run build
npm run preview
```

The production-ready static site is generated in `dist/`.

## Deployment

The `Deploy frontend` GitHub Actions workflow builds and deploys to the
`thetastebud` Cloudflare Worker on pushes to `main`. It can also be started
manually from the repository's Actions tab on `main`. The workflow runs
`npm ci`, builds `dist/`, uploads a version, and deploys that version without
changing Worker triggers. `wrangler.jsonc` configures SPA fallbacks for direct
React routes.

This static-assets-only Worker does not support Worker triggers. GitHub Actions
is used to trigger builds and deployments instead.

Add these repository Actions secrets before enabling deployment:

- `CLOUDFLARE_API_TOKEN`: a Cloudflare API token allowed to edit Workers Scripts
  for the deployment account.
- `CLOUDFLARE_ACCOUNT_ID`: the Cloudflare account ID containing the
  `thetastebud` Worker.

Admin pages are routable in the frontend, so security must be enforced by the
API and not by hiding frontend routes. Keep the API's admin authentication and
authorization enabled.
