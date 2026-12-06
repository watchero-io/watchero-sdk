import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Snapshot, SnapshotCompare } from "../src/contract/index.mts";

const ids = { baseline: "cjld2cjxh0000qzrmn831i7rn", target: "cjld2cyuq0000t3rmniod1foy" };

describe("yes/no query parameters", () => {
    it("reads shifted as true only for true and 1, and as false when it is left out", () => {
        const shifted = (value?: string) =>
            SnapshotCompare.Request.parse(value === undefined ? ids : { ...ids, shifted: value }).shifted;
        assert.equal(shifted(), false);
        assert.equal(shifted("false"), false);
        assert.equal(shifted("0"), false);
        assert.equal(shifted(""), false);
        assert.equal(shifted("true"), true);
        assert.equal(shifted("1"), true);
    });

    it("keeps count unset when it is left out, so $count and count fall back on each other", () => {
        assert.equal(Snapshot.List.Request.parse({}).count, undefined);
        assert.equal(Snapshot.List.Request.parse({ count: "false" }).count, false);
        assert.equal(Snapshot.List.Request.parse({ $count: "1" }).$count, true);
    });
});
