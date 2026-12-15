import "server-only";
import { addBrowser, countBrowsers, registers } from "./traffic-audience";
import type { TrafficEvent } from "./traffic-events";

export function clientFamily(agent: string, tablet = false) {
  const ios = tablet || /iPhone|iPod|iPad/i.test(agent);
  const android = /Android/i.test(agent);
  const device = tablet || /iPad|Tablet|Kindle|Silk\//i.test(agent) || (android && !/Mobile/i.test(agent))
    ? "tablet" : /Mobile|iPhone|iPod|Windows Phone/i.test(agent) ? "phone"
    : /Windows|Macintosh|X11|CrOS|Linux/i.test(agent) ? "desktop" : "other";
  const os = ios ? "iOS / iPadOS" : android ? "Android" : /Windows/i.test(agent) ? "Windows"
    : /Macintosh|Mac OS X/i.test(agent) ? "macOS" : /CrOS/i.test(agent) ? "ChromeOS"
    : /Linux/i.test(agent) ? "Linux" : "other";
  const browser = /MicroMessenger/i.test(agent) ? "wechat" : /Edg(e|A|iOS)?\//i.test(agent) ? "Edge"
    : /OPR\/|Opera/i.test(agent) ? "Opera" : /SamsungBrowser/i.test(agent) ? "Samsung Internet"
    : /Firefox\/|FxiOS\//i.test(agent) ? "Firefox" : /Chrome\/|CriOS\//i.test(agent) ? "Chrome"
    : /Safari\//i.test(agent) ? "Safari" : "other";
  return { device, os, browser };
}

type Profile = ReturnType<typeof clientFamily> & { hour: number; country?: string; province?: string; dbip?: boolean };
type Bucket = Record<string, number>;
type Day = {
  hours: number[]; device: Bucket; os: Bucket; browser: Bucket; country: Bucket; province: Bucket;
  all?: string; fresh?: string; dbip?: boolean;
};
export type RecordedEvent = TrafficEvent & { profile?: Profile };
const dimensions = ["device", "os", "browser", "country", "province"] as const;
function blank(): Day {
  return { hours: Array(24).fill(0), device: {}, os: {}, browser: {}, country: {}, province: {} };
}

export function collectProfiles(events: RecordedEvent[], data?: Day) {
  let all: Buffer | undefined, fresh: Buffer | undefined;
  for (const event of events) {
    if (event.kind !== "view" || !event.profile) continue;
    data ??= blank();
    data.hours[event.profile.hour]++;
    if (event.profile.dbip) data.dbip = true;
    for (const key of dimensions) {
      const value = event.profile[key];
      if (value) data[key][value] = (data[key][value] || 0) + 1;
    }
    if (!event.browser || event.fresh === undefined) continue;
    all ??= registers(data.all);
    addBrowser(all, event.browser);
    if (event.fresh) {
      fresh ??= registers(data.fresh);
      addBrowser(fresh, event.browser);
    }
  }
  if (data && all) data.all = all.toString("base64");
  if (data && fresh) data.fresh = fresh.toString("base64");
  return data;
}

export function profileReport(days: { date: string; profile?: Day }[]) {
  const total = blank();
  const heat = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  const all = registers(), fresh = registers();
  for (const { date, profile } of days) {
    if (!profile) continue;
    if (profile.dbip) total.dbip = true;
    const weekday = (new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7;
    profile.hours.forEach((n, hour) => { heat[weekday][hour] += n; total.hours[hour] += n; });
    for (const key of dimensions) {
      for (const [label, n] of Object.entries(profile[key])) total[key][label] = (total[key][label] || 0) + n;
    }
    if (profile.all) countBrowsers(registers(profile.all), all);
    if (profile.fresh) countBrowsers(registers(profile.fresh), fresh);
  }
  const views = total.hours.reduce((sum, n) => sum + n, 0);
  const visitors = Math.min(views, countBrowsers(all));
  const newcomers = Math.min(visitors, countBrowsers(fresh));
  // A browser first seen this period stays in the new cohort even after returning.
  return { ...total, heat, views, visitors, newcomers, returning: visitors - newcomers };
}
