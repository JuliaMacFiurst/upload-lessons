# Creative Studio V3.2 — Owner UX Corrections & Publication Integrity

Дата: 29 ноября 2026, Asia/Jerusalem. Изменения локальные, без commit/push/deployment.

**Результат реализации: PASS. Статус: READY_FOR_OWNER_UX_ACCEPTANCE с указанными ниже границами проверки.** Это готовность локальной итерации к приёмке, а не утверждение о развёрнутой production-версии. 171 профильный тест upload-lessons, 12 тестов публичной Library и 67 браузерных сценариев прошли. Production-публикация/удаление намеренно не выполнялись. Точная идентификация строки, которую видел владелец, остаётся **NOT VERIFIED**: в задании нет её id/slug; доступны две старые записи, исследованные отдельно.

## 14 исходных замечаний

Все пути в таблице относительно upload-lessons. D1–D4 составляют одно исходное замечание о целостности публикации.

| № | Пункт / исходная проблема | Установленная причина | Исправление / файлы | Проверка / результат | Ограничения |
|---|---|---|---|---|---|
| 1 | A1: мелкий и обрезанный текущий текст | Общий компактный абзац с max-height 48px смешивал метаданные и содержание | Отдельные счётчики, номер поля, тип/язык, полное содержание с white-space:pre-wrap и доступной прокруткой; StudioEditor.tsx, studio.module.css | Chrome: 22 поля, 9 этапов, длинный текст, RU/HE; PASS | Панель ограничивает высоту прокруткой, исходный текст не сокращает |
| 2 | A2: каждый следующий текст требовал выбора шрифта | Создание слоя использовало константу typography | typographyDefaults по языкам; новые слои получают intent шрифта/начертания/цвета/интервала/режима, fit рассчитывается заново; core.ts, owner-workflow.ts, StudioEditor.tsx | Между title/body, Caveat RU, Varela HE, цвет, save/reopen, Undo/Redo; PASS | Сохраняется заданный пользователем размер Manual/максимум Auto Fit, не вычисленный effectiveFontPx |
| 3 | A3: неполное/невидимое размещение | resolveTextLayout возвращал только помещённые lines и remainingText; drawPlacement не проверял status и всегда продвигал очередь | До команды загрузка реальных шрифтов и проверка всех RU/EN/HE при размере ≥18px; при отказе нет нового слоя/перехода. При ручном overflow виден полный источник и предупреждение; StudioEditor.tsx, owner-workflow.ts, content-workflow.ts | Малая область не создаёт слой; длинный источник неизменен; уменьшение ширины: RU помещается, HE явно отмечен, HE показывает полный источник; Undo восстанавливает; PASS | 18px — размер в документе, уменьшенный zoom уменьшает экранное отображение. Пустой перевод не подтверждает трёхъязычную вместимость |
| 4 | A4: горизонтальный bounding box вместо свободного лассо | Обработчик сохранял лишь min/max координат и rotation=0 | Реальный контур, PCA + ориентация минимального описанного прямоугольника + сертифицированная внутренняя сетка; обычный редактируемый повёрнутый слой; lasso-geometry.ts, core.ts, StudioEditor.tsx, geometry.ts | Unit + Chrome: 0°, ±30°, вертикаль, овал, трапеция, вогнутая область, круг, tiny/crossed; touch HE при другом zoom; Undo/Redo, save/reopen; PASS | Консервативный вписанный прямоугольник, не текст по кривой. Очень узкий/сложный контур может быть отклонён |
| 5 | A5: необъяснимый ⚠ Varela Round | Локальный TTF содержит Latin/Hebrew, но не Cyrillic. Реестр EN/HE был правильным | Пояснение для текущего неподдерживаемого языка и title у вариантов шрифта; наследуемые неподдерживаемые defaults заменяются Arial с уведомлением; owner-workflow.ts, StudioEditor.tsx | cmap локального файла: RU=false, EN=true, HE=true; существующие font/public-font тесты; PASS | Исходный TTF не изменён; fallback выполняется тем же CSS-стеком на холсте и при захвате |
| 6 | A6: нет полноценного выбора цвета | Был только маленький toolbar input[type=color] | TextColor: picker, текущее значение HEX, ввод HEX, недавние цвета; per-language UpdateTypography; TextColor.tsx, core.ts, StudioEditor.tsx, CSS | Реальный ввод #2147aa, немедленное отображение, наследование/открытие; история команд; общий capture/public color контракт; PASS | PSD содержит растровые текстовые слои |
| 7 | B1: меню оставались открыты | Native details не закрывались снаружи/Escape | Pointer outside + Escape capture, сохранены toggle/action/name-group; StudioEditor.tsx | Chrome: outside/Escape/другое меню/выбор действия; PASS | Escape сначала закрывает верхнее меню, не воздействуя на холст |
| 8 | B2: неясные команды | Недостаточные подсказки о формате/месте хранения | Scoped hover/focus-within/focus-visible tooltips для импорта, save/backup/publish/export/open/lasso/group; owner-copy.ts, StudioEditor.tsx, CSS | Chrome: keyboard-focus импорта показывает .laplapla.zip; UX и keyboard provider регрессии; PASS | Системный file picker открывается обычным действием пользователя |
| 9 | B3: путаница local/server/publication | Старый workflow создавал private server drafts; названия backup/publish недостаточно точны | «Скачать файл проекта», «Опубликовать в LapLapLa»; существующий local workflow сохранён, история теперь тоже локально сохраняется/переносится; storage.ts, project-package.ts, core.ts, publication-client.ts, local-workflow-copy.ts | IndexedDB и перенос в чистый контекст; 0 mutation-запросов при save/backup; запреты legacy write API сохранены; PASS | Старые серверные документы доступны только как legacy, не новая схема хранения |
| 10 | B4: группы отдельно от членов | Два независимых map групп и плоского z-list | Дерево с группой-родителем, детьми с отступом, collapse/select, реальными z-бейджами. Групповой font batch active locale, skip locked/non-text, preflight всех переводов; owner-workflow.ts, StudioEditor.tsx, CSS | Chrome hierarchy, locked/mixed font, group font одной операцией Undo/Redo; unit noncontiguous z без мутации композиции; PASS | Вложенные группы не вводились; несмежные по z члены показаны вместе, их z остаётся явным |
| 11 | C1: технические имена скачиваний | downloadBlob получал project.id | Unicode NFC project.title + язык/страница/тип, очистка запрещённых символов, понятный fallback; owner-workflow.ts, StudioEditor.tsx | Реальный download «Лес יער - Forest-ru-page-1.png»; unit RU/HE/EN/пустое имя; PASS | Внутренние UUID и object keys не переименованы |
| 12 | C2: статичный экспорт не предупреждал о движении | Общий hasAnimation смотрел все assets, текст предупреждения не был отдельным подтверждением | Только видимые animated слои выбранных страниц; явные Continue/Cancel/animated alternative для PNG/JPEG/WebP/PDF; точное описание ZIP/PSD originals; StudioEditor.tsx, owner-copy.ts | Chrome: warning, cancel, переход WebM; обычная статичная композиция без предупреждения; PNG + движущиеся GIF/WebM; PASS | Статичный экспорт использует начало анимации; MOV не добавлялся |
| 13 | C3: пустая вкладка preview | Окно открывалось до долгого async-render без loading; при исключении закрывалось; cleanup регистрировался поздно, ранний img.decode обходил capture cleanup | Loading сразу, понятная ошибка в открытом окне, ранний pagehide/closed cleanup, корректный finally захвата; StudioEditor.tsx | Chrome: 9 страниц 900px, повторное открытие/закрытие, 0 оставшихся preview Object URL; инъекция decode error видна в popup; animated preview; preview/export pixel comparison; PASS | Точная ошибка в прежнем художественном проекте владельца без его сохранённого файла/лога NOT VERIFIED; проверены обе обнаруженные ветви отказа/задержки |
| 14 | D1–D4: название в админке без медиа | Проверенные production-строки — legacy drafts с private document, is_published=false и пустыми public URL. В одном есть только исходники creative-assets. Дополнительно admin preview режима A не воспроизводил динамический текст | HEAD после PUT; финальный GET/проверка всех WebP; retry того же черновика/готовых слотов; read-only receipt для потерянного ответа успешной финализации; точные ошибки/receipt; actual admin PublicationPage для A/B, ясные draft/source-only отметки; publication APIs/client, admin files | Read-only Supabase SELECT + R2 LIST/HEAD; реальные handlers с изолированными DB/R2; браузер failure/retry/minimal network; actual admin + public RU/EN/HE A/B; PASS для реализации и исследованных записей | Сопоставление с конкретной строкой владельца NOT VERIFIED. Production writes не выполнялись; R2/Supabase не представлены как атомарная транзакция |

