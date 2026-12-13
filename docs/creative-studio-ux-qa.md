# Creative Studio UX: repeatable local acceptance

The editor uses the existing CreativeProject v1, SourceContent, IndexedDB, authenticated admin APIs, ownership/CAS, R2 upload and Library publication pipeline. No SQL changes are required by this UX update.

Optional document extensions: `Page.groups` (one level, IDs refer to existing elements), `Element.name`, `Element.localeTypography` and optional typography mode/size/color/italic/direction. Older documents retain their defaults. Groups are logical selections: grouping never rewrites z-order, including nonadjacent members. Collapsed groups are UI state, never hidden document content. Duplication clones source bindings; grouping retains them. Media attribution is stored in optional `assets[id].source` after the administrator confirms usage rights.

## Automated checks

```sh
node --import tsx --test tests/creative-studio-*.test.ts tests/creative-media-local-search.test.ts tests/library-*.test.ts tests/admin-access.test.ts tests/bedtime-stories-*.test.ts tests/recipe-export-image.test.ts spikes/creative-studio-typography/tests/typography-spike.test.ts
```

## Isolated browser QA

Start `node scripts/creative-studio-browser-harness.mjs`, then run `node scripts/creative-studio-ux-check.mjs`. Set `PLAYWRIGHT_MODULE` to an existing installation if Playwright is outside this checkout; set `CHROME_PATH` to a local Chromium executable when necessary. No package changes are required.

The harness serves the real StudioEditor and the actual global/local CSS and font files on **127.0.0.1:4271**. Project APIs and admin identity are isolated mocks; IndexedDB is real. This is not evidence of production server save or R2 integration. The harness must never be deployed.

To exercise real media providers, start the harness with `STUDIO_QA_LIVE_MEDIA=1` and set the same flag for the browser check. Only this local Node server reads existing provider credentials from `.env.local`. The real media API handler is bundled with mocked admin authorization exclusively inside the test harness. Pexels/Giphy requests are real; the sticker catalog API is a controlled browser fixture. No Supabase writes, R2 writes, publications, migration, or production authorization changes occur.

Artifacts (ignored by Git): `.pilot-reports/creative-studio-ux/report.json`, dark screenshots at 390/768/1280/1536, light screenshot, RU/HE PNGs and preview images. The check decodes PNG dimensions and compares preview/export pixels with a one-pixel antialiasing kernel plus independent text-ink preservation and DOM text-bound checks. PNG capture uses fractional DOM dimensions instead of rounded client dimensions. It exercises background replacement and declining resize, JSON languages, local fonts, manual locale typography, pointer rotation, covered layers, clipboard/input isolation, groups, local reopen and responsive bounds.

## Owner acceptance

1. Open `/admin/creative-studio`; switch dark/light themes and reload.
2. Select text: choose a font, Auto Fit/Manual, size, color, alignment and direction. Switch RU/EN/HE; confirm independent settings and Hebrew RTL. A warning blocks export when text cannot fit.
3. Select a covered layer in the list and drag its overlay. Try all eight resize handles and rotation; Shift snaps rotation to 15° and releases image aspect locking during resize. Check undo/redo.
4. Multi-select with checkboxes or Shift; group, collapse, move, duplicate, remove a member and ungroup. Collapsing must not hide canvas content.
5. Search media tabs, inspect attribution and confirm usage rights before import. GIF/Giphy stickers become a static PNG frame; video remains a preview because the document/export contract is static. Existing 5 MB / 20 MP limits still apply. Own sticker search filters title/path and indexed tags on the server before limiting the response to 200 matching entries; older tagged assets remain discoverable.
6. Save/reopen and export RU/HE. Verify no UI controls appear in PNG. Production save is not exercised by this QA harness.

Keyboard shortcuts use physical codes and are scoped to the editor, outside inputs/dialogs: Ctrl/Cmd+Z, Shift+Z, Y, S, C/V/X/D, G/Shift+G, arrows (1 document px, Shift 10 px), Delete/Backspace, Escape, +/-/0.

## Known verification boundary

The repository-wide TypeScript check has existing errors under `scripts/tmp`; inspect the full output separately and ensure none come from changed files. ESLint may report the existing `no-img-element` performance advisory: canvas images must keep their direct DOM source for export. Final visual quality requires owner acceptance. Do not infer real Supabase/R2 save verification from the isolated browser report.

## Files changed by the professional UX repair

- `components/creative-studio/StudioEditor.tsx`: workspace, text controls, selection overlay, clipboard, groups, media modal, font loading and capture dimensions.
- `pages/admin/creative-studio/studio.module.css`: scoped themes, compact controls, independent scrolling, mobile panels and handles.
- `components/AdminLogout.tsx`: optional localized label; existing callers retain their default behaviour.
- `lib/creative-studio/core.ts`: optional groups, layer names, locale typography, atomic batches and independent source duplication.
- `lib/creative-studio/fonts.ts`, `transforms.ts`: font coverage registry and bounded geometry helpers.
- `lib/creative-studio/import-text.ts`: localized validation messages; import shape remains unchanged.
- `spikes/creative-studio-typography/src/contracts.ts`, `typography.ts`: optional manual styling/direction and line-break/minimum-fit corrections.
- `pages/api/admin/creative-media-search.ts`, `lib/server/media/creativeSearch.ts`, `searchMedia.ts`: local provider orchestration, cache, safety policy, partial failures and Giphy sticker support.
- `pages/api/admin/media/sticker-assets/index.ts`, `lib/server/sticker-assets.ts`: reuse the existing authenticated catalogue with tag filtering before limiting results.
- `scripts/creative-studio-browser-harness.mjs`, `creative-studio-ux-check.mjs`: isolated browser environment and repeatable acceptance.
- `tests/creative-studio-editor-tools.test.ts`, `creative-studio-fonts.test.ts`, `creative-studio-sticker-search.test.ts`, `creative-media-local-search.test.ts`: targeted regressions.

Earlier uncommitted background sizing/import work and unrelated worktree changes were preserved. No migration, ownership/CAS change, public-site edit, commit, push or deployment is part of this repair.
