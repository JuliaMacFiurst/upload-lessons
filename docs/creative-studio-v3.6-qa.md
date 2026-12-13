# Creative Studio V3.6 — Inherited Composition & Publication Lifecycle

Дата: 30 ноября 2026. Проверка выполнена локально, без production mutations.

**Обновление Owner QA Corrections:** см. дополнение в конце: исправление Blob lifecycle, отдельные draft/publication, JSON V2 и меню «Языки». Результат этого предыдущего дополнения: 191 unit + 12 Library tests, 35 Chrome-сценариев PASS.

**Последнее дополнение Font Fallback & Multi-layer Typography:** 196/196 профильных тестов и 41 браузерный сценарий PASS. Новая локальная функциональность реализована; полный статус V3.6 по прежним архитектурным ограничениям остаётся NOT VERIFIED.

**Статус: NOT VERIFIED для полной готовности.** Реализован и проверен основной локальный workflow наследования и минимального Library draft. Доступ между разными администраторами не является индивидуальным ownership в действующем контракте Library; новая персональная изоляция не внедрялась. Смена категории связанного материала остановлена до атомарного серверного решения. См. ограничения и матрицу проверок ниже. Production-публикация не выполнялась и не заявляется проверенной.

## Первопричины и итоговое поведение

Ранее `localeTypography` содержал полные независимые языковые стили. Синхронизация применяла изменения лишь в момент команды, а сохранённые EN/HE продолжали затенять последующие значения RU. V3.6 разрешает стиль при чтении: RU base + sparse EN/HE overrides. Обычная правка EN/HE больше не является симметричным изменением трёх языков.

Ошибка публикации возникала до загрузки медиа: строгая `publicationMetadataSchema` требовала непустые `title.ru/en/he` и `description.ru/en/he`, а диалог не предоставлял полноценные поля для исправления. В редакторе добавлены шесть полей, локализованные ошибки рядом с ними, slug и существующие категории. Однозначное поле SourceContent типа `title` предлагает реальные переводы, не заменяя уже введённые названия. Описания не генерируются и переводы не подделываются.

## Модель документа и разрешение оформления

- `CreativeProject.inheritanceVersion?: 1` — подтверждённый переход; новые проекты используют его сразу.
- `Element.styleInheritance?: 1` — текстовый слой нового поведения.
- `typography` — RU base. У старого проекта RU может быть прочитан из `localeTypography.ru` при миграции.
- `languageStyles.en/he` — только переопределённые типографические свойства.
- `languageGeometry.en/he` — независимые sparse `x/y/width/height/rotation`.
- `authoredTypography` разрешает намерение пользователя, `typographyFor` дополнительно разрешает совместимый шрифт. Fallback Arial не записывается в overrides.
- `elementForLocale` разрешает геометрию. RU меняет общую базу; EN/HE меняют только соответствующий override.
- Направление задаётся языком; логическое start/end сохраняется. Auto Fit измеряет каждый перевод самостоятельно.
- `publication.files`, `fileHashes`, `fingerprint`, `localSignature` — локальная квитанция связи, повторного использования файлов и определения изменений. Эти рабочие поля не отправляются в публичные данные.

SourceContent, переводы, ids, связи, группы и порядок не дублируются. Нетекстовые слои остаются общими. Языковая геометрия не переносится в новый публичный контракт: при её наличии страница безопасно выбирает существующий режим B.

Старый документ не меняется при открытии: появляется выбор «Наследовать оформление русского текста» / «Сохранить существующее индивидуальное оформление». Первый сбрасывает отличия EN/HE; второй сохраняет различия отдельными overrides. Заблокированные слои сохраняют прежнее оформление. Миграция — одна команда Undo; исходный snapshot сохраняется в существующей локальной истории (до 50 операций). Для долговременного хранения исходного состояния рекомендуется скачать архив до перехода. После сохранения marker предотвращает повторное предложение. Старые архивы и импорт распакованной папки используют прежний валидатор/импортёр, без нового формата хранения.

Панель EN/HE показывает наследуемые/индивидуальные свойства и reset каждого свойства/слоя. Массовый reset группы, страницы или проекта требует подтверждения и выполняется одним Batch. Переключатель симметричной синхронизации удалён. Resolver подключён к холсту, свойствам, измерению/проверке fit, capture, animation и подготовке A/B; PSD получает разрешённые растровые слои.

## Фактическое хранение и жизненный цикл

| Команда | Данные и место | Сеть записи |
|---|---|---|
| Сохранить локальный проект | Полный проект, SourceContent, история в пределах существующего лимита и медиа: IndexedDB этого браузера | Нет |
| Скачать / импортировать файл проекта | `.laplapla.zip`: JSON + исходные локальные медиа; импорт восстанавливает blob из пакета | Нет |
| Сохранить черновик в Library | Только выбранные статичные WebP + минимальные метаданные `bedtime_stories` | Да, после подтверждения |
| Опубликовать | Проверка файлов и строгих метаданных, переход существующего draft в публичный статус | Да, после подтверждения |
| Снять с публикации | Существующая команда Library меняет статус; файлы не удаляются | Да, только по явному действию |

Существующие статусы: `draft`, `archived`, `exported`; каноническая публикация записывает `exported`, `is_published:true`, `publish_date`. Публичная Library также понимает совместимый `published` с флагом публикации. Это не новая система статусов.

1. `/publications` создаёт непубличную техническую запись с уникальным slug.
2. `/publications/:id/media` принимает только конечный статичный WebP, проверяет magic/размеры/MIME, лимит **5 000 000 байт**, статус, авторизацию, CAS и слот страницы; после upload проверяет HEAD.
3. `/publications/:id` повторно читает и проверяет все обязательные R2 объекты. `action:draft` сохраняет завершённую композицию через CAS; `action:publish` дополнительно требует полные публичные метаданные и использует существующий publish helper.
4. Успешный draft содержит все URL в `media`, `cover_image_url`, `exported_image_urls`, `slides[].layers[0]`, реальные тексты/геометрию A либо три картинки B. Это не один технический init без файлов.
5. Receipt сохраняется в локальном проекте. При открытии проверяется серверный timestamp; перед обновлением выполняется ещё одна GET-проверка. Нет обновления произвольной записи по совпадению slug.
6. Неизменившиеся файлы повторно используются по SHA-256 слотов. Изменённые файлы получают новые UUID object keys; старые объекты не перезаписываются. При ошибке остаются attempt/verified slots для retry.
7. Finalization CAS не меняет прежнюю запись при отказе основной записи. Категории при одинаковом наборе больше не переписываются; смена категории связанного материала запрещена до атомарного решения.

Object key: `bedtime_story/<slug>/creative-publication/<publication-id>/<page-number>/<ru|en|he|shared>/<uuid>.webp`. Реальный bucket приходит из существующего `/storage-info`; в изолированном QA это `isolated-qa-bucket`. Секреты и production bucket credentials не читались и не выводились. Dashboard-ссылка используется только из существующей серверной конфигурации.

На сервер не отправляются CanvasDocument, полный SourceContent, история, overrides документа, исходные GIF/video, PSD/ZIP или editor state. В A отправляются лишь разрешённые параметры публичного текста. В B только три готовых WebP страницы. Анимация остаётся локально; для Library пользователь выбирает статичный кадр.

## Доступность черновика

В публичном репозитории проверены `lib/library.ts`, `lib/bedtimeStories.ts`, `pages/library.tsx`, `pages/library/[slug].tsx`, `pages/api/sitemap.xml.ts`. Server-side `isPublicLibraryRow` фильтрует draft до нормализации списка, поиска/категорий и прямого slug lookup. Старые bedtime/sitemap выборки требуют `exported`. Публичный репозиторий менять для V3.6 не потребовалось.