## Геометрический алгоритм

1. Pointer capture получает мышь, touch или перо; client coordinates преобразуются через текущий boundingClientRect холста в нормализованные координаты документа. Реальные точки сохраняются. При pointercancel операция не создаётся.
2. Повторяющиеся конечные точки удаляются; некорректный, самопересекающийся или чрезмерно сложный контур отклоняется. Открытый жест замыкается ребром.
3. Геометрия переводится в реальные пиксели width/height, чтобы не исказить направление у портретной страницы. Равномерные по длине контура samples устраняют влияние скорости руки на PCA.
4. PCA даёт главную ось; дополнительно сравнивается ориентация минимального описанного прямоугольника по направлениям рёбер. При слабой анизотропии (<0.18) выбирается горизонталь. Угол нормализован в диапазон [-90°,90°), текст не переворачивается на 180°.
5. В каждой кандидатной системе координат строится сетка 32×32. Ячейка принимается только если она целиком внутри полигона: проверяются углы и все интервалы рёбер между пересечениями с границей. Это обнаруживает вогнутый вырез даже при четырёх внутренних углах.
6. Через высоты непрерывных внутренних столбцов ищется наибольший прямоугольник из доказанно внутренних ячеек. Их объединение целиком внутри простого полигона. Дополнительный inset 1px по сторонам избегает касания контура. PCA/OBB сами по себе не используются как доказательство вместимости.
7. Полученный прямоугольник становится обычным text layer с rotation. До одной Batch-команды проверяются три языка. Непригодный результат ничего не меняет. Сохраняются placementContour и редактируемая геометрия; ручные трансформации обновляют связанный контур.

