import type { NextApiRequest, NextApiResponse } from "next";
import { requireAdminSession, getAdminSessionErrorStatus, getAdminSessionErrorMessage } from "@/lib/server/admin-session";
import { z } from "zod";

const TYPES = new Set(["image", "gif", "mp4", "webm", "sticker"]);
const HttpsUrl = z.string().url().refine((value) => { try { return new URL(value).protocol === "https:"; } catch { return false; } });
const MediaResponse = z.object({ items: z.array(z.object({ provider: z.enum(["giphy", "reddit", "imgflip", "pixabay", "pexels", "laplapla"]), providerId: z.string().min(1), type: z.enum(["image", "gif", "mp4", "webm", "sticker"]), media_url: HttpsUrl, preview_url: HttpsUrl, nsfw: z.literal(false) }).passthrough()).max(24), hasMore: z.boolean(), query: z.string(), cached: z.boolean() });
export const config = { api: { bodyParser: { sizeLimit: "16kb" } } };
const requests = new Map<string, { count: number; until: number }>();
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try { await requireAdminSession(req, res); }
  catch (error) { return res.status(getAdminSessionErrorStatus(error)).json({ error: getAdminSessionErrorMessage(error) }); }
  const key = req.socket.remoteAddress || "unknown"; const now = Date.now(); const previous = requests.get(key);
  const entry = previous && previous.until > now ? previous : { count: 0, until: now + 60_000 };
  entry.count += 1; requests.set(key, entry);
  if (entry.count > 30) return res.status(429).json({ error: "Too many requests" });
  const { CREATIVE_MEDIA_INTERNAL_ORIGIN: origin, CREATIVE_MEDIA_INTERNAL_SECRET: secret } = process.env;
  if (!origin || !secret || secret.length < 32) return res.status(503).json({ error: "Media search is not configured" });
  let endpoint: URL;
  try { endpoint = new URL("/api/internal/creative-media-search", origin); }
  catch { return res.status(503).json({ error: "Media search is not configured" }); }
  if (endpoint.protocol !== "https:" || endpoint.port || endpoint.username || endpoint.password || endpoint.search || endpoint.hash
      || !["laplapla.com", "www.laplapla.com"].includes(endpoint.hostname)) return res.status(503).json({ error: "Media search origin is not allowed" });
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) return res.status(400).json({ error: "Invalid request" });
  const { query, lang, limit, offset, types } = body;
  if (typeof query !== "string" || !query.trim() || query.length > 160 || !["ru", "en", "he"].includes(lang)
    || !Number.isInteger(limit) || limit < 1 || limit > 24 || !Number.isInteger(offset) || offset < 0 || offset > 216
    || (types !== undefined && (!Array.isArray(types) || types.length > 5 || !types.every((type) => TYPES.has(type))))) return res.status(400).json({ error: "Invalid request" });
  const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      body: JSON.stringify({ query: query.trim(), lang, limit, offset, types }), signal: controller.signal, redirect: "error" });
    if (!response.ok) return res.status(502).json({ error: "Media search unavailable" });
    const payload = await response.json();
    const parsed = MediaResponse.safeParse(payload);
    if (!parsed.success || parsed.data.items.length > limit) throw Error("Invalid response");
    return res.status(200).json(parsed.data);
  } catch { return res.status(502).json({ error: "Media search unavailable" }); }
  finally { clearTimeout(timeout); }
}
