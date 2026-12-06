# @watchero/sdk

Type-safe Node.js and browser SDK for the [Watchero](https://watchero.io) screenshot and comparison API. Viewports are [Puppeteer-compatible](#viewports).

- Full TypeScript types
- Every response validated at runtime (Zod)
- Long polling: a call can wait on the server until its snapshot is ready
- One dependency (`zod`), no Node-only APIs

## Installation

```bash
npm install @watchero/sdk
# or
pnpm add @watchero/sdk
# or
yarn add @watchero/sdk
```

## Quick Start (Recommended)

```typescript
import { createClient } from "@watchero/sdk";

const client = createClient({
    apiKey: "wk_your_api_key",
});

const snapshot = await client.snapshots.create(
    {
        urls: ["https://example.com"],
        viewports: [{ width: 1280, height: 720 }],
    },
    { waitMs: 30_000 },
);

console.log(snapshot.id, snapshot.status);
```

## High-Level API

### `createClient(options)`

Creates the high-level SDK wrapper with endpoint groups that match the API contract:

- `client.snapshots`
- `client.snapshot`
- `client.snapshot.compare`

The wrapper returns typed response bodies and throws `WatcheroHttpError` on non-success HTTP responses.

| Option    | Type     | Default                 | Description                  |
| --------- | -------- | ----------------------- | ---------------------------- |
| `apiKey`  | `string` | —                       | Your Watchero API key        |
| `baseUrl` | `string` | `$WATCHERO_API_URL`, else `"https://watchero.io"` | Base URL of the Watchero API |

Point `baseUrl` at a local or self-hosted deployment, or set `WATCHERO_API_URL`
and leave the option out:

```typescript
const client = createClient({
    apiKey: "wk_your_api_key",
    baseUrl: "http://localhost:8000",
});
```

The API key travels in an `Authorization: Bearer` header.

### `client.snapshots.create(input, options?)`

Create a snapshot. Without `waitMs` it returns at once with `status: "QUEUED"`; see
[Waiting for results](#waiting-for-results-long-polling).

```typescript
const created = await client.snapshots.create(
    {
        urls: ["https://example.com", "https://example.com/about"],
        viewports: [
            { width: 1280, height: 720 },
            { width: 375, height: 812, isMobile: true },
        ],
        options: {
            format: "png",
            block: { cookieBanners: true, ads: true },
        },
    },
    { waitMs: 30_000 },
);
```

To capture a site from its origin server, for example behind Cloudflare, give the
origin's address for the host in `options.resolve`. The capture connects there and
still names the host in TLS and the `Host` header; only public IPv4/IPv6 addresses are
accepted, at most 20 hosts:

```typescript
await client.snapshots.create({
    urls: ["https://example.com/"],
    viewports: [{ width: 1280, height: 800 }],
    options: { resolve: { "example.com": "104.20.23.154" } },
});
```

#### Viewports

A viewport has the shape of Puppeteer's [`Viewport`](https://pptr.dev/api/puppeteer.viewport) and is handed to `page.setViewport()` as it is, so a viewport you use with Puppeteer works here unchanged. Two fields are ours: `userAgent` and `name`. A device from Puppeteer's `KnownDevices` becomes a viewport as `{ ...device.viewport, userAgent: device.userAgent }`.

| Field | Default | Meaning |
| --- | --- | --- |
| `width`, `height` | required | Viewport size in CSS pixels. |
| `deviceScaleFactor` | `1` | Device pixel ratio (`window.devicePixelRatio`). At `2` the screenshot has twice the pixels in each direction: a `1280` wide viewport gives a 2560 px wide image, like a Retina screen. |
| `isMobile` | `false` | The page's `<meta name="viewport">` tag is honoured, as on a phone. |
| `hasTouch` | `false` | The page sees a touch screen. |
| `isLandscape` | `false` | Landscape orientation. |
| `userAgent` | the browser's own | User agent for this viewport, e.g. a phone's. |
| `name` | — | A label of your own. |

### `client.snapshots.list(filters?)`

List snapshots with pagination and filtering.

```typescript
const list = await client.snapshots.list({
    limit: 20,
    page: 1,
    sort: "createdAt",
    order: "desc",
});

console.log(`${list.pagination.total} snapshots total`);
```

### `client.snapshot.get(id, options?)`

Get a snapshot by ID, waiting up to `waitMs` (default 30 s) for it to finish.
`waitMs: 0` reads its current state at once.

```typescript
const snapshot = await client.snapshot.get("clxyz...", { waitMs: 60_000 });
```

### `client.snapshot.delete(id)`

Delete a snapshot by ID.

```typescript
await client.snapshot.delete("clxyz...");
```

### `client.snapshot.compare(baseline, target, options?)`

Compare two snapshots, waiting up to `waitMs` (default 30 s) for both to finish.

```typescript
const comparison = await client.snapshot.compare(
    "clxyz_baseline...",
    "clxyz_target...",
    { waitMs: 60_000 },
);

console.log(comparison.overallDisturbanceScore);
```

`overallDisturbanceScore` is the share of pixels that differ, averaged over the
viewports: `0` means the screenshots match. Each entry of `details` has its
viewport's `visualDisturbanceScore`, and a `layoutDisturbanceScore` for diagnosis.
Pass `shifted: true` to also get the elements that moved (`nodesShifted`) and the
elements whose pixels changed (`nodesChanged`), worst first.

`client.snapshotCompare.compare(...)` is an alias of `client.snapshot.compare(...)`.

### `WatcheroHttpError`

All high-level methods throw `WatcheroHttpError` for non-success HTTP responses.

```typescript
import { WatcheroHttpError } from "@watchero/sdk";

try {
    await client.snapshot.get("invalid-id");
} catch (error) {
    if (error instanceof WatcheroHttpError) {
        console.error(error.status, error.body);
    }
}
```

## Waiting for results (long polling)

A capture takes from a few seconds to a few minutes. Instead of polling every few
seconds, a call can wait on the server: `waitMs` is how long the server holds the
request open for the result, and it answers as soon as the result is ready.

| Call | Waits for | Default `waitMs` | When `waitMs` runs out |
| ---- | --------- | ---------------- | ---------------------- |
| `snapshots.create(input, { waitMs })` | every capture of the snapshot | `0` (returns at once) | returns `status: "QUEUED"` |
| `snapshot.get(id, { waitMs })` | every capture of the snapshot | `30_000` | returns `status: "QUEUED"` |
| `snapshot.compare(baseline, target, { waitMs })` | both snapshots, then compares | `30_000` | throws `WatcheroHttpError` `400` ("… snapshot is not complete") |

`QUEUED` is not an error: ask again with `snapshot.get`, as often as your own
deadline allows:

```typescript
let snapshot = await client.snapshots.create(
    { urls: ["https://example.com"], viewports: [{ width: 1280, height: 720 }] },
    { waitMs: 60_000 },
);
for (let i = 0; i < 5 && snapshot.status === "QUEUED"; i++) {
    snapshot = await client.snapshot.get(snapshot.id, { waitMs: 60_000 });
}

if (snapshot.status === "COMPLETE") {
    console.log(snapshot.results.length, "screenshots");
} else if (snapshot.status === "ERROR") {
    console.error(snapshot.jobs);
}
```

- A snapshot whose capture failed comes back with `status: "ERROR"`; comparing it
  throws `WatcheroHttpError` `422`.
- Keep `waitMs` at 120 000 or less on watchero.io: its proxy ends a request after
  180 s with `504`.
- The SDK gives up on a call 60 s after its `waitMs` (the call rejects with a
  `TimeoutError`), so a server that stops answering cannot hang your code.

## Types

```typescript
import type {
    WatcheroSdk,
    SnapshotRequest,
    SnapshotPollResponse,
    SnapshotSummary,
    CompareResult,
    ApiError,
} from "@watchero/sdk";
```

## Publishing

```bash
npm publish
```

`prepack` builds `dist/` first.

## License

MIT