**Скрытие в Library не означает приватность R2.** Bucket имеет публичные URL; соответствующее предупреждение показано перед сохранением draft. ACL/RLS/bucket policy не изменялись.

Авторизация — существующий `requireAdminSession`. Обычный пользователь и неавторизованный запрос отвергаются; приватные legacy Creative Studio записи несовместимы с минимальным endpoint. Однако все допущенные Library administrators используют общую административную модель. Персональное владение новыми минимальными материалами в таблице не задано; утверждать изоляцию одного Library admin от другого нельзя. Для такой гарантии нужно отдельно согласовать ownership-контракт, не подменяя `creative_studio_owner_id` архивом документа.

## Матрица требований

| Требование | Реализация / проверка | Результат | Ограничение |
|---|---|---|---|
| A1–A3: постоянное наследование, RU updates, EN/HE overrides | Core resolver; unit + реальный Chrome старого IDB документа | PASS | — |
| A4: типографика и геометрия | Sparse overrides, HE X изолирован, RU Y наследуется; unit/archive + canvas browser | PASS | Невалидная итоговая геометрия отвергается |
| A5: языки, RTL, Auto Fit, fallback | Динамический fallback без override; unit + мультиязычные регрессии | PASS | Совместимость определяется существующим реестром шрифтов |
| A6: индивидуальный и массовый reset | Property/layer reset, confirmed scope group/page/project, один Batch | PASS | Все варианты массового диалога отдельно в Chrome не перебраны |
| A7: старый документ и оба решения миграции | Реальный legacy JSON в IDB, оба выбора, reload, ZIP, undo unit | PASS | Реальный личный проект владельца не изменялся; проверен эквивалентный fixture |
| A8: единое отображение/export | Resolvers capture/fit/animation/public plan; PNG/JPEG/WebP/PDF/PSD/GIF/WebM регрессии | PASS | Полный pixel-diff всех сочетаний override × формат не выполнялся |
| B1, B4, B5: обязательные поля и ошибки | Шесть editable полей, inline aria-invalid, сохранение ввода; Chrome | PASS | Нестандартные серверные ошибки показывают сообщение сервера; сериализованный Zod заменён понятной ошибкой |
| B2–B3: разделение операций | IDB vs завершённый minimal draft vs publish; network log | PASS | — |
| B6: минимальный A/B | Resolver до raster; per-page выбор; locale geometry вынуждает B | PASS | A/B контракт сохранён |
| B7: законченный серверный draft | Actual handler tests + Chrome draft/admin media/HTTP404 | PASS | Только изолированное хранилище, не production |
| B8: связанный материал и CAS | Receipt GET, update same-id, hashes, local differences, protected published revision | PASS | Персональный ownership между Library admins не предусмотрен |
| B9: draft вне публичных путей | 12 public Library tests, selectors audit, browser HTTP404 | PASS | Прямой публичный R2 URL остаётся доступен |
| B10: publish/unpublish/re-publish | Chrome same-id publish; реальные Library helpers с fake DB для archive/re-publish | PASS | Полный archive/re-publish путь через UI отдельно не прогнан |
| B11: partial failure / retry | Actual API + actual helper unit tests, CAS, immutable keys, linked receipt retry | PASS | Init/загрузки при отказе могут оставить непубличную техническую запись и orphan objects; удаления нет |
| B12: receipt и действия | Название/страницы/режимы/байты/пути, Admin и Publish; статус с местом хранения | PASS | Dashboard только при достоверной конфигурации |
| B13: незавершённая композиция | Local save не блокируется, draft допускает unplaced, publish блокирует непропущенные несвязанные поля | PASS | Невидимый намеренно связанный слой не считается unplaced |
| Смена категории linked draft | Защитный 409 до записи | BLOCKED | Требуется атомарное обновление row/category relation |
| Новая ревизия опубликованного материала | Изменённая публикация защищена от перезаписи | BLOCKED | Нет утверждённого revision-контракта |
| Новая персональная изоляция Library admins | Существующая общая admin-авторизация сохранена | BLOCKED | Требует отдельного ownership решения |
| Production R2/Supabase lifecycle | Не выполнялся согласно ограничениям | NOT VERIFIED | Нужна отдельная авторизованная staging/production приёмка |

## Проверки и доказательства

### Автоматические проверки

- **186/186 PASS** профильных тестов upload-lessons. Включены существующие Creative Studio/Library/Bedtime/authorization и typography spike tests.
- **12/12 PASS** `capybara_tales/tests/library.test.tsx`.
- Scoped ESLint затронутых клиентских/API/test модулей: 0 ошибок, 4 существующих `<img>` warnings. В Library scope: 0 ошибок, 1 `<img>` warning.
- Общий TypeScript upload-lessons: 82 прежние ошибки в `scripts/tmp`; вне этой папки ошибок нет. TypeScript capybara_tales: PASS.
- В `lib/server/bedtime-stories-admin.ts` остаются три прежних lint findings (два `any`, один unused argument); они вне новых строк. Полный lint репозитория не объявляется чистым.
- `git diff --check` в обоих репозиториях: PASS.

Профильная команда:

```sh
node --import tsx --test tests/creative-studio-*.test.ts tests/creative-media-local-search.test.ts tests/library-*.test.ts tests/admin-access.test.ts tests/bedtime-stories-*.test.ts tests/recipe-export-image.test.ts spikes/creative-studio-typography/tests/typography-spike.test.ts
```

Новые `creative-studio-v36.test.ts` проверяют migration/undo, sparse legacy differences, EN size + RU family/color + HE geometry, ZIP restore, draft/public metadata, фактический Library helper CAS/ошибку записи/archive/re-publish, transient font fallback и linked draft retry без новых upload.

`creative-studio-minimal-api.test.ts` исполняет реальные Next handler модули с изолированными auth/R2/database dependencies: unauthorized 401, чужой key, legacy private record, MIME substitution, missing R2/HEAD, stale CAS, lost final success response и completed draft с неполными публичными метаданными. Это не реальная удалённая Supabase/R2 транзакция.

### Chrome harness

Реальный установленный Google Chrome, headless Playwright. Editor, IndexedDB, canvas/layout/fonts, raster export и admin preview component реальные; серверные записи и public QA routes изолированы в harness. QA HTTP404 отдельно не заменяет тест production slug endpoint; реальные публичные selectors проверены тестами публичного репозитория.

Всего **26 PASS** браузерных сценариев (6 + 14 + 6). Артефакты находятся в `.pilot-reports/creative-studio-v36/` и `.pilot-reports/creative-studio-v36-regression/`.

- `report.json`: **6 PASS** — legacy migration, наследование и overrides, reload, ZIP import + actual PNG, метаданные/draft/admin/public404/same-id publish, альтернативная миграция, group inheritance/visibility.
- `network-evidence.json`: local save mutations **0**, create **1**, WebP uploads **6** на две B-страницы, draft public response **404**. Перед публикацией обязательные metadata дополнены, create count остаётся 1, upload count остаётся 6 (assert в script).
- Regression `report.json`: **14 PASS** — JSON paths/errors, content only, sequential lasso, undo/redo, JSON preserves geometry, RU/EN/HE fit, cancellation, local save, static formats, multipage PDF, layer ZIP/PSD, preview pixel comparison, panels, themes/mobile.
- `animation-report.json`: **6 PASS** — GIF/video playback, static warning/cancel/animated alternative, настоящие animated exports, animated preview, local save/reopen animation. GIF/WebM декодированы sharp/ffprobe.

