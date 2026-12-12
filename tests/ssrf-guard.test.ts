import { describe, expect, it } from "vitest";

import {
  assertSafeRemoteUrl,
  isPrivateOrReservedIp,
  PayloadTooLargeError,
  readResponseBytesWithLimit,
  UnsafeRemoteUrlError
} from "@/lib/ssrf-guard";

describe("ssrf-guard", () => {
  it("blocks private, loopback, link-local, metadata, and reserved IPv4 addresses", () => {
    const blocked = [
      "0.0.0.0",
      "10.0.0.1",
      "100.64.0.1",
      "127.0.0.1",
      "127.255.255.254",
      "169.254.169.254",
      "172.16.0.1",
      "172.31.255.254",
      "192.0.0.1",
      "192.0.2.1",
      "192.168.1.1",
      "198.18.0.1",
      "198.51.100.1",
      "203.0.113.1",
      "224.0.0.1",
      "255.255.255.255"
    ];

    for (const ip of blocked) {
      expect(isPrivateOrReservedIp(ip), `expected ${ip} to be blocked`).toBe(true);
    }
  });

  it("allows public IPv4 addresses", () => {
    for (const ip of ["1.1.1.1", "8.8.8.8", "93.184.216.34", "172.32.0.1", "100.128.0.1"]) {
      expect(isPrivateOrReservedIp(ip), `expected ${ip} to be allowed`).toBe(false);
    }
  });

  it("blocks private, loopback, link-local, and embedded-private IPv6 addresses", () => {
    const blocked = [
      "::",
      "::1",
      "fc00::1",
      "fd12:3456:789a::1",
      "fe80::1",
      "fe80::1%eth0",
      "ff02::1",
      "::ffff:127.0.0.1",
      "::ffff:169.254.169.254",
      "::ffff:7f00:1",
      "0:0:0:0:0:ffff:10.0.0.1",
      "64:ff9b::127.0.0.1",
      "64:ff9b::169.254.169.254",
      "2002:7f00:0001::1",
      "2001:db8::1"
    ];

    for (const ip of blocked) {
      expect(isPrivateOrReservedIp(ip), `expected ${ip} to be blocked`).toBe(true);
    }
  });

  it("allows public IPv6 addresses", () => {
    for (const ip of ["2606:4700:4700::1111", "2001:4860:4860::8888", "::ffff:1.1.1.1"]) {
      expect(isPrivateOrReservedIp(ip), `expected ${ip} to be allowed`).toBe(false);
    }
  });

  it("rejects unsafe remote URLs", async () => {
    const unsafeUrls = [
      "http://127.0.0.1:3000/",
      "http://169.254.169.254/latest/meta-data/",
      "http://[::1]:3000/",
      "http://[::ffff:127.0.0.1]/",
      "http://localhost:3000/",
      "http://metadata.google.internal/",
      "http://service.local/icon.png",
      "http://user:pass@1.1.1.1/icon.png",
      "file:///etc/passwd",
      "javascript:alert(1)"
    ];

    for (const url of unsafeUrls) {
      await expect(assertSafeRemoteUrl(url), `expected ${url} to reject`).rejects.toBeInstanceOf(UnsafeRemoteUrlError);
    }
  });

  it("allows direct public IP HTTP(S) URLs", async () => {
    const parsed = await assertSafeRemoteUrl("https://1.1.1.1/favicon.ico");
    expect(parsed.hostname).toBe("1.1.1.1");
  });

  it("enforces streaming byte limits on responses", async () => {
    const small = new Response("hello");
    const smallBuf = await readResponseBytesWithLimit(small, 10);
    expect(smallBuf.toString("utf8")).toBe("hello");

    const declaredLarge = new Response("small", {
      headers: { "content-length": "999" }
    });
    await expect(readResponseBytesWithLimit(declaredLarge, 10)).rejects.toBeInstanceOf(PayloadTooLargeError);

    const streamedLarge = new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array(6));
          controller.enqueue(new Uint8Array(6));
          controller.close();
        }
      })
    );
    await expect(readResponseBytesWithLimit(streamedLarge, 10)).rejects.toBeInstanceOf(PayloadTooLargeError);
  });
});