Это приближённый консервативный поиск, не доказательство глобально оптимального вписанного прямоугольника. Читаемость и достоверное containment имеют приоритет над принудительным принятием любого контура. Не реализованы искривление строк, перспектива или криволинейная вёрстка.

Скриншоты настоящего жеста и результата: [горизонталь](../.pilot-reports/creative-studio-v32-geometry/horizontal-drawing.png), [+30°](../.pilot-reports/creative-studio-v32-geometry/plus30-drawing.png), [−30°](../.pilot-reports/creative-studio-v32-geometry/minus30-drawing.png), [вертикаль](../.pilot-reports/creative-studio-v32-geometry/vertical-placed.png), [овал](../.pilot-reports/creative-studio-v32-geometry/oval-drawing.png), [трапеция](../.pilot-reports/creative-studio-v32-geometry/trapezoid-placed.png), [вогнутый контур](../.pilot-reports/creative-studio-v32-geometry/concave-drawing.png), [круг](../.pilot-reports/creative-studio-v32-geometry/circle-drawing.png), [touch, HE, другой zoom](../.pilot-reports/creative-studio-v32-geometry/touch-zoom-placed.png).

## Текст, типографика, история

Новые обратно совместимые поля schemaVersion=1:

- `CreativeProject.typographyDefaults?: Partial<Record<Locale, TypographyIntent>>`.
- `CreativeProject.recentColors?: string[]`, до восьми значений.
- `Element.placementContour?: Point[]`, нормализованные точки документа.
- `CreativeProject.localHistory?: {past: CreativeProject[], future: CreativeProject[]}`, до 50 очищенных от вложенной истории снимков на направление.
- `CreativeProject.publicationDraft?: PublicationAttempt`, локальные hash/receipt/проверенные файловые слоты незавершённой попытки.
- В локальном `PublicationPlan` добавлен `frameSeconds`; это не публичный контракт.

