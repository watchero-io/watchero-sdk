/**
 * options.resolve: the addresses to connect to for some of the page's hosts,
 * as a hosting provider knows them for a site behind a proxy or a CDN
 * (Cloudflare). The capture connects there and still names the host (the TLS
 * server name and the Host header), so the origin answers as for any visitor,
 * and what the proxy would have changed on the way is not there.
 *
 * Only public addresses: an address is where the capture servers open a
 * connection, so their own network, the loopback and a cloud's metadata
 * service (169.254.169.254) are refused.
 */
import { z } from "zod";

// IPv4 ranges that are not the public internet (RFC 6890 and its updates)
const IPV4_NOT_PUBLIC: [number, number][] = [
    [0x00000000, 8], // "this network"
    [0x0a000000, 8], // private
    [0x64400000, 10], // carrier-grade NAT
    [0x7f000000, 8], // loopback
    [0xa9fe0000, 16], // link-local, the cloud metadata service
    [0xac100000, 12], // private
    [0xc0000000, 24], // IETF protocol assignments
    [0xc0000200, 24], // documentation
    [0xc0586300, 24], // 6to4 relay anycast
    [0xc0a80000, 16], // private
    [0xc6120000, 15], // benchmarking
    [0xc6336400, 24], // documentation
    [0xcb007100, 24], // documentation
    [0xe0000000, 4], // multicast
    [0xf0000000, 4], // reserved, broadcast
];

function ipv4Number(ip: string): number | undefined {
    // four decimal parts with no leading zeros: "010" is octal to some parsers
    const parts = /^(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})$/.exec(ip)?.slice(1).map(Number);
    if (!parts || parts.some((part) => part > 255)) {
        return undefined;
    }
    return parts.reduce((n, part) => n * 256 + part, 0);
}

/**
 * Whether ip is a public IPv4 or IPv6 address the capture servers may connect
 * to. IPv6: only global unicast (2000::/3), less its documentation, IETF
 * special-purpose (Teredo among them) and 6to4 ranges, which can stand for any
 * IPv4 address; so no loopback, unique-local, link-local, multicast, NAT64 or
 * IPv4-mapped address either.
 */
export function isPublicIp(ip: string): boolean {
    const v4 = ipv4Number(ip);
    if (v4 !== undefined) {
        return !IPV4_NOT_PUBLIC.some(([base, bits]) => Math.floor(v4 / 2 ** (32 - bits)) === Math.floor(base / 2 ** (32 - bits)));
    }
    // IPv6: an IPv4 tail (::ffff:1.2.3.4) is read as its two groups (::ffff:102:304)
    let text = ip;
    const tail = /^(.*:)(\d+\.\d+\.\d+\.\d+)$/.exec(ip);
    if (tail) {
        const n = ipv4Number(tail[2]);
        if (n === undefined) {
            return false;
        }
        text = `${tail[1]}${Math.floor(n / 65536).toString(16)}:${(n % 65536).toString(16)}`;
    }
    if (!/^[0-9a-f:]+$/i.test(text) || (text.match(/::/g) ?? []).length > 1) {
        return false;
    }
    // the eight 16-bit groups: each side of a "::" read on its own, zeros between
    const [head, rest] = text.includes("::") ? text.split("::") : [text, undefined];
    const sides = [head, rest ?? ""].map((part) => (part === "" ? [] : part.split(":")));
    if (sides.flat().some((group) => !/^[0-9a-f]{1,4}$/i.test(group))) {
        return false;
    }
    const [first, last] = sides.map((groups) => groups.map((group) => parseInt(group, 16)));
    const missing = 8 - first.length - last.length;
    if (rest === undefined ? missing !== 0 : missing < 1) {
        return false;
    }
    const [a, b] = [...first, ...Array(missing).fill(0), ...last];
    return (
        (a & 0xe000) === 0x2000 && // global unicast
        !(a === 0x2001 && b < 0x0200) && // 2001::/23, IETF special purpose
        !(a === 0x2001 && b === 0x0db8) && // documentation
        a !== 0x2002 && // 6to4
        !(a === 0x3fff && b < 0x1000) // documentation
    );
}

export const ResolveSchema = z
    .record(
        // a host name as in the URL: no scheme, port or path; the last label starts
        // with a letter, so an IPv4 address is not taken for one
        z
            .string()
            .regex(/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/i, "a host name, as in the URL: no scheme, port or path"),
        z.string().refine(isPublicIp, "a public IPv4 or IPv6 address, without brackets")
    )
    .refine((map) => Object.keys(map).length <= 20, "at most 20 hosts")
    .transform((map) => Object.fromEntries(Object.entries(map).map(([host, ip]) => [host.toLowerCase(), ip.toLowerCase()])));

export type Resolve = z.infer<typeof ResolveSchema>;