Проверены реальные скачанные файлы: `inherited.laplapla.zip`, `inherited.png`; regression `composition.png/.jpg/.webp` 900×1350, `pages.pdf`, `layers.zip`, `psd.zip`, `animated.gif`, `animated.webm`, `animated.png`. PSD не объявляется проверенным на физическом iPad.

### Матрица C3: уровень проверки серверного жизненного цикла

| Сценарии | Доказательство | Статус |
|---|---|---|
| 1: local save без mutations | Chrome network listener | PASS |
| 2–7: complete draft, bytes/metadata, admin media, public list/slug exclusion | Browser isolated harness + actual handler/helper tests + public Library tests | PASS |
| 8: повторное открытие локального проекта с receipt | Chrome: сохранить IDB после draft, reload/open, открыть серверный черновик, дождаться проверенного draft timestamp | PASS |
| 9–12: update same id, no duplicate, publish no reupload | Client retry unit + Chrome metadata completion/publish same-id | PASS |
| 13: published renderer | Существующие Library renderer tests и V3.5 harness regression | PASS |
| 14–16: archive/files preserved/re-publish | Реальные Library helpers, fake DB | PASS |
| 17–20: upload/write/finalization failure and retry | Actual handler + helper + client tests | PASS |
| 21,23: concurrent change/stale receipt | Actual helper CAS + endpoint + client preflight tests | PASS |
| 22: чужая запись | Unauthorized и private legacy rows запрещены; отдельного private ownership между Library admins нет | BLOCKED |

### Скриншоты

![RU base](../.pilot-reports/creative-studio-v36/ru-base.png)
![EN сохраняет индивидуальный размер](../.pilot-reports/creative-studio-v36/en-override.png)
![HE сохраняет индивидуальную позицию](../.pilot-reports/creative-studio-v36/he-geometry.png)
![Понятные ошибки метаданных](../.pilot-reports/creative-studio-v36/metadata-errors.png)
![Редактируемые RU EN HE метаданные](../.pilot-reports/creative-studio-v36/metadata.png)
![Завершённый draft в admin preview](../.pilot-reports/creative-studio-v36/draft-admin.png)
![Наследование группы и видимость](../.pilot-reports/creative-studio-v36/group-inheritance.png)

## Изменённые файлы этой итерации

Все прежние незакоммиченные изменения сохранены; `git status` содержит и предыдущие итерации. Ниже именно V3.6, а не весь dirty checkout:

- `components/creative-studio/StudioEditor.tsx`
- `lib/creative-studio/core.ts`
- `lib/creative-studio/multilingual-typography.ts`
- `lib/creative-studio/inheritance-copy.ts` (новый)
- `lib/creative-studio/material-metadata.ts` (новый)
- `lib/creative-studio/owner-workflow.ts`
- `lib/creative-studio/publication-plan.ts`
- `lib/creative-studio/publication-request.ts`
- `lib/creative-studio/publication-client.ts`
- `lib/server/bedtime-stories-admin.ts`
- `pages/api/admin/creative-studio/publications/index.ts`
- `pages/api/admin/creative-studio/publications/[publicationId].ts`
- `pages/api/admin/creative-studio/publications/[publicationId]/media.ts`
- `scripts/creative-studio-browser-harness.mjs`
- `scripts/creative-studio-v36-check.mjs` (новый)
- `scripts/creative-studio-v3-animation-check.mjs` (актуализация селекторов принятых команд)
- `tests/creative-studio-v36.test.ts` (новый)
- `tests/creative-studio-minimal-api.test.ts`
- `tests/creative-studio-v32.test.ts` (legacy fixture явно не имеет нового marker)
- `docs/creative-studio-v3.6-qa.md` (новый)

В `capybara_tales` V3.6 файлов не меняла; использованы существующие renderer, filter и tests.

## Оставшиеся ограничения и приёмка владельца

1. Не проверено сохранение именно на реальном удалённом staging/production; ни тестовые production drafts, ни публикации не создавались.
2. Для прав между отдельными администраторами требуется отдельное ownership решение. Нельзя обещать персональную приватность при общем Library admin контракте.
3. После сохранения linked draft смена категории возвращает защитную ошибку. Выберите категорию до первого server save. Atomic category update требует отдельного решения.
4. Изменение уже опубликованного материала блокируется вместо неутверждённой схемы ревизий. Действующая публикация остаётся целой.
5. После неудачных upload могут оставаться непубличные технические записи и невостребованные публичные объекты. Они не удаляются автоматически; attempt позволяет повторить финализацию.
6. SourceContent в local history остаётся доступен в рамках существующего лимита 50 snapshots; архив исходного проекта даёт отдельную долговременную резервную копию.
7. Owner iPad PSD acceptance остаётся внешней проверкой, не выполненной этой итерацией.

Короткий последовательный сценарий:

1. Скачать резервную копию существующего проекта владельца. Открыть локальную копию и выбрать наследование RU; проверить другой вариант на отдельной копии.
2. RU: шрифт A/24/чёрный. EN: размер 20. RU: совместимый шрифт B/красный/30. EN должен сохранить 20; HE — наследовать 30.
3. Изменить HE X/поворот, затем RU Y. Проверить изоляцию X/поворота и наследование Y. Вернуть отдельный override и весь слой к наследованию; проверить Undo.
4. Сохранить локально, закрыть/открыть редактор, экспортировать и импортировать `.laplapla.zip`, проверить три языка и PNG preview.
5. В разрешённой серверной среде выбрать категорию, открыть «Сохранить черновик в Library», заполнить хотя бы реальное название, сравнить A/B и подтвердить. Проверить реальные пути и готовое admin media, отсутствие в Library/по slug.
6. Перезагрузить локальный проект с receipt, проверить серверный статус. Заполнить шесть публичных метаданных, обновить draft, затем опубликовать ту же запись. Сверить id и отсутствие новых upload неизменившихся изображений.
7. Через существующий Library Admin снять публикацию, проверить отсутствие в Library и сохранность файлов, затем опубликовать снова. Не выполнять эти production mutations без отдельного разрешения.

Commit, push, deployment, migration, RLS/ACL и production mutations не выполнялись. Алгоритм лассо, минимальный размер текста, форматы хранения и Visual World Composer не изменялись.

---

## Дополнение: Owner QA Corrections — локальные медиа и JSON V2

Это продолжение V3.6. Актуальные результаты дополнения: **191/191 профильных unit tests**, **12/12 public Library tests**, **35 браузерных сценариев PASS** (9 новых Owner Corrections + 6 основного V3.6 + 14 статичных регрессий + 6 анимационных). Первоначальные числа выше описывают предыдущий прогон. Общий статус полной V3.6 остаётся **NOT VERIFIED** по ранее описанным границам ownership/ревизий/категорий; исправление P0 и новые локальные функции проверены отдельно.

### P0: установленная точка отказа и границы диагноза

Прежний `capturePage` ожидал `img.decode()`, затем передавал DOM в `html-to-image.toBlob`. Внутри `html-to-image/src/embed-images.ts → resourceToDataURL → fetchAsDataURL` выполнялось **новое чтение `img.src` через fetch**. Уже декодированное изображение на холсте не гарантирует, что соответствующий Object URL ещё существует. При освобождённом URL браузер продолжает иметь декодированные пиксели, но повторный fetch получает `net::ERR_FILE_NOT_FOUND`; embedding возвращает пустой источник, а захват отклоняется. Источник в IndexedDB в этот момент может быть полностью исправен.

В Chrome это воспроизведено на реальном фоне и тексте после сохранения/reload/open: URL существующего декодированного изображения освобождён, затем вызван прежний DOM capture (только QA helper). Получены запрос к этому URL, `ERR_FILE_NOT_FOUND` и отклонённый capture. **Серверных mutation-запросов к этому моменту: 0.** Отказ расположен до upload WebP, init draft и записи Supabase. Наличие Blob подтверждено последующим успешным чтением тех же байтов по assetId и сохранением изображений без повторного выбора картинки.