UpdateTypography меняет выбранный язык и defaults в одной операции, сохраняет остальные языки. Новые слои не наследуют effectiveFontPx. Старые слои при смене defaults не переписываются. Batch группы проходит preflight, заблокированные/нетекстовые элементы исключены; при отказе изменения не применяются частично.

Проверки используют реальный DOM measurement и загруженные локальные файлы шрифтов. Исправлена также обработка окончаний строк: удаляется только настоящий управляющий newline, а буквальные символы backslash+n не исчезают при отображении и публикации (отдельный тест). Отображение overflow больше не ограничивается `result.lines`: полный SourceContent показывается с явной маркировкой. Экспорт по-прежнему отвергает непомещающийся текст вместо выпуска обрезанного результата. Очередь учитывает ошибки всех языков, в том числе когда текущий вариант ещё помещается.

[Полный длинный текст](../.pilot-reports/creative-studio-v32/full-long-text.png), [ручное переполнение HE](../.pilot-reports/creative-studio-v32/manual-overflow.png), [иерархия групп](../.pilot-reports/creative-studio-v32/group-hierarchy.png), [HE](../.pilot-reports/creative-studio-v32/hebrew.png), [mobile](../.pilot-reports/creative-studio-v32/mobile.png). Эквивалент мастер-класса с 22 полями/9 этапами сохранён в `../.pilot-reports/creative-studio-v32/22-fields-9-stages.json`; подлинный JSON владельца в рабочем контексте не найден.

## Карта команд сохранения

| Команда | Обработчик / данные | Место / сеть | Повторное открытие |
|---|---|---|---|
| Сохранить локальный проект | save → materializeSources → projectWithHistory → saveProject; полный проект, defaults, история, переводы/геометрия, исходные blobs | IndexedDB `laplapla-creative-studio-v1`, stores projects/assets; 0 mutation requests. Для legacy без локальных bytes допустим read-only GET источника | open → loadProject/getAsset; новые Object URL, восстановление history/locale |
| Скачать файл проекта | backup → projectPackage; project.json + media, включая источники из undo/redo | Локальный `.laplapla.zip`, никакой Supabase/R2 записи | Импорт проверяет пакет, remap project/asset IDs и историю; удаляет publication/draft и legacy server receipt |
| Импортировать файл проекта | importProjectPackage → readProjectPackage → putAsset/saveProject | Только местный IndexedDB; независимая копия | Не зависит от старого Object URL или прежнего устройства |
| Открыть локальную копию | loadProject | IndexedDB | Проверяется ownerId и валидность |
| Старые серверные проекты | openServer → GET projects/id + asset GET | Только совместимое чтение ранее сохранённых private documents | Затем можно сохранить локально. Новая локальная команда не вызывает legacy POST/PUT |
| Экспортировать | exportFiles/capturePage/renderAnimated | Локальные PNG/JPEG/WebP/PDF/GIF/WebM/ZIP/PSD; без серверной записи | Готовые материалы не заменяют редактируемый архив |
| Опубликовать в LapLapLa | preparePublication локально → publishMinimal → draft/media/final API | Только выбранные статичные WebP ≤5 000 000 B + минимальный public metadata | Published receipt не является редактируемым проектом |
| Удалить локальный проект | deleteProject | Только local project и доказанно неиспользуемые локальные blobs, включая ссылки из истории | Supabase/R2/Library не изменяются |

История и settings локальны; неизвестный/чужой/вложенный history из пакета не принимается. При переносе remap не ломает ссылки на исходники в исторических снимках. Не выполнялась миграция Supabase или IndexedDB stores.

## Публикация и read-only диагностика

Фактическая цепочка:

