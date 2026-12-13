import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { analyzeMapStories } from "../lib/server/translation-content.ts";
import { buildHumanTranslationPopulation, buildHumanTranslationExport, filterAndPaginateHumanTranslationRows } from "../lib/translations/human-loop-queue.ts";
import { prepareHumanTranslationImport } from "../lib/server/human-translation-import.ts";

type MapRow = { id: number; target_id: string; content: string };

function mapClient(rows: MapRow[], failure?: string) {
  return {
    from(table: string) {
      assert.equal(table, "map_stories");
      return {
        select(columns: string) {
          assert.equal(columns, "id,target_id,content");
          return {
            order() {
              return this;
            },
            async range(from: number, to: number) {
              return failure
                ? { data: null, error: { message: failure } }
                : { data: rows.slice(from, to + 1), error: null };
            },
          };
        },
      };
    },
  };
}

const mapRows = Array.from({ length: 1250 }, (_, index) => ({
  id: index + 1,
  target_id: `Target ${index + 1}`,
  content: `Рассказ ${index + 1}`,
}));
mapRows[1211] = {
  id: 1212,
  target_id: "Garabogaz Bay",
  content: "МОРЕ, КОТОРОЕ ПРЕВРАЩАЕТСЯ В СОЛЬ\nЗалив Кара-Богаз-Гол",
};

test("map story search covers the whole database, ID, Russian title, partial text and target_id", async () => {
  const sources = await analyzeMapStories(mapClient(mapRows) as never);
  assert.equal(sources.length, 1250);
  const { rows } = buildHumanTranslationPopulation(sources, []);
  for (const query of ["1212", "Кара-Богаз", "МОРЕ, КОТОРОЕ", "Garabogaz", "Garabogaz Bay"]) {
    const result = filterAndPaginateHumanTranslationRows(rows, {
      page: 1, pageSize: 25, status: "needs_translation", contentType: "map_story", search: query,
    });
    assert.deepEqual(result.items.map((item) => item.content_id), ["1212"], query);
  }
  const page = filterAndPaginateHumanTranslationRows(rows, {
    page: 99, pageSize: 25, status: "all", search: "Garabogaz",
  });
  assert.equal(page.page, 1);
  assert.equal(page.total, 1);
});

test("search includes available English and Hebrew translations and combines filters", () => {
  const sources = [
    { contentType: "map_story" as const, contentId: "1212", payload: { content: "Русский" }, sourceHash: "a".repeat(64), characters: 7, searchText: "Garabogaz Bay" },
    { contentType: "artwork" as const, contentId: "art-1", payload: { title: "Картина" }, sourceHash: "b".repeat(64), characters: 7 },
  ];
  const { rows } = buildHumanTranslationPopulation(sources, [
    { content_type: "map_story", content_id: "1212", language: "en", source_hash: sources[0].sourceHash, translation: { content: "Salt bay" } },
    { content_type: "map_story", content_id: "1212", language: "he", source_hash: sources[0].sourceHash, translation: { content: "מפרץ המלח" } },
  ]);
  for (const query of ["Salt", "מפרץ", "Карти"]) {
    const result = filterAndPaginateHumanTranslationRows(rows, { page: 1, pageSize: 25, status: "all", search: query });
    assert.equal(result.total, 1);
  }
  assert.equal(filterAndPaginateHumanTranslationRows(rows, { page: 1, pageSize: 25, status: "complete", contentType: "map_story", search: "מפרץ" }).total, 1);
  assert.equal(filterAndPaginateHumanTranslationRows(rows, { page: 1, pageSize: 25, status: "needs_translation", contentType: "map_story", search: "מפרץ" }).total, 0);
});

test("database failure propagates instead of producing an empty queue", async () => {
  await assert.rejects(() => analyzeMapStories(mapClient([], "database unavailable") as never), /database unavailable/);
});

test("original 1212 export has stable source and hash; isolated import validation rejects tampering", async () => {
  const expected = JSON.parse(readFileSync("diagnostics/translations/map-story-1212-original-contract.json", "utf8"));
  const row: MapRow = { id: 1212, target_id: "Garabogaz Bay", content: expected.items[0].source.content };
  const sources = await analyzeMapStories(mapClient([row]) as never);
  const population = buildHumanTranslationPopulation(sources, []);
  const contract = buildHumanTranslationExport(sources, population.rows, [{ content_type: "map_story", content_id: "1212" }]);
  assert.deepEqual(contract, expected);
  assert.equal(contract.items[0].source_hash, sources[0].sourceHash);
  assert.deepEqual(contract.items[0].source, sources[0].payload);

  const translated = structuredClone(contract);
  translated.items[0].translations.en.content = "The salt bay is a remarkable place.";
  translated.items[0].translations.he.content = "מפרץ המלח הוא מקום מיוחד.";
  assert.equal(prepareHumanTranslationImport(translated, sources).preview.ready, 1);

  const sourceChanged = structuredClone(translated);
  sourceChanged.items[0].source.content += " Изменено";
  assert.equal(prepareHumanTranslationImport(sourceChanged, sources).preview.invalid, 1);
  const hashChanged = structuredClone(translated);
  hashChanged.items[0].source_hash = "a".repeat(64);
  assert.equal(prepareHumanTranslationImport(hashChanged, sources).preview.invalid, 1);
  const idChanged = structuredClone(translated);
  idChanged.items[0].content_id = "1213";
  assert.equal(prepareHumanTranslationImport(idChanged, sources).preview.not_found, 1);
});
