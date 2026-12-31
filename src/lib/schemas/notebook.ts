import { z } from 'zod';
import type { LabelKind } from '@/design/tokens';

export const VERDICTS = ['go', 'maybe', 'skip'] as const;
export type Verdict = (typeof VERDICTS)[number];

export const DISH_VERDICTS = ['order_again', 'fine', 'skip'] as const;
export type DishVerdict = (typeof DISH_VERDICTS)[number];

export const ITEM_STATUSES = ['tried', 'want_to_try'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const LABEL_KINDS = ['receipt', 'bottle', 'ticket', 'coaster', 'plain'] as const;

export const FIELD_TYPES = [
  'text',
  'number',
  'price',
  'choice',
  'tags',
  'date',
  'boolean',
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const fieldDefinitionSchema = z
  .object({
    key: z.string().trim().min(1).max(64),
    label: z.string().trim().min(1).max(80),
    type: z.enum(FIELD_TYPES),
    options: z.array(z.string().trim().min(1)).optional(),
  })
  .superRefine((field, ctx) => {
    if (field.type === 'choice' && (!field.options || field.options.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Choice fields require at least one option.',
        path: ['options'],
      });
    }
  });

export type FieldDefinition = z.infer<typeof fieldDefinitionSchema>;

export const priceValueSchema = z.object({
  amount: z.number().nonnegative(),
  currency: z.string().trim().min(1).max(8).default('INR'),
  coverage: z.string().trim().max(60).optional(),
});
export type PriceValue = z.infer<typeof priceValueSchema>;

export const coordinatesSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type Coordinates = z.infer<typeof coordinatesSchema>;

export const subItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  verdict: z.enum(DISH_VERDICTS),
  note: z.string().trim().max(280).default(''),
});
export type SubItem = z.infer<typeof subItemSchema>;

export const photoRecordSchema = z.object({
  id: z.string().min(1),
  dataUrl: z.string().startsWith('data:image/'),
  width: z.number().int().positive().max(1200),
  height: z.number().int().positive().max(1200),
});
export type PhotoRecord = z.infer<typeof photoRecordSchema>;

export const createEntryInputSchema = z.object({
  itemId: z.string().min(1),
  visitedAt: z.string().datetime().optional(),
  verdict: z.enum(VERDICTS),
  reason: z.string().trim().max(280).default(''),
  score: z.number().int().min(1).max(10).nullable().optional(),
  pricePaid: priceValueSchema.nullable().optional(),
  whoWith: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(4000).optional(),
  subItems: z
    .array(
      z.object({
        id: z.string().min(1).optional(),
        name: z.string().trim().min(1).max(120),
        verdict: z.enum(DISH_VERDICTS),
        note: z.string().trim().max(280).optional(),
      }),
    )
    .optional(),
  photos: z.array(photoRecordSchema).max(4).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).optional(),
  isSample: z.boolean().optional(),
});
export type CreateEntryInput = z.infer<typeof createEntryInputSchema>;

export const createWantToTryInputSchema = z.object({
  collectionId: z.string().min(1),
  name: z.string().trim().min(1).max(140),
  area: z.string().trim().max(120).optional(),
  coordinates: coordinatesSchema.nullable().optional(),
  recommendedBy: z.string().trim().max(100).optional(),
  recommendedNote: z.string().trim().max(400).optional(),
  attributes: z.record(z.string(), z.unknown()).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).optional(),
  isSample: z.boolean().optional(),
});
export type CreateWantToTryInput = z.infer<typeof createWantToTryInputSchema>;

export const createTriedItemWithEntryInputSchema = z.object({
  collectionId: z.string().min(1),
  name: z.string().trim().min(1).max(140),
  area: z.string().trim().max(120).optional(),
  coordinates: coordinatesSchema.nullable().optional(),
  attributes: z.record(z.string(), z.unknown()).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).optional(),
  isSample: z.boolean().optional(),
  entry: createEntryInputSchema.omit({ itemId: true }),
});
export type CreateTriedItemWithEntryInput = z.infer<typeof createTriedItemWithEntryInputSchema>;

export const settingsPatchSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']).optional(),
  currency: z.string().trim().min(1).max(8).optional(),
  defaultArea: z.string().trim().max(120).optional(),
  sampleDismissed: z.boolean().optional(),
});
export type SettingsPatch = z.infer<typeof settingsPatchSchema>;

export interface CollectionRecord {
  id: string;
  slug: string;
  name: string;
  isBuiltIn: boolean;
  labelKind: LabelKind;
  fields: FieldDefinition[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface ItemRecord {
  id: string;
  collectionId: string;
  name: string;
  normalizedName: string;
  area: string;
  coordinates: Coordinates | null;
  status: ItemStatus;
  recommendedBy: string;
  recommendedNote: string;
  manualVerdictOverride: Verdict | null;
  overallVerdict: Verdict | null;
  overallScore: number | null;
  attributes: Record<string, unknown>;
  tags: string[];
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface EntryRecord {
  id: string;
  itemId: string;
  visitedAt: string;
  verdict: Verdict;
  reason: string;
  score: number | null;
  pricePaid: PriceValue | null;
  whoWith: string;
  notes: string;
  subItems: SubItem[];
  photos: PhotoRecord[];
  tags: string[];
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface SettingsRecord {
  id: 'app-settings';
  theme: 'system' | 'light' | 'dark';
  currency: string;
  defaultArea: string;
  sampleDismissed: boolean;
  updatedAt: string;
}

export interface UndoToken {
  kind: 'collection' | 'item' | 'entry';
  deletedAt: string;
  collectionIds: string[];
  itemIds: string[];
  entryIds: string[];
}

export function normalizeItemName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugifyCollectionName(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'collection';
}

export function createId(): string {
  return crypto.randomUUID();
}