`StudioEditor.preparePublication → capturePage / dynamicPage / renderPublicCandidate → chooseCandidate → publishMinimal → publications/index.ts → [id]/media.ts → R2 → [id].ts → publishBedtimeStory(CAS) → bedtime_stories → admin list/BedtimeStoryPreviewModal → capybara_tales normalizeLibraryItem/LibraryExperience/PublicationPage`.

Bucket: **laplapla-public-media**. Новый object key:

`bedtime_story/{slug}/creative-publication/{publicationId}/{pageNumber}/{shared|ru|en|he}/{uuid}.webp`.

URL формируется существующим R2 storage helper из реального R2_PUBLIC_URL и закодированного key. Сервер проверяет фактический RIFF/WEBP, MIME, отсутствие анимации, размеры страницы, лимит 5 000 000 bytes, допустимый слот и project-scoped prefix. После PUT выполняется HEAD с проверкой размера/MIME. Перед финализацией каждый объект повторно читается и валидируется. CAS по expectedUpdatedAt и существующая admin authorization остаются на путях записи.

В Supabase записываются title/description/category/content_type, status/is_published существующего Library workflow, cover_image_url, media для одиночного image, exported_image_urls `ru-01/en-01/he-01`, slides.image_url и минимальный sidecar в slides.layers. `creative_studio_document` и owner_id не заполняются новыми публикациями. `full_json` не содержит рабочего документа. Для slideshow media.url может быть пустым: её страницы читаются из exported_image_urls/slides, а не выдаются за один медиафайл.

На сервер **не уходят** CanvasDocument, SourceContent, localHistory, typographyDefaults, placementContour, assets, original GIF/video, archives, PSD, PNG/JPEG, UI state или промежуточные A/B. Сохранение и резервная копия вообще не выполняют mutation-запросов.

### Что установлено в существующих данных

SELECT выполнялись только через авторизованный Supabase read-only доступ. R2 — только LIST и HEAD; никаких PUT/DELETE в production.

| Slug | Подтверждённое состояние | R2 |
|---|---|---|
| creative-2bdd2de5 | draft, is_published=false, private document с двумя assets, 0 slides, пустые media.url/exported_image_urls/cover; title/editor_title Untitled | Два существующих WebP в creative-assets: 20 070 и 501 442 B. Их key совпадают с ссылками private document. HEAD: image/webp, существуют |
| creative-afef12b1 | draft, is_published=false, private document без assets, 0 slides, все публичные URL пусты; title/editor_title Untitled | Объектов под bedtime_story/slug/ нет, полный LIST без continuation |

**Для этих строк причина отсутствия готового изображения — сохранённый старый серверный проект без готовой публичной композиции; это не доказанная потеря уже опубликованного WebP.** У первой строки исходники существуют, но они не являются готовым экспортом. Проверка по private document или `creative-publication-v1` не нашла новых минимальных публикаций. Связать одну из этих строк с описанным художественным проектом владельца без id/slug нельзя. Развёрнутый build production не проверялся; локальные запреты legacy write не доказывают, что они уже развёрнуты.

Обезличенные результаты без секретов: [read-only-storage-evidence.json](../.pilot-reports/creative-studio-v32/read-only-storage-evidence.json). Старые документы, поля и R2-объекты оставлены нетронутыми.

### Отказы и компенсация

Существующий контракт сначала создаёт **непубличный draft**, затем загружает объекты, затем финализирует. Это не распределённая транзакция. При неуспехе финализация/сообщение успеха не выполняются; клиент хранит receipt и успешно завершённые слоты. Retry той же локальной версии и выбранного кадра использует тот же draft, не создавая дубликат. Идентичность — SHA-256 нормализованной локальной версии/metadata/frame, без рекурсивного включения localHistory/publicationDraft; небольшие различия повторного рендера из-за viewport не вынуждают новый draft.

При потерянном ответе уже завершённой операции сервер может вернуть проверенный receipt **без повторной записи**, только при полном совпадении уже опубликованного представления и файлов. Другие изменения сохраняют CAS-конфликт. Предыдущий успешный материал не заменяется неудачной новой публикацией.

