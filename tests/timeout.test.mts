/**
 * A call that waits on the server stops a minute past the wait it asked for.
 *
 *   node --test tests/timeout.test.mts
 */
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { type AddressInfo } from "node:net";
import { createClient } from "../src/index.mts";

// during a queue outage the API took each request and never answered: every call
// waited for the HTTP client's own 300 s, and a two-capture test ran 15 minutes
describe("sdk timeout", { timeout: 120_000 }, () => {
    let server: http.Server;
    let baseUrl: string;

    before(async () => {
        server = http.createServer(() => {
            // takes the request, never answers
        });
        await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
        baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    });

    after(() => {
        server.closeAllConnections();
        server.close();
    });

    it("gives up on a server that does not answer a minute past the wait", async () => {
        const client = createClient({ apiKey: "test", baseUrl });
        const started = Date.now();
        await assert.rejects(client.snapshot.get("cm0000000000000000000000", { waitMs: 0 }), (err: Error) => err.name === "TimeoutError");
        const took = Date.now() - started;
        assert.ok(took >= 59_000 && took < 70_000, `took ${took} ms`);
    });
});