Это подтверждает конкретный дефект зависимости экспортёра от временного DOM URL. **Не установлено, кто освободил именно URL `affe3fda-…` в сессии владельца**: реальная DevTools-сессия/его локальная база не предоставлены, пользовательский документ не изменялся. Нельзя выдавать контролируемое воспроизведение early revoke за доказанный вызов конкретного cleanup в его браузере. В исходном коде открытие уже создавало новые URLs из IndexedDB; одна лишь сохранённая `AssetRef.url` не доказывала потерю источника. Эту гипотезу отдельно проверили fixture с заведомо устаревшим URL `blob:http://localhost:3001/expired-owner-session`.

| Гипотеза | Доказательство / итог | Статус |
|---|---|---|
| Сохранён URL прошлой сессии | В старый документ помещён expired URL; load создаёт рабочий URL из Blob; сохранение больше не хранит blob URLs | PASS |
| Преждевременный revoke | Реальный Chrome reproduce: старый capture отклонён, 0 mutations; новый путь работает | PASS |
| Canvas/export имеют разный жизненный цикл ресурса | Старый экспорт повторно fetch-ил DOM URL; новый получает lease по стабильному assetId | PASS |
| Blob действительно отсутствует | Отдельно удалён тестовый IDB Blob; показаны конкретные имя/страница/слой; восстановление проверено | PASS |
| Восстановление не завершилось | Все IDB reads и lease acquisition await-ятся до decode/capture | PASS |
| Старый registry/snapshot при A/B | Захват не читает `assets[id]` как источник байтов; каждый capture получает собственные Blob | PASS |
| Конкретный cleanup сессии владельца | Недоступны его runtime trace и база | NOT VERIFIED |

### Исправленный жизненный цикл

- `asset-session.ts/acquireMedia` читает исходник только по стабильному assetId через существующий IndexedDB `getAsset`. Истёкшие `AssetRef.url` и URL из DOM не используются как источник байтов.
- Статичные изображения захвата преобразуются в data URL из исходного Blob. Они не требуют повторного fetch Object URL в `html-to-image`. GIF frame decoder получает тот же Blob напрямую.
- Для видео capture/animation создают собственные Object URLs и удерживают их до завершения seek/render/encoding. Lease освобождается в `finally`, в том числе при ошибке. Unit тест проверяет действительность video URL до release и недоступность после release; повторный release безопасен.
- A/B candidate background передаётся data URL из подготовленного WebP, не ссылкой на освобождаемый внешний объект.
- Живой реестр холста перед экспортом/preview/подготовкой восстанавливается из исходников. При замене реестра прежние принадлежащие редактору URLs освобождаются после обновления DOM; при unmount освобождаются текущие. Отключения revoke и бесконечных fetch retry нет.
- `storage.ts/withoutTemporaryMediaUrls` очищает временные `url`/`posterUrl` при сохранении и чтении рабочего документа, включая snapshots истории. Исходные bytes остаются в прежнем assets store; ids, геометрия, тексты и сама старая входная структура не изменяются на месте.
- При отсутствующем Blob проект всё равно открывается. Красный блок показывает имя, страницу и слой; можно выбрать оригинальный файл или соответствующий `media/<assetId>` из распакованного архива. Проверяются MIME/magic, размеры и декодирование; `putAsset` записывает источник под тем же id. Документ и SourceContent не пересоздаются. В Chrome сравнили весь сохранённый `document` до и после восстановления: совпадает.

### Этапы и диагностика

Добавлены локализованные этапы: восстановление источников, композиция, A/B, WebP, metadata, R2 upload, Supabase init, draft finalization, publication. Ошибки источников содержат конкретное имя/страницу/слой и действие восстановления; формат/размер, CAS, отсутствие доступа, занятый slug и неподдерживаемое изменение связанного материала различаются. Успех показывается только после ответа finalization.

Технический журнал отделён от текста интерфейса: `console.warn('creative-studio-operation', …)` и до 20 записей `creative-studio-diagnostics` в localStorage. Сохраняются только timestamp, этап и имя класса ошибки. Нет URLs, тела документа, HTTP headers, токенов или произвольного серверного сообщения. В отсутствие localStorage операция продолжает корректно выдавать сообщение пользователю.

Init Supabase и R2 остаются отдельными операциями. Для финального endpoint сообщение обозначает финализацию draft/publish: атомарность Supabase+R2 не заявляется. Нового серверного transaction-контракта в дополнении нет.

### Черновик и публикация

Отдельные команды и заголовки:

- «Сохранить черновик в Library» → **«Сохранение черновика»** → подготовка A/B → размеры/файлы → **«Сохранить черновик»**. Запрос имеет `action:draft`.
- «Опубликовать в LapLapLa» → **«Публикация в LapLapLa»** → отдельное подтверждение публичной доступности. Отмена подтверждения не отправляет `action:publish`.
- Если receipt отсутствует или локальная версия отличается, предлагается сначала сохранить актуальный draft. Прямая публикация сохранена из основного задания, но только после отдельного явного подтверждения.
- После draft показаны место сохранения, пути, размеры, статус и ссылка в Library Admin. Никакой скрытой публикации при draft нет.

В изолированном Chrome сценарии: первый draft создал одну запись и три WebP. После изменения русского цвета обновлялся тот же id. Искусственный 503 финализации не менял GET receipt предыдущего успешного draft; повторная подготовка/сохранение завершилась без создания новой записи. Перед неизменённой публикацией число upload не увеличилось. Snapshot предыдущего материала и непубличный статус при отказе проверены; удалений R2 не выполнялось.

### Единый JSON содержания и metadata

[Полная документация формата](creative-studio-content-json.md).

Внешний V2: `{schemaVersion:2, metadata?:{title?:{ru,en,he}, description?:{ru,en,he}, slug?:string}, items:[…]}`. Это не новая версия CanvasDocument или ZIP. Унаследованы ограничения items: типы `title/subtitle/body/list`, ids, порядок, страницы и три перевода. Новая metadata использует прежний `project.library`.

Импорт, меню «Языки», draft и publication обращаются к этому одному объекту. Metadata не попадает в очередь и не создаёт текстовых слоёв. В структурированном JSON preview metadata отдельно доступна по точным путям; duplicate values проверены тестом. Копирование примера не меняет исходный текст JSON; браузерный тест перехватывает clipboard adapter, не записывая реальный пользовательский clipboard.

Старый JSON без metadata не очищает project.library. Для отличающихся заполненных значений подтверждается замена; отмена оставляет весь импорт неприменённым. Некорректные языки, значения, slug, версии и неизвестные поля блокируют импорт до первого документа-командного изменения. Items + страницы + metadata применяются одним Batch Undo/Redo.

Metadata проверена после IndexedDB save/reopen, ZIP import и восстановления распакованной папки. При импортировании ZIP связь с исходной серверной записью по-прежнему удаляется, project/media ids независимы. **Названия, описания и авторский slug теперь сохраняются**, вместо молчаливой замены slug техническим именем. Если slug уже занят, для новой публикации требуется выбрать другой; существующая уникальность сервера сохранена. QA перед server save копии задаёт другой slug и не выдаёт отсутствие проверки uniqueness в mock storage за разрешение дубликатов в production.

### Матрица дополнения