Неизвестные объекты после PUT с потерянным ответом/неудачным HEAD автоматически не удаляются. Draft receipt сохраняется с локальным проектом/backup; если вкладку закрыли до локального сохранения, долговременное восстановление именно этой попытки не обещается. Не добавлены очистка общих R2 и новый cleanup pipeline.

Receipt показывает название, страницы/режимы, файлы, фактические bytes WebP, отдельно bytes необходимых metadata, bucket/keys; ссылка на Library использует существующий домен публичного проекта, Dashboard — реальный account/bucket из authenticated storage-info. Секретов в ссылках нет; требуется вход в Cloudflare. Для prefix не придуман несуществующий URL: перечислены копируемые пути.

[Отказ](../.pilot-reports/creative-studio-v32-integrity/publication-failed.png), [успех после retry](../.pilot-reports/creative-studio-v32-integrity/publication-success.png), [network](../.pilot-reports/creative-studio-v32-integrity/network.json).

### A/B: фактические измерения

Локальная композиция из трёх страниц 360×480; реальные шрифты/кодирование Chrome. Выбор по каждой странице, без загрузки обоих комплектов.

| Страница | A WebP + sidecar | B три WebP + sidecar | Выбрано |
|---|---:|---:|---|
| Текст над графикой | 2 390 B | 50 517 B | A |
| Графика над текстом | Неприменим | 50 717 B | B |
| Графика без текста | 997 B | 2 733 B | A |

Общие metadata 298 B. Итого 54 402 B вместо 104 265 B, экономия 49 863 B, пять файлов вместо девяти. Сравнение выполняется до сети. Actual public Library и actual admin PreviewModal проверены RU/EN/HE: A показывает динамические переводы и цвет/шрифт, B — локализованное готовое изображение. Архитектура и компоненты capybara_tales не менялись в V3.2.

## Предпросмотр и проверенные экспортные файлы

[Preview](../.pilot-reports/creative-studio-v32/preview.png), [ошибка preview](../.pilot-reports/creative-studio-v32-integrity/preview-error.png), [admin RU](../.pilot-reports/creative-studio-v31/admin-ru.png), [admin HE](../.pilot-reports/creative-studio-v31/admin-he.png).

Проверено реальное новое окно, loading до media/render, выбранный язык, навигация страниц, actual-resolution image 900px, повторное закрытие/открытие и отмена подготовки закрытием. Инструментированы createObjectURL/revokeObjectURL: после закрытия preview остаётся 0 созданных preview URL. Ошибка decode видна в окне, capture state восстанавливается. Статичный preview и экспорт сравниваются по декодированным pixels с допуском антиалиасинга. Animated preview воспроизводит реальный WebM.

| Файл в .pilot-reports/creative-studio-v32-regression | Проверка |
|---|---|
| composition.png | PNG 900×1350, 56 105 B |
| composition.jpg | JPEG 900×1350, 36 670 B |
| composition.webp | WebP 900×1350, 15 596 B |
| pages.pdf | pdfinfo: 2 страницы, 900×1350 pt, PDF 1.4, 75 245 B; пропорции сохранены |
| layers.zip | full-canvas прозрачные PNG, SourceContent и manifest с координатами/группами |
| psd.zip | ZIP содержит PSD magic 8BPS, 900×1350, два растровых слоя; ag-psd readPsd успешно разобрал структуру |
| animated.png | PNG 240×320, статичный кадр после явного подтверждения |
| animated.gif | GIF 240×320 на кадр, 12 кадров, изменяющиеся hashes первого/последнего; задержки 80/90ms, движение подтверждено |
| animated.webm | ffprobe: WebM, VP9, 240×320, ~1.04s; ffmpeg декодирует разные кадры |

Артефакты: [инспекция](../.pilot-reports/creative-studio-v32/export-inspection.json), [WebM framemd5](../.pilot-reports/creative-studio-v32/webm-frames.md5). MOV отсутствует. Совместимость PSD с физическим iPad/Procreate/Dreams — **NOT VERIFIED**, как согласовано ранее; резервная копия — `.laplapla.zip`, а не PSD.

