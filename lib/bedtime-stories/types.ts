import { z } from "zod";

export const bedtimeStoryLanguageSchema = z.enum(["en", "ru", "he"]);
export type BedtimeStoryLanguage = z.infer<typeof bedtimeStoryLanguageSchema>;
export const libraryContentTypeSchema = z.enum(["slideshow", "video", "image"]);
export type LibraryContentType = z.infer<typeof libraryContentTypeSchema>;
export const libraryCategorySlugSchema = z.enum(["stories", "crafts", "science", "art"]);
export type LibraryCategorySlug = z.infer<typeof libraryCategorySlugSchema>;

export const strictLocalizedTextSchema = z.object({
  en: z.string().trim().min(1, "English text is required."),
  ru: z.string().trim().min(1, "Russian text is required."),
  he: z.string().trim().min(1, "Hebrew text is required."),
});

export const localizedTextSchema = z.object({
  en: z.string().trim().optional().default(""),
  ru: z.string().trim().optional().default(""),
  he: z.string().trim().optional().default(""),
}).refine(
  (value) => Boolean(value.en || value.ru || value.he),
  "At least one language text is required.",
);

const optionalLocalizedTextSchema = z.object({
  en: z.string().trim().optional().default(""),
  ru: z.string().trim().optional().default(""),
  he: z.string().trim().optional().default(""),
});

const stringArraySchema = z.preprocess(
  (value) => {
    if (typeof value === "string") {
      return value
        .split(/\r?\n|,/)
        .map((item) => item.trim())
        .filter(Boolean);
    }
    return value;
  },
  z.array(z.string().trim().min(1)).default([]),
);

const nullableUrlSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value ?? null),
  z.string().trim().url("URL must be valid.").nullable(),
);

const optionalMediaUrlSchema = z.string().trim().refine(
  (value) => !value || z.string().url().safeParse(value).success,
  "URL must be valid.",
).default("");

export const bedtimeStoryStatusSchema = z.enum([
  "draft",
  "ready",
  "exported",
  "scheduled",
  "published",
  "archived",
]);

export const bedtimeStorySlideSchema = z.object({
  slide_number: z.number().int().min(1).max(99),
  text: localizedTextSchema,
  illustration_prompt: z.string().trim().optional().default(""),
  stamp_prompt: z.string().trim().optional().default(""),
  marker_prompt: z.string().trim().optional().default(""),
  image_url: z.string().trim().optional().default(""),
  layers: z.array(z.record(z.string(), z.unknown())).default([]),
});

export const bedtimeStoryAssetSchema = z.object({
  id: z.string().trim().min(1),
  kind: z.enum(["stamp", "marker"]),
  name: z.string().trim().min(1),
  url: z.string().trim().url(),
  path: z.string().trim().min(1),
  created_at: z.string().trim().min(1),
});

const bedtimeStoryPayloadObjectSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, "Slug is required.")
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must contain lowercase latin letters, numbers, and hyphens."),
  status: bedtimeStoryStatusSchema.default("draft"),
  title: localizedTextSchema,
  description: optionalLocalizedTextSchema.default({ en: "", ru: "", he: "" }),
  content_type: libraryContentTypeSchema.default("slideshow"),
  media: z.object({
    url: optionalMediaUrlSchema,
    posterUrl: optionalMediaUrlSchema,
    mimeType: z.string().trim().optional().default(""),
    sizeBytes: z.number().int().nonnegative().optional(),
  }).default({ url: "", posterUrl: "", mimeType: "" }),
  category_slugs: z.array(libraryCategorySlugSchema).default(["stories"]),
  emotional_theme: optionalLocalizedTextSchema.default({ en: "", ru: "", he: "" }),
  full_json: z.record(z.string(), z.unknown()).default({}),
  slides: z
    .array(bedtimeStorySlideSchema)
    .max(10, "Instagram carousel supports up to 10 slides.")
    .default([]),
  images: z.record(z.string(), z.string()).default({}),
  cover_image_url: nullableUrlSchema,
  instagram_caption: optionalLocalizedTextSchema.default({ en: "", ru: "", he: "" }),
  instagram_hashtags: stringArraySchema,
  collection_tags: stringArraySchema,
  visual_tags: stringArraySchema,
  stamp_assets: z.array(bedtimeStoryAssetSchema).default([]),
  marker_assets: z.array(bedtimeStoryAssetSchema).default([]),
  exported_image_urls: z.record(z.string(), z.string()).default({}),
  publish_date: z.string().trim().nullable().optional().default(null),
  is_published: z.boolean().default(false),
});

