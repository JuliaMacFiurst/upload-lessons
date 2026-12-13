import { describe, test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { getRemediationBacklogStats, selectNextRewriteBatch } from "../lib/server/mapContentWriter/remediationBacklog.ts";

const supabaseUrl = "https://remediation.test";
const backlog = Array.from({ length: 474 }, (_, index) => ({
  story_id: 1418 + index,
  target_id: `fixture-${index}`,
  map_type: "physic",
  is_approved: index < 324,
  content_version: 1,
  needs_rewrite: true,
}));

function mockRemediationSupabase(t: TestContext, limit?: number) {
  const originalUrl = process.env.SUPABASE_URL;
  const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_URL = supabaseUrl;
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
  t.after(() => {
    if (originalUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
  });

  const requests: Array<{ url: URL; method: string }> = [];
  t.after(() => {
    assert.deepEqual(requests.map(({ url, method }) => [url.pathname, method]), [
      ["/rest/v1/map_story_v2_remediation_backlog", "GET"],
      ...(limit === undefined ? [["/rest/v1/map_stories", "HEAD"]] : []),
    ]);
    const viewQuery = requests[0].url.searchParams;
    if (limit === undefined) {
      assert.equal(viewQuery.get("select"), "story_id,is_approved");
    } else {
      assert.equal(viewQuery.get("order"), "story_id.asc");
      assert.equal(viewQuery.get("limit"), String(limit));
    }
    for (const { url, method } of requests) {
      assert.equal(url.origin, supabaseUrl);
      assert.ok(["GET", "HEAD"].includes(method), `Unexpected method ${method}`);
    }
  });

  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    requests.push({ url, method });

    if (url.pathname === "/rest/v1/map_stories" && method === "HEAD") {
      return new Response(null, { headers: { "Content-Range": "0-493/494" } });
    }

    if (url.pathname === "/rest/v1/map_story_v2_remediation_backlog" && method === "GET") {
      if (limit === undefined) {
        return Response.json(backlog.map(({ story_id, is_approved }) => ({ story_id, is_approved })));
      }

      return Response.json(backlog.slice(0, Number(url.searchParams.get("limit"))));
    }

    return new Response(null, { status: 404 });
  });
}

describe("V2 Remediation Backlog Unit & Audit Tests", () => {
  test("1. getRemediationBacklogStats returns expected counts", async (t) => {
    mockRemediationSupabase(t);
    assert.deepEqual(await getRemediationBacklogStats(), {
      originalDefectiveTotal: 494,
      v2RewrittenTotal: 20,
      remainingBacklogTotal: 474,
      remainingReadyCount: 324,
      remainingDraftCount: 150,
    });
  });

  test("2. selectNextRewriteBatch is pure read-only and returns ordered batch", async (t) => {
    mockRemediationSupabase(t, 20);
    const batch = await selectNextRewriteBatch(20);

    assert.equal(batch.length, 20);
    assert.deepEqual(batch.map((row) => row.story_id), backlog.slice(0, 20).map((row) => row.story_id));
  });

  test("3. Pilot 20 IDs are excluded from remediation backlog", async (t) => {
    mockRemediationSupabase(t, 500);
    const allBacklog = await selectNextRewriteBatch(500);

    assert.equal(allBacklog.length, 474);
    assert.ok(allBacklog.every(({ story_id }) => story_id < 1398 || story_id > 1417));
  });
});