| Требование | Проверка | Результат | Ограничение |
|---|---|---|---|
| 1.1: точка `Failed to fetch`, этап отказа | Реальный Chrome legacy DOM capture с revoked URL; network event и 0 mutations | PASS | Источник revoke в личной сессии владельца не установлен |
| 1.2: стабильные bytes и корректный release | Scoped acquireMedia; IDB/data URL/owned video lease; browser + unit | PASS | Требуются исходные bytes в IDB либо восстановление из файла |
| 1.3: старые документы и действительно missing Blob | Legacy reload/open; missing IDB asset; targeted file repair, document equality, decoded repaired PNG | PASS | Пользовательский личный документ не изменялся |
| 1.4: этапы/ошибки/журнал | RU/EN/HE copy, stage callbacks, 503 finalization warning; local diagnostic ring | PASS | Полный remote Supabase trace не выполнялся |
| 2: разные операции, заголовки, подтверждения | Скриншоты и native confirmation cancel/accept; mutations counted | PASS | Прямая публикация по отдельному подтверждению оставлена совместимой |
| 3.1–3.2: V2 и распределение | Parser unit + browser source/metadata/lasso | PASS | Metadata optional; при наличии localized объекта требуются все три строковых ключа |
| 3.3–3.4: «Языки» и единый источник | Editable fields, completeness, shared draft values; IDB/ZIP/folder tests | PASS | — |
| 3.5–3.6: compatibility/validation | Legacy import, cancel replacement, malformed metadata, one Batch, duplicate paths | PASS | Не создаются фиктивные переводы |
| 3.7: docs и copy example | Документация + browser clipboard adapter; original input unchanged | PASS | Системный clipboard в QA не менялся |
| 4: основной media save/reload/open/export/draft | Настоящие PNG/Blob/IDB, decoded WebP, complete admin payload, subsequent update, ZIP | PASS | API/storage изолированы |
| Основная V3.6 | 6 browser inheritance/receipt/group regressions + profile unit + static/animation checks | PASS | Ранее описанные architecture blockers остаются |
| Production server save | По запрету не запускался | NOT VERIFIED | Не считать isolated API реальным production |

### Артефакты и результаты

- `scripts/creative-studio-v36-owner-check.mjs`: **9 PASS**, `errors:[]`.
- `.pilot-reports/creative-studio-v36-owner/network-evidence.json`: ожидаемый старый capture `rejected`; mutations до него 0; **3** фактически загруженных и обратно прочитанных WebP проверены sharp, **320×400**, с цветом реального фона в пикселях. После исправления неожиданных Blob fetch failures: **0**.
- Полный draft виден в реальном admin preview component; QA public slug возвращает 404. Сохранены настоящие `draft-0.webp`, `draft-1.webp`, `draft-2.webp`, `repaired.png`, `background.png`, `.laplapla.zip` и распакованная папка.
- 6 основного V3.6 сценариев — PASS (`.pilot-reports/creative-studio-v36/report.json`).
- 14 статичных регрессий и 6 анимационных — PASS (`.pilot-reports/creative-studio-v36-owner-regression/`). Включены lasso, undo/redo, геометрия, RTL/fit, группы, preview, PNG/JPEG/WebP/PDF/PSD, GIF/WebM, themes/mobile.
- **191/191** profile tests upload-lessons; **12/12** public Library tests.
- Scoped ESLint: 0 errors, 4 существующих img warnings. TypeScript: прежние 82 ошибки только `scripts/tmp`, новых ошибок затронутых модулей нет. Public TypeScript оставался чистым; public source не менялся. `git diff --check` — PASS.

![Меню Языки и единые метаданные](../.pilot-reports/creative-studio-v36-owner/languages.png)
![Отдельное сохранение draft](../.pilot-reports/creative-studio-v36-owner/save-draft.png)
![Отдельная публикация](../.pilot-reports/creative-studio-v36-owner/publish.png)
![Готовый draft в Library Admin](../.pilot-reports/creative-studio-v36-owner/draft-admin.png)
![Конкретное отсутствующее медиа](../.pilot-reports/creative-studio-v36-owner/missing-source.png)

### Изменённые файлы дополнения

- `components/creative-studio/StudioEditor.tsx`
- `components/creative-studio/JsonContentEditor.tsx`
- `lib/creative-studio/asset-session.ts` — новый scoped media reader
- `lib/creative-studio/operation-diagnostics.ts` — новые stage/error messages и безопасный журнал
- `lib/creative-studio/owner-corrections-copy.ts` — новые RU/EN/HE подписи
- `lib/creative-studio/storage.ts`
- `lib/creative-studio/project-package.ts`
- `lib/creative-studio/import-text.ts`
- `lib/creative-studio/content-workflow.ts`
- `lib/creative-studio/publication-client.ts`
- `pages/admin/creative-studio/studio.module.css` — локальный compact metadata style
- `scripts/creative-studio-browser-harness.mjs` — QA-only старый capture probe и соответствие действующему media update contract
- `scripts/creative-studio-v36-owner-check.mjs` — новый browser suite
- `scripts/creative-studio-v36-check.mjs`, `scripts/creative-studio-v35-regression.mjs` — актуальные подписи/подтверждения
- `tests/creative-studio-v36-owner.test.ts` — 5 новых unit tests
- `docs/creative-studio-content-json.md` — новый формат импорта
- `docs/creative-studio-v3.6-qa.md` — это дополнение

Связанный публичный репозиторий не изменялся. Все прошлые незакоммиченные изменения сохранены. Production mutations, migrations/RLS/ACL, удаление R2, commit, push и deployment не выполнялись.

### Повторная пользовательская приёмка дополнения

1. На существующем локальном проекте скачать резервную копию, затем reload/open. Проверить фон и текст. Не переимпортировать картинки, если они корректно восстановились из IDB.
2. Открыть «Языки»: проверить названия/описания/slug. Импортировать пример V2 на отдельной копии и проверить независимость metadata.title от заголовка на картинке.
3. Выполнить «Сохранить черновик в Library» только в отдельно разрешённой серверной среде. Убедиться в заголовке «Сохранение черновика», дождаться A/B, проверить конечные размеры/пути и нажать «Сохранить черновик». Открыть готовое медиа в Admin и проверить отсутствие в публичной Library.
4. Изменить оформление RU, обновить тот же draft и проверить id. Затем отдельно открыть публикацию и сначала отменить подтверждение — материал должен остаться draft.
5. Скачать ZIP, перенести/импортировать или восстановить распакованную папку. Проверить metadata, фон, наследование и PNG. Если нужна отдельная server-копия, выбрать свободный slug.
6. Если источника действительно нет, использовать адресное восстановление файла из архива. Проверить, что геометрия/ids/тексты не изменились. Реальный production workflow и персональные права между Library admins остаются отдельной проверкой/архитектурной границей основного отчёта.

---

## Дополнение: Font Fallback & Multi-layer Typography

**Статус этого локального дополнения: PASS.** Основные архитектурные ограничения полной V3.6, описанные выше, не изменены. Новых полей CanvasDocument, новых store IndexedDB, форматов ZIP/JSON или серверных контрактов не добавлено.

### Проверенные файлы шрифтов

Покрытие проверено по `cmap`, а не по имени семейства. `font-coverage.ts` генерируется из реальных файлов скриптом `scripts/creative-studio-font-coverage.ts`; для каждого файла сохраняются SHA-256 и диапазоны Unicode. Unit test сверяет хеши локальных файлов с манифестом. Существующий тест независимо проверяет полные алфавиты, включая Ё/ё и конечные формы HE. Для Amatic SC используются общие поддерживаемые символы Regular и Bold. Runtime дополнительно проверяет символы конкретного текста.