## Автоматические и браузерные проверки

**PASS: 171/171 upload-lessons**, включая прежние тесты Creative Studio/Library/admin-access/bedtime/recipe-export и typography spike. **PASS: 12/12 capybara_tales Library**.

```sh
node --import tsx --test tests/creative-studio-*.test.ts tests/creative-media-local-search.test.ts tests/library-*.test.ts tests/admin-access.test.ts tests/bedtime-stories-*.test.ts tests/recipe-export-image.test.ts spikes/creative-studio-typography/tests/typography-spike.test.ts
# capybara_tales
npx vitest run tests/library.test.tsx
```

Новые тесты: геометрия/containment/анизотропные координаты, отказ invalid/tiny, defaults/color/language/history/archive, noncontiguous group tree, видимость анимации и scope, имя файлов, Varela warning; API unauthorized/extra fields/MIME/CAS/prefix/неполные файлы/потерянный объект/HEAD failure/повтор lost-response без записи; client retry без нового draft и рабочих данных.

**PASS: 67 браузерных сценариев** в реальном Chrome:

| Script | Сценарии |
|---|---:|
| creative-studio-v32-check.mjs | 11 |
| creative-studio-v32-geometry-check.mjs | 10 |
| creative-studio-v32-integrity-check.mjs | 4 |
| creative-studio-v31-check.mjs, дополнен actual admin preview | 8 |
| creative-studio-v31-media-check.mjs | 7 |
| creative-studio-v3-check.mjs | 14 |
| creative-studio-v3-animation-check.mjs | 6 |
| creative-studio-v3-usability-check.mjs | 7 |

Использован существующий harness. UI, IndexedDB, DOM/font measurement, кодирование, popup и компоненты обоих сайтов настоящие; mutation API/DB/R2 изолированы. Отдельные unit-тесты запускают actual Next API handlers с подменёнными auth/DB/R2. **Это не production-публикация и не проверка реальной production-записи.** GIPHY/Pexels regression использует изолированные provider responses и локальные animated bytes; условия провайдеров повторно не исследовались.

Запуск: `node scripts/creative-studio-browser-harness.mjs`, затем scripts из таблицы; TS-импортирующие scripts через `node --import tsx`. Playwright задаётся `PLAYWRIGHT_MODULE`. QA output находится в `.pilot-reports/creative-studio-v32*`, `.pilot-reports/creative-studio-v31/`; fixtures анимации — `/private/tmp/studio-motion.gif`, `.webm`. Тесты прежней итерации адаптированы к новым названиям команд, замкнутому свободному жесту и асинхронному preflight, а не удалены.

### ESLint

**PASS для изменённых модулей V3.2:** 0 errors, 5 existing-style img warnings. Отдельно `lib/server/bedtime-stories-admin.ts`: **FAIL по прежнему долгу**, три неизменённых нарушения (any в 192/207, unused language в 753). Изменение V3.2 в этом файле — только разрешённые поля admin list SELECT. Несвязанные ошибки не исправлялись. capybara_tales затронутые проверкой Library modules: 0 errors, 1 img warning.

### TypeScript

upload-lessons: **FAIL общего check по прежнему долгу** — те же 82 ошибки scripts/tmp; ошибок изменённых модулей нет. capybara_tales: **PASS**, tsc exit 0. Полный зелёный typecheck upload-lessons не заявляется.

### git diff --check

**PASS в обоих репозиториях.** Никаких commit/push/deployment/migrations/production mutations. Существующие незакоммиченные изменения сохранены.

## Изменённые файлы этой итерации

Upload-lessons:

