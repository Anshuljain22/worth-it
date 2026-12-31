import type { NotebookStore } from './notebookDb';

const inFlightSeeds = new Map<string, Promise<void>>();

export async function seedSampleNotebook(store: NotebookStore): Promise<void> {
  const existingPromise = inFlightSeeds.get(store.dbName);
  if (existingPromise) {
    return existingPromise;
  }

  const run = performSeed(store).finally(() => {
    inFlightSeeds.delete(store.dbName);
  });
  inFlightSeeds.set(store.dbName, run);
  return run;
}

async function performSeed(store: NotebookStore): Promise<void> {
  const collections = await store.ensureBuiltInCollections();
  const bySlug = new Map(collections.map((c) => [c.slug, c]));

  // Skip if user or seeder already has items
  for (const col of collections) {
    const existing = await store.listItemsByCollection(col.id);
    if (existing.length > 0) return;
  }

  const restaurants = bySlug.get('restaurants');
  const perfumes = bySlug.get('perfumes');
  const places = bySlug.get('places');
  const drinks = bySlug.get('drinks');
  const owned = bySlug.get('things-i-own');

  if (restaurants) {
    await store.createTriedItemWithEntry({
      collectionId: restaurants.id,
      name: 'Zaika Kitchen',
      area: 'Sample Area',
      tags: ['family', 'north-indian'],
      attributes: {
        cuisine: 'North Indian',
        priceForTwo: { amount: 600, currency: 'INR', coverage: 'for two' },
        vegFriendly: true,
      },
      isSample: true,
      entry: {
        visitedAt: '2026-12-18T14:30:00.000Z',
        verdict: 'go',
        reason: 'Rich butter chicken and quick table service.',
        score: 9,
        pricePaid: { amount: 600, currency: 'INR', coverage: 'for two' },
        whoWith: 'Family',
        subItems: [
          { name: 'Butter Chicken', verdict: 'order_again', note: 'Smoky gravy' },
          { name: 'Garlic Naan', verdict: 'skip', note: 'Too chewy once cool' },
        ],
        tags: ['family'],
      },
    });

    await store.createWantToTryItem({
      collectionId: restaurants.id,
      name: 'Sagar Dosa Corner',
      area: 'Sample Area',
      recommendedBy: 'Asha',
      recommendedNote: 'Go before 9am for ghee roast and filter coffee.',
      tags: ['breakfast', 'quick-bite'],
      isSample: true,
    });
  }

  if (perfumes) {
    await store.createTriedItemWithEntry({
      collectionId: perfumes.id,
      name: 'Cedar & Vetiver EDP',
      area: '',
      tags: ['work', 'monsoon'],
      attributes: {
        brand: 'Atelier Sample',
        topNotes: 'Bergamot, Black Pepper',
        heartNotes: 'Cedarwood, Iris',
        baseNotes: 'Vetiver, Musk',
        longevity: 'Long-lasting',
        projection: 'Moderate',
        runningLow: false,
      },
      isSample: true,
      entry: {
        visitedAt: '2026-12-12T08:00:00.000Z',
        verdict: 'go',
        reason: 'Clean dry wood scent that lasts all workday.',
        score: 8,
        pricePaid: { amount: 2400, currency: 'INR' },
        tags: ['work'],
      },
    });
  }

  if (places) {
    await store.createTriedItemWithEntry({
      collectionId: places.id,
      name: 'Old Botanical Greenhouse',
      area: 'Central Park',
      tags: ['weekend', 'quiet'],
      attributes: {
        bestTimeToGo: '7:00 AM',
        crowd: 'Chill',
        hiddenGem: true,
      },
      isSample: true,
      entry: {
        visitedAt: '2026-12-08T02:00:00.000Z',
        verdict: 'maybe',
        reason: 'Peaceful at sunrise, humid after 10am.',
        score: 7,
        tags: ['quiet'],
      },
    });
  }

  if (drinks) {
    await store.createTriedItemWithEntry({
      collectionId: drinks.id,
      name: 'Kokum Ginger Fizz',
      area: '',
      tags: ['summer', 'zero-proof'],
      attributes: {
        type: 'Soda',
        servingStyle: 'Over crushed ice with lime',
        pairing: 'Spicy bar snacks',
      },
      isSample: true,
      entry: {
        visitedAt: '2026-12-15T12:00:00.000Z',
        verdict: 'go',
        reason: 'Tart and refreshing without heavy syrup.',
        score: 9,
        pricePaid: { amount: 180, currency: 'INR' },
        tags: ['summer'],
      },
    });
  }

  if (owned) {
    await store.createTriedItemWithEntry({
      collectionId: owned.id,
      name: 'AeroPress Go',
      area: '',
      tags: ['coffee', 'travel'],
      attributes: {
        purchaseDate: '2026-11-15',
        price: { amount: 3800, currency: 'INR' },
        whereBought: 'Online',
      },
      isSample: true,
      entry: {
        visitedAt: '2026-11-15T09:00:00.000Z',
        verdict: 'go',
        reason: 'Zero-fuss travel coffee and fast rinse cleanup.',
        score: 9,
        pricePaid: { amount: 3800, currency: 'INR' },
        tags: ['travel'],
      },
    });
  }
}