| Семейство | Проверенный файл | RU | EN | HE |
|---|---|---|---|---|
| Arial | `/System/Library/Fonts/Supplemental/Arial.ttf` на QA Mac | Да | Да | Да |
| Georgia | `/System/Library/Fonts/Supplemental/Georgia.ttf` на QA Mac | Да | Да | Нет |
| Nunito | `assets/fonts/Nunito-VariableFont_wght.ttf` | Да | Да | Нет |
| Varela Round | `assets/fonts/VarelaRound-Regular.ttf` | Нет | Да | Да |
| Caveat | `assets/fonts/Caveat-VariableFont_wght.ttf` | Да | Да | Нет |
| Amatic SC | `assets/fonts/AmaticSC-Regular.ttf`, `AmaticSC-Bold.ttf` | Да | Да | Да |
| Pacifico | `assets/fonts/Pacifico-Regular.ttf` | Да | Да | Нет |
| Hachi Maru Pop | `assets/fonts/HachiMaruPop-Regular.ttf` | Да | Да | Нет |
| Rampart One | `assets/fonts/RampartOne-Regular.ttf` | Да | Да | Нет |
| Rubik Doodle Shadow | `assets/fonts/RubikDoodleShadow-Regular.ttf` | Да | Да | Да |

«Да» здесь означает полный основной алфавит. Для смешанного текста, пунктуации и диакритики используется проверка фактических codepoints. Манифест охватывает BMP проверенных файлов; вне проверенного покрытия нельзя обещать поддержку. Системные Arial/Georgia на других ОС не подменяются скачанными файлами; конкретные системные файлы и их метрики на Windows/Linux не проверены. В CI без `/System/…` хеши системных файлов не требуются, хеши всех поставляемых локальных файлов проверяются обязательно.

### Fallback и интерфейс

`resolveFont` применяет выбранное семейство, если оно покрывает фактический текст и не признано недоступным. В противном случае RU/EN используют Arial; HE сначала Varela Round, затем Arial. Например, HE-текст, содержащий только латиницу, может остаться в Nunito: fallback не включается только из-за языкового кода HE.

Результат resolver вычисляется при чтении. Автоматически выбранная замена не записывается в `languageStyles`, базу RU или пользовательское семейство. Смена RU повторно разрешает наследуемые семейства; явный HE override остаётся независимым. Auto Fit и геометрия продолжают разрешаться отдельно для каждого языка.

Font loading отслеживает отклонённый `document.fonts.load`, отсутствие зарегистрированного custom FontFace и неизвестное семейство. При недоступности выбранного/запасного файла выполняется повторное разрешение с доступным fallback, а вместимость пересчитывается без изменения документа. HTTP404 Varela проверен в отдельной вкладке реального Chrome.

Список шрифтов показывает `RU/EN/HE` из проверенного реестра. Семейство в single/group/bulk selector — выбранное/наследуемое, а фактически применённое показано отдельно (`Nunito → Varela Round · HE`). Успешная замена находится в панели свойств как нейтральное `role=status`. Недоступный файл и отсутствие проверенного покрытия — красные `role=alert`; предупреждения fit сохраняют прежний красный стиль.

### Единое выделение и массовые команды

Существующий checked-id набор расширен, а не заменён вторым bulk store. Обычный клик имени выбирает один слой и соответствующую галочку; Shift выбирает диапазон видимых строк дерева. Cmd/Ctrl добавляет или исключает отдельные строки. Свёрнутые дочерние строки не входят в диапазон, скрытые на холсте, но видимые в дереве строки входят. Галочки, выбор группы и «Отметить все» работают с тем же набором. При смене страницы набор очищается.

Панель «Общая типографика» появляется при множественном выборе. Она показывает количество текстов и доступных для изменения текстов, mixed values и все требуемые свойства: семейство, размер, Auto Fit/Manual, цвет, вес, курсив, line height, letter spacing и logical align. Нетекстовые и locked элементы не получают команды типографики.

Каждая правка формирует один Batch существующих `UpdateTypography` commands. Передаются только затронутые пользователем свойства (`forceProperties`), а не полный эффективный стиль. Смена семейства больше не подставляет новый вес/курсив/размер автоматически. Для Auto Fit изменение заданного размера меняет ограничение `maxFontPx`; для Manual — `fontPx`. Измеренный размер другого языка не копируется. В RU меняется база; EN/HE получают sparse overrides только своих изменённых свойств. Направление письма остаётся производным от языка, не добавляется в RU в результате посторонней правки.

Изменённые тексты добавляются в существующий список fit-проверок по всем языкам, включая скрытые затронутые слои; ошибки не прячутся. Массовая команда отменяется одним Undo и восстанавливается одним Redo. Individual reset V3.6 и групповые команды сохранены.

### Матрица обязательных проверок

| № | Проверка | Доказательство | Результат |
|---|---|---|---|
| 1 | Nunito RU/EN, Varela HE | Actual cmap + Chrome computed fonts и загруженные FontFaces | PASS |
| 2 | Varela RU → Arial | Unit + Chrome выбранное семейство / фактический font | PASS |
| 3 | Смена базы после fallback | Nunito → Varela → Amatic → Nunito, переключение HE в Chrome | PASS |
| 4 | Явный HE-шрифт сохранён | Явный Arial HE, последующая правка RU; unit + Chrome | PASS |
| 5 | Shift-клик диапазона | 5 видимых строк, включая графику и locked text | PASS |
| 6 | Cmd/Ctrl несмежные строки | Cmd — реальное Chrome pointer interaction на macOS; Ctrl — DOM click с ctrlKey | PASS |
| 7 | Совместимость галочек | Снятие галочки меняет тот же selected-id набор | PASS |
| 8 | Шрифт без группы | 0 групп до/после bulk; 3 editable текста меняются | PASS |
| 9 | Только затронутое свойство | Сравнение сохранённого `typography` каждого слоя до/после family-only change, кроме family | PASS |
| 10 | Смешанный выбор / locked | 4 выбранных текста, 3 editable, графика и locked не меняются | PASS |
| 11 | Массовые RU/EN/HE | RU color, HE-only color, EN-only line height, unit sparse commands | PASS |
| 12 | Индивидуальные overrides | Сохранён HE family override при RU updates; новые color overrides содержат только color | PASS |
| 13 | Undo/Redo | Реальный single Undo/Redo bulk family + точное восстановление unit snapshots | PASS |
| 14 | IndexedDB reload/open | Размер, цвет, вес, italic, интервалы, align и HE override после reload | PASS |
| 15 | Preview/export | HE preview 600px и фактический PNG; static/PSD/PDF regression, GIF/WebM regression | PASS |
| 16 | Группы/delete/DnD | 7 сценариев существующего V3.3 harness, включая protected delete и сохранность общих медиа | PASS |
| Доп. | Varela недоступен | Изолированный font request HTTP404, Arial и красный alert с именем Varela | PASS |

Физический Windows Chrome для Ctrl-клика не запускался (**NOT VERIFIED**); не выдаётся за такую проверку синтетический ctrlKey event. macOS Ctrl+pointer обычно открывает системное контекстное меню, поэтому основное ручное действие на этом устройстве — Cmd.

### Результаты проверок

