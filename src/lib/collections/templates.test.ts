import { describe, expect, it } from 'vitest';
import {
  BUILTIN_TEMPLATES,
  createCustomCollectionSchema,
  FIELD_TYPES,
  validateFieldDefinition,
} from './templates';

describe('built-in templates', () => {
  it('defines all five built-in collections with distinct label styles', () => {
    expect(BUILTIN_TEMPLATES.map((t) => t.slug)).toEqual([
      'restaurants',
      'perfumes',
      'places',
      'drinks',
      'things-i-own',
    ]);
    expect(BUILTIN_TEMPLATES.map((t) => t.labelKind)).toEqual([
      'receipt',
      'bottle',
      'ticket',
      'coaster',
      'plain',
    ]);
  });

  it('includes expected domain fields for Restaurants, Perfumes, and Things I Own', () => {
    const restaurants = BUILTIN_TEMPLATES.find((t) => t.slug === 'restaurants');
    const perfumes = BUILTIN_TEMPLATES.find((t) => t.slug === 'perfumes');
    const owned = BUILTIN_TEMPLATES.find((t) => t.slug === 'things-i-own');

    expect(restaurants?.fields.some((f) => f.key === 'priceForTwo' && f.type === 'price')).toBe(true);
    expect(perfumes?.fields.some((f) => f.key === 'topNotes')).toBe(true);
    expect(perfumes?.fields.some((f) => f.key === 'runningLow' && f.type === 'boolean')).toBe(true);
    expect(owned?.fields.some((f) => f.key === 'warrantyEndDate' && f.type === 'date')).toBe(true);
  });

  it('supports all seven custom collection field types and rejects choice without options', () => {
    expect(FIELD_TYPES).toEqual([
      'text',
      'number',
      'price',
      'choice',
      'tags',
      'date',
      'boolean',
    ]);

    expect(() =>
      validateFieldDefinition({
        key: 'roast',
        label: 'Roast',
        type: 'choice',
        options: [],
      }),
    ).toThrow();

    const parsed = createCustomCollectionSchema.parse({
      name: 'Coffee Beans',
      fields: [
        { key: 'origin', label: 'Origin', type: 'text' },
        { key: 'roast', label: 'Roast', type: 'choice', options: ['Light', 'Medium', 'Dark'] },
      ],
    });

    expect(parsed.labelKind).toBe('plain');
    expect(parsed.fields).toHaveLength(2);
  });
});
