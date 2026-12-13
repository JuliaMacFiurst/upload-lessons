import type { NextApiRequest, NextApiResponse } from "next";
import { requireAdminSession } from "../../../../../lib/server/admin-session";
import { searchStickerAssets } from "../../../../../lib/server/sticker-assets";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  let supabase;
  try {
    supabase = await requireAdminSession(req, res);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unauthorized";
    return res.status(error instanceof Error && "statusCode" in error && typeof error.statusCode === "number" ? error.statusCode : 500).json({ error: message });
  }

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const search = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const limit = typeof req.query.limit === "string" ? Math.min(200, Math.max(1, Number(req.query.limit) || 80)) : 80;
    if(search.length>160)return res.status(400).json({error:'Search is limited to 160 characters'});
    return res.status(200).json({stickers:await searchStickerAssets(supabase,search,limit)});
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load sticker assets.";
    return res.status(500).json({ error: message });
  }
}