- **196/196 PASS** профильных unit tests. Добавлены 5 тестов fallback/availability/cmap hashes, sparse bulk commands, атомарной истории и видимого диапазона. Два прежних HE-ожидания обновлены с Arial на Varela согласно новой утверждённой политике; сами проверки сохранены.
- `scripts/creative-studio-v36-font-bulk-check.mjs`: **8 PASS**, `errors:[]`.
- `scripts/creative-studio-v33-check.mjs`: **7 PASS**. Старое ожидание сохранения галочек после обычного клика заменено новым требованием одиночного выбора; перед группированием тексты явно выбираются заново.
- `scripts/creative-studio-v36-check.mjs`: **6 PASS**, legacy migration / inheritance / overrides / archive / receipt / group font / group visibility.
- `scripts/creative-studio-v35-regression.mjs`: **14 PASS**, JSON, lasso, history, geometry, RU/EN/HE fit, PNG/JPEG/WebP, PDF, PSD/layer ZIP, preview/export pixel comparison, themes/mobile.
- `scripts/creative-studio-v3-animation-check.mjs`: **6 PASS**, GIF/video playback, actual GIF/WebM export, animated preview и IDB reopen.
- Всего в этом дополнении: **41 PASS** браузерных сценариев (8 + 7 + 6 + 14 + 6), изолированные API, без production mutations.
- Scoped ESLint: 0 errors, 4 прежних `<img>` warnings. TypeScript затронутых модулей: без ошибок; общий репозиторий сохраняет 82 прежние ошибки `scripts/tmp`. `git diff --check`: PASS.

Артефакты: `.pilot-reports/creative-studio-v36-font-bulk/`, `.pilot-reports/creative-studio-v33/`, `.pilot-reports/creative-studio-v36/`, `.pilot-reports/creative-studio-v36-font-regression/`. В частности, `he.png` — настоящий декодированный PNG 600×800. Production-публикация и физический iPad не проверялись и не требовались этим дополнением.

![Выбранные тексты, графика и locked слой; общая типографика](/Users/julia_mac/AI-Workspace/dev/upload-lessons/.pilot-reports/creative-studio-v36-font-bulk/multiple-typography.png)
![HE и нейтральная подстановка Varela](/Users/julia_mac/AI-Workspace/dev/upload-lessons/.pilot-reports/creative-studio-v36-font-bulk/he-varela.png)
![Отдельная массовая правка EN](/Users/julia_mac/AI-Workspace/dev/upload-lessons/.pilot-reports/creative-studio-v36-font-bulk/bulk-en.png)
![Недоступный Varela: проверенный Arial и красное предупреждение](/Users/julia_mac/AI-Workspace/dev/upload-lessons/.pilot-reports/creative-studio-v36-font-bulk/unavailable-font.png)

### Файлы этого дополнения

- `components/creative-studio/StudioEditor.tsx`
- `components/creative-studio/BulkTypography.tsx` — новый компонент внутри существующей панели свойств
- `lib/creative-studio/fonts.ts`
- `lib/creative-studio/font-coverage.ts` — сгенерированный cmap-манифест
- `lib/creative-studio/multi-selection.ts` — правила существующего selected-id набора
- `lib/creative-studio/core.ts`
- `lib/creative-studio/multilingual-typography.ts`
- `lib/creative-studio/owner-workflow.ts`
- `lib/creative-studio/publication-plan.ts` — разрешённый шрифт по фактическому тексту, без изменения публичного контракта
- `scripts/creative-studio-font-coverage.ts`, `scripts/lib/font-cmap.ts`
- `scripts/creative-studio-v36-font-bulk-check.mjs`
- `scripts/creative-studio-v33-check.mjs`
- `tests/creative-studio-v36-font-bulk.test.ts`
- `tests/creative-studio-v32.test.ts`, `tests/creative-studio-v36.test.ts` — новые ожидаемые HE fallback values
- `docs/creative-studio-v3.6-qa.md`

Все прошлые незакоммиченные изменения сохранены. Серверный контракт, данные Supabase/R2, ZIP, JSON V2, IndexedDB schema, геометрия лассо и Visual World Composer не изменялись. Commit/push/deployment не выполнялись.

Короткая приёмка: выбрать Nunito в RU → переключиться на HE и увидеть Varela с нейтральной подсказкой; задать явный HE-шрифт и проверить его после RU-изменения; выбрать диапазон имён Shift, добавить несмежный слой Cmd/Ctrl, поменять один bulk-параметр, проверить locked и нетекстовые слои; Undo/Redo; сохранить, reload/open, проверить HE preview и PNG.

---

## Дополнение: Public Library Image Localization Fix

**Статус: PASS — готово к deployment публичного проекта после подтверждения владельца.** Deployment, commit и push не выполнялись. Это готовность данного исправления reader; прежние границы полной V3.6 не переопределяются.

### GitHub main и локальная версия