- `components/creative-studio/StudioEditor.tsx`
- `components/creative-studio/TextColor.tsx` — новый
- `components/admin/bedtime/BedtimeStoryPreviewModal.tsx`
- `lib/creative-studio/core.ts`
- `lib/creative-studio/content-workflow.ts`
- `lib/creative-studio/storage.ts`
- `lib/creative-studio/project-package.ts`
- `lib/creative-studio/local-workflow-copy.ts`
- `lib/creative-studio/publication-client.ts`
- `lib/creative-studio/publication-plan.ts`
- `lib/creative-studio/lasso-geometry.ts` — новый
- `lib/creative-studio/owner-workflow.ts` — новый
- `lib/creative-studio/owner-copy.ts` — новый
- `lib/bedtime-stories/types.ts`
- `lib/server/bedtime-stories-admin.ts`
- `pages/admin/creative-studio/studio.module.css`
- `pages/admin/bedtime-stories.tsx`
- `pages/api/admin/creative-studio/storage-info.ts`
- `pages/api/admin/creative-studio/publications/[publicationId].ts`
- `pages/api/admin/creative-studio/publications/[publicationId]/media.ts`
- `spikes/creative-studio-typography/src/geometry.ts`
- `tests/creative-studio-v32.test.ts` — новый
- `tests/creative-studio-minimal-api.test.ts`
- `scripts/creative-studio-browser-harness.mjs`
- `scripts/creative-studio-v32-check.mjs` — новый
- `scripts/creative-studio-v32-geometry-check.mjs` — новый
- `scripts/creative-studio-v32-integrity-check.mjs` — новый
- `scripts/creative-studio-v31-check.mjs`
- `scripts/creative-studio-v31-media-check.mjs`
- `scripts/creative-studio-v3-check.mjs`
- `scripts/creative-studio-v3-animation-check.mjs`
- `scripts/creative-studio-v3-usability-check.mjs`
- `docs/creative-studio-v3.2-qa.md` — этот отчёт

Capybara_tales: **новых изменений V3.2 нет**. Прочитаны и проверены `lib/library.ts`, `lib/creative-publication.ts`, `components/library/LibraryExperience.tsx`, `components/library/PublicationPage.tsx`, `lib/fonts.ts`, `lib/config.ts`, стили и tests/library.test.tsx. Предыдущие незакоммиченные изменения не перезаписывались.

## Оставшиеся ограничения и приёмка владельцем

**BLOCKED:** опасное удаление старых серверных проектов/общих R2 не реализуется в этой итерации; ранее зафиксированный контракт удаления не доказывает отсутствие общих ссылок. Независимые исправления завершены.

**NOT VERIFIED:** конкретный owner project/row без предоставленного файла/id; развёрнутый build production; настоящая production-публикация (запрещена заданием); физический stylus/iPad и PSD в Procreate/Dreams. Mouse и реальные browser touch events проверены. Исторический общий ESLint/TypeScript долг остаётся отдельно указанным FAIL.

Короткая приёмка:

1. На локальной версии открыть реальный мастер-класс или тестовый JSON 22/9. Проверить полное содержание/языки и построить горизонтальную, наклонную и вогнутую области; слишком малая область должна оставить поле активным.
2. У первого слоя выбрать шрифт/цвет, независимо настроить HE. Следующие поля должны наследовать настройки; изменить ширину до переполнения HE и проверить предупреждение, затем Undo.
3. Сгруппировать несколько текстов, свернуть/раскрыть, выбрать группу/слой. Изменить групповой шрифт и отменить одной операцией; проверить locked-слои и видимость.
4. Сохранить локально, перезагрузить, открыть; скачать `.laplapla.zip` и импортировать в другом профиле. В Network локальное сохранение не должно создавать записи Supabase/R2.
5. Открыть preview, проверить язык/цвет/наклон и закрыть/повторить. Для GIF/video проверить движение. Скачать PNG с явным предупреждением, затем GIF/WebM и PSD/ZIP с понятным именем проекта.
6. В изолированном QA подготовить A/B, отменить; затем проверить отказ/retry и receipt. Production-публикацию выполнять только после отдельного разрешения. Проверить материал в admin/public RU/EN/HE.
7. Сопоставить замеченную ранее строку админки по её id/slug с двумя исследованными legacy drafts. Старый серверный черновик без public URL не считать готовой публикацией. PSD/iPad проверить отдельно по прежнему сценарию PSD → Procreate → Dreams.
