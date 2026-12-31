import { z } from 'zod';
import type { LabelKind } from '@/design/tokens';
import {
  FIELD_TYPES,
  fieldDefinitionSchema,
  LABEL_KINDS,
  type FieldDefinition,
} from '@/lib/schemas/notebook';

export { FIELD_TYPES };

export interface BuiltInTemplate {
  id: string;
  slug: string;
  name: string;
  labelKind: LabelKind;
  fields: FieldDefinition[];
}

export const BUILTIN_TEMPLATES: readonly BuiltInTemplate[] = [
  {
    id: 'builtin-restaurants',
    slug: 'restaurants',
    name: 'Restaurants',
    labelKind: 'receipt',
    fields: [
      { key: 'area', label: 'Area', type: 'text' },
      { key: 'cuisine', label: 'Cuisine', type: 'text' },
      { key: 'priceForTwo', label: 'Price for two', type: 'price' },
      { key: 'waitTime', label: 'Wait time', type: 'text' },
      {
        key: 'noiseLevel',
        label: 'Noise level',
        type: 'choice',
        options: ['Quiet', 'Moderate', 'Loud'],
      },
      { key: 'parking', label: 'Parking', type: 'boolean' },
      { key: 'vegFriendly', label: 'Veg-friendly', type: 'boolean' },
      { key: 'bestOccasion', label: 'Best occasion', type: 'tags' },
      { key: 'whoWith', label: 'Who with', type: 'text' },
    ],
  },
  {
    id: 'builtin-perfumes',
    slug: 'perfumes',
    name: 'Perfumes',
    labelKind: 'bottle',
    fields: [
      { key: 'brand', label: 'Brand', type: 'text' },
      { key: 'topNotes', label: 'Top notes', type: 'text' },
      { key: 'heartNotes', label: 'Heart notes', type: 'text' },
      { key: 'baseNotes', label: 'Base notes', type: 'text' },
      {
        key: 'longevity',
        label: 'Longevity',
        type: 'choice',
        options: ['Short', 'Moderate', 'Long-lasting'],
      },
      {
        key: 'projection',
        label: 'Projection',
        type: 'choice',
        options: ['Skin scent', 'Moderate', 'Strong'],
      },
      { key: 'bestSeason', label: 'Best season', type: 'tags' },
      { key: 'bestOccasion', label: 'Best occasion', type: 'tags' },
      { key: 'bottleSize', label: 'Bottle size', type: 'text' },
      { key: 'price', label: 'Price', type: 'price' },
      { key: 'whereBought', label: 'Where bought', type: 'text' },
      { key: 'runningLow', label: 'Running low', type: 'boolean' },
    ],
  },
  {
    id: 'builtin-places',
    slug: 'places',
    name: 'Places',
    labelKind: 'ticket',
    fields: [
      { key: 'area', label: 'Area', type: 'text' },
      { key: 'vibe', label: 'Vibe', type: 'tags' },
      { key: 'bestTimeToGo', label: 'Best time to go', type: 'text' },
      {
        key: 'crowd',
        label: 'Crowd',
        type: 'choice',
        options: ['Empty', 'Chill', 'Busy', 'Packed'],
      },
      { key: 'hiddenGem', label: 'Hidden gem', type: 'boolean' },
      { key: 'entryCost', label: 'Entry cost', type: 'price' },
    ],
  },
  {
    id: 'builtin-drinks',
    slug: 'drinks',
    name: 'Drinks',
    labelKind: 'coaster',
    fields: [
      { key: 'type', label: 'Type', type: 'text' },
      { key: 'brand', label: 'Brand', type: 'text' },
      { key: 'pairing', label: 'Pairing', type: 'text' },
      { key: 'price', label: 'Price', type: 'price' },
      { key: 'whereBought', label: 'Where bought', type: 'text' },
      { key: 'servingStyle', label: 'Serving style', type: 'text' },
    ],
  },
  {
    id: 'builtin-things-i-own',
    slug: 'things-i-own',
    name: 'Things I Own',
    labelKind: 'plain',
    fields: [
      { key: 'purchaseDate', label: 'Purchase date', type: 'date' },
      { key: 'price', label: 'Price', type: 'price' },
      { key: 'whereBought', label: 'Where bought', type: 'text' },
      { key: 'warrantyEndDate', label: 'Warranty end date', type: 'date' },
    ],
  },
];

export const createCustomCollectionSchema = z.object({
  name: z.string().trim().min(1).max(80),
  labelKind: z.enum(LABEL_KINDS).default('plain'),
  fields: z.array(fieldDefinitionSchema).max(30).default([]),
});
export type CreateCustomCollectionInput = z.input<typeof createCustomCollectionSchema>;

export const updateCustomCollectionSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  labelKind: z.enum(LABEL_KINDS).optional(),
  fields: z.array(fieldDefinitionSchema).max(30).optional(),
});
export type UpdateCustomCollectionInput = z.input<typeof updateCustomCollectionSchema>;

export function validateFieldDefinition(field: unknown): FieldDefinition {
  return fieldDefinitionSchema.parse(field);
}