30 ноября 2026 прочитан фактический [GitHub main `lib/library.ts`](https://github.com/JuliaMacFiurst/laplapla/blob/main/lib/library.ts). В нём `mediaUrl` берётся из `localizedMedia(row.media, locale).url`, а `getLocalizedBedtimeStoryPages` используется только для slideshow. Общая RU `cover_image_url` также имеет приоритет для image preview. Поэтому `en-01`/`he-01` в записи одиночного изображения игнорируются.

Локальный публичный репозиторий уже содержит основной B-fix в **существовавшем до этой задачи HEAD `2fa1c74` (`fix(library): render localized Creative Studio images`)**. Этот commit не создавался в рамках текущей задачи. Локально `image.mediaUrl` и `previewUrl` уже используют первый канонический экспорт выбранного языка. Повторная реализация этого исправления не добавлялась.

Также до начала задачи в checkout уже были незакоммиченные `creative-publication-v1` reader/renderer, `PublicationPage.tsx`, `lib/creative-publication.ts`, изменения LibraryExperience/CSS и старые тесты. Они сохранены и проверены в составе локального build.

Дополнительно исправлены два обнаруженных регрессионных случая:

1. Для image отключён **slideshow-only legacy cover fallback** в существующем `getLocalizedBedtimeStoryPages`. Без этого при пустом exported map RU-обложка могла затенять локализованный `media.ru.url`. Канонические exported slots по-прежнему разрешаются тем же существующим helper; второй механизм локализации не создавался.
2. Hero-feature каталога теперь использует существующий `PublicationPage`, если sidecar валиден. Раньше в A он показывал только фон. CSS `.library-hero-feature span` сужен до `.library-hero-feature > span`, чтобы стили подписи не делали строки динамического текста абсолютными, жирными и с тёмным фоном.

Ни одно правило не определяет язык по имени файла или URL: используются ключи `ru-01/en-01/he-01` и `text.locales[locale]`.

### Фактическая опубликованная запись и медиа — read-only

Выполнен один ограниченный SELECT по id и slug в `public.bedtime_stories`:

- id `f3603626-ca79-43a7-bffa-0c3ec22ad56b`;
- slug `diy-chubby-cat-with-sausages`;
- `content_type:image`, `status:exported`, `is_published:true`;
- `media.url`, cover и `slides[0].image_url` указывают на RU;
- exported map содержит три разных URL;
- `slides[0].layers[0]` — валидный `creative-publication-v1`, **mode B**, `texts:[]`, размер 1024×1536.

Запись не изменялась. Публичные объекты прочитаны только GET; загрузок/удалений R2 и production mutation-запросов не было. Fixture `tests/fixtures/creative-studio-cat.json` воспроизводит реальную публичную структуру, а не сокращённый абстрактный row.

| Язык | Реальный URL | HTTP / MIME | Байты | Размер | SHA-256 |
|---|---|---|---|---|---|
| RU | [RU WebP](https://media.laplapla.com/bedtime_story/diy-chubby-cat-with-sausages/creative-publication/f3603626-ca79-43a7-bffa-0c3ec22ad56b/1/ru/c505ce8d-9cd7-4fb0-b170-c21298114f08.webp) | 200 / image/webp | 655322 | 1024×1536 | `11d2baf5fcf1151308933fd01ab029513bbaa158abbcb3d173aae0b0872610bc` |
| EN | [EN WebP](https://media.laplapla.com/bedtime_story/diy-chubby-cat-with-sausages/creative-publication/f3603626-ca79-43a7-bffa-0c3ec22ad56b/1/en/cbddcecc-cb61-48e4-9aef-66776c7009f2.webp) | 200 / image/webp | 637142 | 1024×1536 | `0d644d846ada6eb9c8c3ae70a25a0805e34adc638a874ac76d37e6f2b152ab3d` |
| HE | [HE WebP](https://media.laplapla.com/bedtime_story/diy-chubby-cat-with-sausages/creative-publication/f3603626-ca79-43a7-bffa-0c3ec22ad56b/1/he/97dadce9-9814-4668-9c92-ec1dcdf653dc.webp) | 200 / image/webp | 616760 | 1024×1536 | `e1c878f22f14d927c6ef75fc4b703a3336875a1562a0217b728c3f4397b55635` |

Все три файла декодированы sharp и визуально просмотрены. Проверены **сами тексты**, а не только различие URL/хешей: RU — «Ватная ёлочная игрушка своими руками», EN — «DIY Cotton Ornament», HE — «קישוט מצמר גפן בהכנה עצמית». Материалы и девять этапов также имеют соответствующие языковые версии. Существующие художественные/типографические особенности опубликованных изображений не исправлялись и не перерендеривались.

### Прослеженный контракт

Creative Studio `publication-plan` выбирает A/B; административный `minimal-publication.ts` формирует канонические ключи `<locale>-<page>` и для режима A связывает один shared WebP с тремя языками. Общий `media.url`/cover RU — совместимое основное поле, а не единственный языковой источник.

Публичный `normalizeLibraryItem` выбирает export первого image соответствующего locale; для старых image без exported map сохраняет localized/common media. Для slideshow сохраняет массив страниц. `LibraryExperience` передаёт этот URL в карточку/hero/viewer и SEO. Если `slides[].layers[]` содержит валидный PublicPage, используется существующий `PublicationPage`: A рисует фон и только выбранные `locales`, B содержит пустые `texts`, поэтому повторного наложения текста нет.

Фактические маршруты — `pages/library.tsx` и `pages/library/[slug].tsx`; `pages/library/index.tsx` в данном checkout нет. RU canonical URL — `/library/<slug>`, EN/HE — `/en/library/<slug>` и `/he/library/<slug>`. `pages/api/sitemap.xml.ts` использует существующую eligibility Library; черновики исключаются server-side. Для image B SEO `og:image`, `twitter:image`, ImageObject image/thumbnail/contentUrl получают локализованный WebP. В A социальная картинка остаётся общим фоном по минимальному контракту; отдельные социальные растры с текстом не создавались.

### Проверки

| № | Обязательный сценарий | Результат | Доказательство |
|---|---|---|---|
| 1 | Одиночное B RU/EN/HE | PASS | Fixture реального котика, actual normalized media + 3 браузерных прохода |
| 2 | Локализованные карточки/hero | PASS | img.src и декодирование реальных WebP; card screenshots |
| 3 | Полноразмерный просмотр | PASS | 1024px naturalWidth, выбранный URL, B texts отсутствуют |
| 4 | Прямые локализованные URL | PASS | Реальный slug loader unit и локальные HTTP GET маршруты для RU/EN/HE |
| 5 | Переключение языков | PASS | Настоящий LanguageSwitcher; Next router adapter обновляет props и history, без reload-only обхода |
| 6 | Одиночное A | PASS | Ровно один текст locale в hero/card/viewer; CSS строки не превращает в caption |
| 7 | Многостраничные A/B | PASS | A первая / B вторая; переходы во всех языках; смена языка на B сохраняет страницу |
| 8 | Старые image | PASS | common media + localized media при общей cover, unit и browser |
| 9 | Старые slideshow | PASS | Существующие тесты и HE browser route без sidecar |
| 10 | Видео | PASS | Reader URL/type/poster и `<video>`; кодек/полное playback в этой задаче не проверялись |
| 11 | Draft не публичен | PASS | Реальный loadLibraryItems/slug loader с изолированным DB adapter; QA HTTP404 |
| 12 | SEO и sitemap | PASS | og/twitter/jsonLD в трёх локалях; sitemap languages и исключение draft |

- **28/28 PASS**: `npx vitest run tests/library.test.tsx tests/library-localization.test.tsx`.
- **9/9 Chrome PASS**, `errors:[]`, `writes:[]`: `scripts/library-localization-check.mjs`.
- Публичные LibraryExperience, PublicationPage, LanguageSwitcher и SEO исполняются реально. Изолированы только Next router/link/image/head adapters, font-family adapter и analytics; шрифты загружаются из существующих локальных TTF, изображения котика — с реальных публичных URL. DB adapter использует fixture; production DB была прочитана отдельно SELECT и не используется для тестовых записей.
- Server fixture endpoints принимают только GET. Не выдаётся локальный harness за проверку уже задеплоенного сайта.
- TypeScript: PASS. Scoped ESLint: 0 errors, 1 существующий img warning в PublicationPage. `git diff --check`: PASS.
- **Production build Next.js 16.2.12: PASS**, `npx next build`, TypeScript и optimized compilation завершены. Первая попытка в sandbox не смогла открыть служебный порт Turbopack; локальный build с разрешённым служебным портом прошёл. Sentry upload auth и Next telemetry отключены. Deployment не выполнялся.
- Сгенерированное build изменение `next-env.d.ts` возвращено к исходному import; это не изменение исходников задачи.

Артефакты публичного репозитория: `.pilot-reports/library-localization/media-readonly.json`, `browser-report.json`, реальные `cat-ru/en/he.webp`, `card-ru/en/he.png`, `public-ru/en/he.png`.

![RU публичный просмотр](/Users/julia_mac/AI-Workspace/dev/capybara_tales/.pilot-reports/library-localization/public-ru.png)
![EN публичный просмотр](/Users/julia_mac/AI-Workspace/dev/capybara_tales/.pilot-reports/library-localization/public-en.png)
![HE публичный просмотр](/Users/julia_mac/AI-Workspace/dev/capybara_tales/.pilot-reports/library-localization/public-he.png)

### Изменённые файлы этой задачи

В `capybara_tales`:

- `lib/library.ts` — приоритет canonical exports vs legacy localized media;
- `components/library/LibraryExperience.tsx` — existing renderer в hero;
- `styles/BedtimeStories.css` — caption selector не затрагивает динамические строки;
- `tests/fixtures/creative-studio-cat.json` — фактическая публичная запись;
- `tests/fixtures/library-publications.ts` — A/B и mixed fixtures;
- `tests/library-localization.test.tsx` — регрессии;
- `scripts/library-localization-check.mjs` — реальный browser QA.

В `upload-lessons` изменён только этот отчёт. Исполняемый административный код не менялся. Остальные ранее незакоммиченные файлы обоих репозиториев сохранены; их изменения не приписываются этой задаче.

### Что требуется для выпуска

Достаточно **deployment публичного `capybara_tales`** с локальным reader-fix и существующей интеграцией `creative-publication-v1`. Для полного A/B workflow в релиз должны войти уже имеющиеся локальные `lib/creative-publication.ts`, `components/library/PublicationPage.tsx`, LibraryExperience и связанные CSS — одного старого reader из GitHub main недостаточно.

Deployment административного проекта, повторная публикация котика, повторная загрузка WebP, изменение Supabase/R2 и миграция **не требуются** для этой проблемы. До подтверждения владельца ничего не коммитилось, не отправлялось и не деплоилось.

После согласованного deployment: открыть `/library/diy-chubby-cat-with-sausages`, `/en/library/diy-chubby-cat-with-sausages`, `/he/library/diy-chubby-cat-with-sausages`; проверить заголовок непосредственно внутри изображения, переключить RU/EN/HE и проверить карточку в каждом каталоге. Проверка живого сайта после deployment — **NOT VERIFIED**, поскольку deployment запрещён этим заданием.
