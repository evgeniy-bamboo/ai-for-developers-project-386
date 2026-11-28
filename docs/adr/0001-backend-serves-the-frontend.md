# The backend serves the frontend build

Hexlet needs one container that answers `GET /` on `PORT`, so in production a single Fastify process serves both the API, mounted under `/api`, and the built SPA from `STATIC_DIR`. The frontend is still a separate workspace that talks to the backend only through the generated SDK; in development Vite serves it and proxies `/api`.

## Considered Options

- **Two processes in one container**: a small frontend server that serves `dist/` and proxies `/api` to the backend. Rejected because it needs a launcher as PID 1 that forwards signals and exits when either child dies, and it adds a second failure point, where `/` answers while `/api` returns 502.
- **No `/api` prefix on the backend**: rejected because the SPA fallback would have to guess API requests from `Accept` headers, and a future page path could collide with an API path.
