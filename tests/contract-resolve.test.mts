import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isPublicIp, ResolveSchema, SnapshotRequestSchema } from "../src/contract/index.mts";

describe("isPublicIp", () => {
    it("takes public IPv4 and IPv6 addresses", () => {
        for (const ip of ["104.21.20.39", "8.8.8.8", "1.1.1.1", "203.0.114.1", "2606:4700:3031::ac43:bf4f", "2a00:1450:4001:82a::200e", "2001:4860:4860::8888"]) {
            assert.equal(isPublicIp(ip), true, ip);
        }
    });

    it("refuses private, loopback, link-local (cloud metadata), CGNAT, multicast and reserved IPv4", () => {
        for (const ip of ["10.0.0.1", "172.16.5.4", "172.31.255.255", "192.168.1.1", "127.0.0.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "192.0.2.10", "198.18.0.1", "203.0.113.5"]) {
            assert.equal(isPublicIp(ip), false, ip);
        }
    });

    it("refuses IPv6 outside global unicast, and the ranges that can stand for any IPv4 address", () => {
        for (const ip of ["::1", "::", "fc00::1", "fd12:3456::1", "fe80::1", "ff02::1", "::ffff:127.0.0.1", "::ffff:8.8.8.8", "::ffff:7f00:1", "64:ff9b::a9fe:a9fe", "2002:a9fe:a9fe::1", "2001::1", "2001:db8::1", "3fff::1"]) {
            assert.equal(isPublicIp(ip), false, ip);
        }
    });

    it("refuses what is not one plain address", () => {
        for (const ip of ["", "localhost", "example.com", "010.0.0.1", "1.2.3", "1.2.3.4.5", "256.1.1.1", "[2606:4700::1]", "2606:4700::1%eth0", "1:2:3:4:5:6:7:8:9", "1::2::3", "12345::1", "0x7f.0.0.1", " 8.8.8.8"]) {
            assert.equal(isPublicIp(ip), false, ip);
        }
    });
});

describe("options.resolve", () => {
    const request = (resolve: unknown) =>
        SnapshotRequestSchema.safeParse({ urls: ["https://example.com/"], viewports: [{ width: 1280, height: 800 }], options: { resolve } });

    it("passes a host-to-address map on, host names in lower case", () => {
        const parsed = request({ "Example.COM": "104.21.20.39", "www.example.com": "2606:4700:3031::AC43:BF4F" });
        assert.equal(parsed.success, true);
        assert.deepEqual(parsed.success && parsed.data.options.resolve, { "example.com": "104.21.20.39", "www.example.com": "2606:4700:3031::ac43:bf4f" });
    });

    it("refuses a private address, a host with a scheme or a port, an IP as the host, and more than 20 hosts", () => {
        assert.equal(request({ "example.com": "169.254.169.254" }).success, false);
        assert.equal(request({ "https://example.com": "104.21.20.39" }).success, false);
        assert.equal(request({ "example.com:443": "104.21.20.39" }).success, false);
        assert.equal(request({ "1.2.3.4": "104.21.20.39" }).success, false);
        const many = Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`h${i}.example.com`, "104.21.20.39"]));
        assert.equal(request(many).success, false);
        assert.equal(ResolveSchema.safeParse({}).success, true);
    });

    it("leaves a request without it as before", () => {
        const parsed = SnapshotRequestSchema.safeParse({ urls: ["https://example.com/"], viewports: [{ width: 1280, height: 800 }] });
        assert.equal(parsed.success, true);
        assert.equal(parsed.success && parsed.data.options.resolve, undefined);
    });
});