type LibraryItemWithSlides = z.infer<typeof bedtimeStoryPayloadObjectSchema>;

function normalizeSlidesByContentType(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const record = value as Record<string, unknown>;
  if (record.content_type !== "video") return value;
  return { ...record, slides: [] };
}

function requireSlideshowSlides(payload: LibraryItemWithSlides, context: z.RefinementCtx) {
  if (payload.content_type === "slideshow" && payload.slides.length === 0) {
    context.addIssue({
      code: z.ZodIssueCode.too_small,
      minimum: 1,
      type: "array",
      inclusive: true,
      exact: false,
      path: ["slides"],
      message: "Slideshow content must contain at least 1 slide.",
    });
  }
}

export const bedtimeStoryPayloadSchema = z.preprocess(
  normalizeSlidesByContentType,
  bedtimeStoryPayloadObjectSchema.superRefine(requireSlideshowSlides),
);

const bedtimeStoryRecordObjectSchema = bedtimeStoryPayloadObjectSchema.extend({
  id: z.string().uuid(),
  created_at: z.string().nullable().optional(),
  updated_at: z.string().nullable().optional(),
  // These columns are intentionally omitted from the public column grants.
  // They are read only by the authenticated admin API through service_role.
  creative_studio_document: z.record(z.string(), z.unknown()).nullable().optional(),
  creative_studio_owner_id: z.string().uuid().nullable().optional(),
});

export const bedtimeStoryRecordSchema = z.preprocess(
  normalizeSlidesByContentType,
  bedtimeStoryRecordObjectSchema.superRefine(requireSlideshowSlides),
);

export type BedtimeStoryStatus = z.infer<typeof bedtimeStoryStatusSchema>;
export type BedtimeStorySlide = z.infer<typeof bedtimeStorySlideSchema>;
export type BedtimeStoryAsset = z.infer<typeof bedtimeStoryAssetSchema>;
export type BedtimeStoryPayload = z.infer<typeof bedtimeStoryPayloadSchema>;
export type BedtimeStoryRecord = z.infer<typeof bedtimeStoryRecordSchema>;

export type BedtimeStoryListItem = {
  cover_image_url?: string|null;
  media?: {url?:string};
  exported_image_urls?: Record<string,string>;
  creative_studio_owner_id?:string|null;
  id: string;
  slug: string;
  status: BedtimeStoryStatus;
  title: Record<BedtimeStoryLanguage, string>;
  content_type: LibraryContentType;
  description: Record<BedtimeStoryLanguage, string>;
  publish_date: string | null;
  is_published: boolean;
  slides: BedtimeStorySlide[];
  created_at: string | null;
  updated_at: string | null;
};

export type BedtimeStorySlidePatch = Partial<Omit<BedtimeStorySlide, "text">> & {
  slide_number: number;
  text?: Partial<Record<BedtimeStoryLanguage, string>>;
};

export type BedtimeStoryPatch = {
  slug?: string;
  status?: BedtimeStoryStatus;
  title?: Partial<Record<BedtimeStoryLanguage, string>>;
  description?: Partial<Record<BedtimeStoryLanguage, string>>;
  content_type?: LibraryContentType;
  media?: Partial<BedtimeStoryPayload["media"]>;
  category_slugs?: LibraryCategorySlug[];
  emotional_theme?: Partial<Record<BedtimeStoryLanguage, string>>;
  full_json?: Record<string, unknown>;
  slides?: BedtimeStorySlidePatch[];
  deleteSlideNumbers?: number[];
  replaceSlides?: boolean;
  images?: Record<string, string>;
  cover_image_url?: string | null;
  instagram_caption?: Partial<Record<BedtimeStoryLanguage, string>>;
  instagram_hashtags?: string[];
  collection_tags?: string[];
  visual_tags?: string[];
  stamp_assets?: BedtimeStoryAsset[];
  marker_assets?: BedtimeStoryAsset[];
  exported_image_urls?: Record<string, string>;
  replaceExportedImageUrls?: boolean;
  publish_date?: string | null;
  is_published?: boolean;
};
