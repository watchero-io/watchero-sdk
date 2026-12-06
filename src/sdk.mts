/**
 * Watchero SDK: a fetch-based client for the Watchero screenshot and comparison
 * API (v1). Every answer is validated against the API contract's Zod schemas.
 * Works in Node.js >= 20 and modern browsers.
 */
import type { z } from "zod";
import { CommonSchemas, Snapshot, SnapshotCompare } from "./contract/index.mts";
import type {
    ApiError,
    CompareResult,
    SnapshotDeleteResponse,
    SnapshotListQuery,
    SnapshotListResponse,
    SnapshotPollResponse,
    SnapshotRequest,
} from "./types.mts";

export interface WatcheroClientOptions {
    /** Your Watchero API key (sent as an Authorization: Bearer header). */
    apiKey: string;
    /**
     * Base URL of the Watchero API. Point this at a local or self-hosted
     * deployment. Defaults to the WATCHERO_API_URL environment variable where
     * one is set, and to "https://watchero.io" otherwise.
     */
    baseUrl?: string;
}

export interface WaitOptions {
    /**
     * Server-side wait timeout in milliseconds.
     * Mirrors the API `timeout` query parameter.
     */
    waitMs?: number;
}

export interface CompareOptions extends WaitOptions {
    /**
     * Ask for `nodesShifted` and `nodesChanged` on every detail: the elements
     * that moved and the elements whose pixels changed, worst first. Off by
     * default, the shifted list has one entry per moved element.
     */
    shifted?: boolean;
}

export class WatcheroHttpError extends Error {
    readonly status: number;
    readonly body: ApiError | unknown;

    constructor(status: number, body: ApiError | unknown) {
        super(`Watchero API error (${status})`);
        this.name = "WatcheroHttpError";
        this.status = status;
        this.body = body;
    }
}

export interface WatcheroSdk {
    snapshots: {
        create(input: SnapshotRequest, options?: WaitOptions): Promise<SnapshotPollResponse>;
        list(filters?: SnapshotListQuery): Promise<SnapshotListResponse>;
    };
    snapshot: {
        get(id: string, options?: WaitOptions): Promise<SnapshotPollResponse>;
        delete(id: string): Promise<SnapshotDeleteResponse>;
        compare(baseline: string, target: string, options?: CompareOptions): Promise<CompareResult>;
    };
    /**
     * Backward-compatible alias for `snapshot.compare(...)`.
     * Prefer using `snapshot.compare(...)`.
     */
    snapshotCompare: {
        compare(baseline: string, target: string, options?: CompareOptions): Promise<CompareResult>;
    };
}

/**
 * Create a Watchero API client.
 *
 * @example
 * ```ts
 * import { createClient } from "@watchero/sdk";
 *
 * const client = createClient({ apiKey: "wk_..." });
 * const snapshot = await client.snapshots.create({
 *     urls: ["https://example.com"],
 *     viewports: [{ width: 1280, height: 720 }],
 * });
 * ```
 */
export function createClient(options: WatcheroClientOptions): WatcheroSdk {
    // Reached through globalThis because this package carries no Node type
    // definitions, so that it stays usable in the browser
    const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
    // Trailing slashes would double up against the paths
    const root = (options.baseUrl ?? (env?.WATCHERO_API_URL || "https://watchero.io")).replace(/\/+$/, "");

    /**
     * One API call: the answer of a status in `ok` is validated against
     * `schema`, any other status throws a WatcheroHttpError with its body.
     * `waitMs` is the server's wait: the server answers within it (202 while
     * the work goes on), so a call that outlasts it by a minute is a server
     * that will not answer. During a queue outage each call waited for the
     * HTTP client's own 300 s, and a two-capture test ran 15 minutes before
     * it failed.
     */
    const call = async <T,>(
        schema: z.ZodType<T>,
        ok: number[],
        method: string,
        path: string,
        query: Record<string, string | number | boolean | undefined>,
        waitMs?: number,
        body?: unknown,
    ): Promise<T> => {
        const search = new URLSearchParams();
        for (const [key, value] of Object.entries(query)) {
            if (value !== undefined) {
                search.set(key, String(value));
            }
        }
        const response = await fetch(`${root}${path}${search.size > 0 ? `?${search}` : ""}`, {
            method,
            headers: {
                authorization: `Bearer ${options.apiKey}`,
                ...(body === undefined ? {} : { "content-type": "application/json" }),
            },
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: waitMs === undefined ? undefined : AbortSignal.timeout(waitMs + 60_000),
        });
        // A proxy's 502 or 504 page is HTML: it reaches the caller as text
        const answer = response.headers.get("content-type")?.includes("json")
            ? await response.json()
            : await response.text();
        if (!ok.includes(response.status)) {
            const error = CommonSchemas.ApiError.safeParse(answer);
            throw new WatcheroHttpError(response.status, error.success ? error.data : answer);
        }
        return schema.parse(answer);
    };

    const compare = (baseline: string, target: string, options?: CompareOptions) =>
        call(SnapshotCompare.Response, [200], "GET", "/api/v1/snapshots/compare", {
            baseline,
            target,
            timeout: options?.waitMs ?? 30_000,
            // only when asked: servers before 2026-12-06 read shifted=false as true
            shifted: options?.shifted || undefined,
        }, options?.waitMs ?? 30_000);

    return {
        snapshots: {
            create: (input, options) =>
                call(Snapshot.Create.Response, [200, 202], "POST", "/api/v1/snapshots", {
                    timeout: options?.waitMs,
                }, options?.waitMs ?? 30_000, input),
            list: (filters) =>
                call(Snapshot.List.Response, [200], "GET", "/api/v1/snapshots", { ...filters }),
        },
        snapshot: {
            get: (id, options) =>
                call(Snapshot.Detail.Response, [200, 202], "GET", `/api/v1/snapshots/${encodeURIComponent(id)}`, {
                    timeout: options?.waitMs ?? 30_000,
                }, options?.waitMs ?? 30_000),
            delete: (id) =>
                call(Snapshot.Delete.Response, [200], "DELETE", `/api/v1/snapshots/${encodeURIComponent(id)}`, {}),
            compare,
        },
        snapshotCompare: { compare },
    };
}
