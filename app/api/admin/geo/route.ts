import { isIP } from "node:net";
import { auth } from "@/auth";
import { isPrivateOrReservedIp } from "@/lib/ssrf-guard";
import { publicAddress, resolveCity } from "@/lib/traffic-geo";
import { disconnect, geoDetails, startFreeInstall, updateGeo } from "@/lib/geo-update";
import { uploadPart } from "@/lib/geo-upload";

function reply(body: unknown, status = 200) {
  return Response.json(body, {status, headers:{"Cache-Control":"private, no-store"}});
}
async function readBody(request: Request, max: number) {
  if (!request.body || Number(request.headers.get("content-length")) > max) throw new Error("size");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.length;
    if (size > max) { await reader.cancel(); throw new Error("size"); }
    chunks.push(part.value);
  }
  return Buffer.concat(chunks);
}

export async function GET(request: Request) {
  if (!(await auth())?.user) return reply({error:"session"},401);
  return reply({settings:await geoDetails(request.headers)});
}

export async function POST(request: Request) {
  const h = request.headers;
  if (h.get("x-atlas-geo") !== "1" || (h.has("sec-fetch-site") && h.get("sec-fetch-site") !== "same-origin"))
    return reply({error:"origin"},403);
  if (!(await auth())?.user) return reply({error:"session"},401);
  let result: string | undefined;
  const upload = h.get("content-type") === "application/octet-stream";
  try {
    if (upload) {
      if (!await uploadPart(h, await readBody(request,1024*1024))) return reply({partial:true});
      result = "installed";
    } else {
      if (h.get("content-type") !== "application/json") return reply({error:"input"},400);
      const data = JSON.parse((await readBody(request,2048)).toString());
      switch (data?.action) {
        case "free": await startFreeInstall(); break;
        case "test": {
          const manual = typeof data.ip === "string" ? data.ip.trim() : "";
          const own = process.env.NAV_TRUST_PROXY === "true" && publicAddress(h);
          const ip = manual || own || "81.2.69.160";
          if (!isIP(ip) || isPrivateOrReservedIp(ip)) throw new Error("ip");
          const region = await resolveCity(ip);
          return reply({ region, sample:!manual && !own });
        }
        case "enable": {
          const account = typeof data.account === "string" ? data.account.trim() : "";
          const key = typeof data.key === "string" ? data.key.trim() : "";
          if (!/^\d{1,16}$/.test(account) || !/^[!-~]{8,256}$/.test(key)) throw new Error("input");
          result = await updateGeo({account,key});
          break;
        }
        case "sync": result = await updateGeo(); break;
        case "remove": await disconnect(); result = "removed"; break;
        default: return reply({error:"input"},400);
      }
    }
    return reply({settings:await geoDetails(h),result});
  } catch (e) {
    const reason = e instanceof Error ? e.message : "";
    const allowed = ["locked","size","license","quota","older","busy","invalid","edition","ip","input","download","freeDownload","interrupted","redirect","switchProvider"];
    const error = allowed.includes(reason) ? reason : upload ? "invalid" : "failed";
    return reply({error},error==="busy" ? 409 : 400);
  }
}
