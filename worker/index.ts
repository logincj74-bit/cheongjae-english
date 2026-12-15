import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";

// Static files from R2 (Cloudflare deploy without Workers Static Assets).
// Used only when the deploy sets STATIC_FROM_R2=1 and has no ASSETS binding:
// files of dist/client are stored in BUCKET under "static/" by scripts/cloudflare-deploy.mjs.
const TYPES: Record<string, string> = {
  js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8",
  html: "text/html; charset=utf-8", json: "application/json", webmanifest: "application/manifest+json",
  svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif",
  ico: "image/x-icon", mp4: "video/mp4", woff2: "font/woff2", woff: "font/woff", txt: "text/plain; charset=utf-8", pdf: "application/pdf",
};
async function staticFromR2(request: Request, bucket: R2Bucket): Promise<Response | null> {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const path = decodeURIComponent(new URL(request.url).pathname);
  if (path === "/" || path.endsWith("/") || path.includes("..") || path === "/_headers") return null;
  const key = "static" + path;
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") || "");
  let range: R2Range | undefined;
  if (m && (m[1] || m[2])) {
    if (!m[1]) range = { suffix: Number(m[2]) };
    else range = m[2] ? { offset: Number(m[1]), length: Number(m[2]) - Number(m[1]) + 1 } : { offset: Number(m[1]) };
  }
  const object = await bucket.get(key, range ? { range } : undefined);
  if (!object) return null;
  const headers = new Headers();
  headers.set("Content-Type", TYPES[path.split(".").pop()!.toLowerCase()] || "application/octet-stream");
  headers.set("ETag", object.httpEtag);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Cache-Control", path.startsWith("/_next/static/") ? "public, max-age=31536000, immutable" : "public, max-age=0, must-revalidate");
  if (range) {
    const r = range as { offset?: number; length?: number; suffix?: number };
    const offset = r.suffix !== undefined ? Math.max(0, object.size - r.suffix) : r.offset!;
    const length = Math.min(r.suffix !== undefined ? object.size - offset : r.length ?? object.size - offset, object.size - offset);
    headers.set("Content-Range", `bytes ${offset}-${offset + length - 1}/${object.size}`);
    headers.set("Content-Length", String(length));
    return new Response(request.method === "HEAD" ? null : (object as R2ObjectBody).body, { status: 206, headers });
  }
  headers.set("Content-Length", String(object.size));
  return new Response(request.method === "HEAD" ? null : (object as R2ObjectBody).body, { headers });
}

const worker = {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    const e = env as any;
    if (e.STATIC_FROM_R2 === "1" && !e.ASSETS && e.BUCKET) {
      const file = await staticFromR2(request, e.BUCKET);
      if (file) return file;
      e.ASSETS = { fetch: async (req: Request) => (await staticFromR2(new Request(req.url), e.BUCKET)) || new Response("Not found", { status: 404 }) };
    }
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    return runWithConnectorBinding(binding, () => handler.fetch(request, env, ctx));
  },
};

export default worker;
