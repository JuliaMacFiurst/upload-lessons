import assert from "node:assert/strict";
import type { TestContext } from "node:test";

const extracts = new Map([
  ["Остров Врангеля", "Остров в Северном Ледовитом океане между Восточно-Сибирским и Чукотским морями."],
  ["Сарир-Каланшо", "Песчаный массив с галечными равнинами в Ливийской пустыне."],
  ["Пустыня Симпсона", "Пустыня в Австралии с длинными параллельными песчаными дюнами."],
  ["Рамлат-эль-Вахиба", "Песчаная пустыня в Омане с продольными дюнами."],
  ["Бенадир", "Прибрежная низменность на юге Сомали вдоль Индийского океана."],
]);

export function mockV2Wikipedia(t: TestContext) {
  // Synthetic API responses exercise retrieval without relying on live page contents.
  const unexpectedRequests: string[] = [];
  t.after(() => assert.deepEqual(unexpectedRequests, []));
  return t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    if (!["ru.wikipedia.org", "en.wikipedia.org"].includes(url.hostname) || url.pathname !== "/w/api.php") {
      unexpectedRequests.push(url.href);
      return new Response(null, { status: 502 });
    }

    const title = url.searchParams.get("titles") ?? "";
    const extract = url.hostname === "ru.wikipedia.org" ? extracts.get(title) : undefined;

    if (url.searchParams.get("list") === "search") {
      return Response.json({ query: { search: [] } });
    }

    return Response.json({
      query: { pages: extract ? { "1": { title, extract } } : { "-1": { title, missing: "" } } },
    });
  });
}
