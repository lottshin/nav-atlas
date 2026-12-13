import { expect, it } from "vitest";
import { compareChecks, detailsOnly, failureKind, needsLinkReview, recordedFailure, reviewStatus } from "@/lib/link-evidence";
import { verificationKey } from "@/lib/link-verifications";

const at = "2026-12-13T02:00:00Z";
const now = Date.parse(at);
const unavailable = { httpStatus: null, lastCheckedAt: at };
const works = { at, result: "works" as const };
const fails = { at, result: "fails" as const };
const missing = { at, result: "missing" as const };

it("keeps historic connection errors distinct from missing pages and incomplete metadata", () => {
  const legacy = { httpStatus: null, status: "broken" as const };
  expect(reviewStatus(legacy)).toBe("warning");
  expect(needsLinkReview(legacy)).toBe(true);
  expect(detailsOnly({ httpStatus: 200, status: "warning" })).toBe(true);
  expect(needsLinkReview({ httpStatus: 200, status: "warning" })).toBe(false);
  expect(reviewStatus({ httpStatus: 410, status: "broken" })).toBe("broken");
});

it("distinguishes policy, DNS, timeout, and certificate failures without displaying raw errors", () => {
  expect(failureKind(new Error("Remote hostname resolved to a private or reserved address"))).toBe("nonpublic");
  expect(failureKind({cause:{code:"ENOTFOUND"}})).toBe("dns");
  expect(failureKind({cause:{code:"CERT_HAS_EXPIRED"}})).toBe("tls");
  expect(failureKind({name:"TimeoutError"})).toBe("timeout");
  expect(recordedFailure("network:nonpublic")).toBe("nonpublic");
  expect(recordedFailure(null)).toBe("unreachable");
});

it("does not infer a global outage or a block from a failed connection", () => {
  expect(compareChecks(unavailable, {}, now)).toBe("unchecked");
  expect(compareChecks(unavailable, {direct:fails}, now)).toBe("second");
  expect(compareChecks(unavailable, {direct:fails,other:fails}, now)).toBe("inconclusive");
  expect(compareChecks(unavailable, {direct:missing,other:missing}, now)).toBe("missing");
  expect(compareChecks(unavailable, {direct:fails,other:works}, now)).toBe("different");
  expect(compareChecks(unavailable, {direct:works}, now)).toBe("browserOnly");
  expect(compareChecks({ ...unavailable, httpStatus:200 }, {direct:fails}, now)).toBe("serverOnly");
});

it("does not carry old evidence onto a different URL or across the 24-hour window", () => {
  const key = verificationKey({ id: "a", url: "https://example.org/first" });
  expect(verificationKey({ id: "a", url: "https://example.org/next" })).not.toEqual(key);
  const old = { ...fails, at:"2026-12-11T00:00:00Z" };
  expect(compareChecks(unavailable, {direct:old}, now)).toBe("expired");
  expect(compareChecks(unavailable, {direct:old,other:works}, now)).toBe("browserOnly");
});
