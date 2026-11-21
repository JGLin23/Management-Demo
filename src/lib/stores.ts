// Three made-up stores. The names are placeholders, not real locations.

export type Store = {
  id: string;
  name: string;
  fridges: number;
  freezers: number;
  /** Stores without a sushi train skip that HACCP check entirely. */
  hasTrain: boolean;
  /** Till float the cash check-out subtracts, until the owner changes it. */
  defaultFloat: number;
};

export const STORES: Store[] = [
  { id: "riverside", name: "Riverside", fridges: 3, freezers: 1, hasTrain: true, defaultFloat: 300 },
  { id: "hillcrest", name: "Hillcrest", fridges: 2, freezers: 1, hasTrain: false, defaultFloat: 250 },
  { id: "bayview", name: "Bayview", fridges: 2, freezers: 2, hasTrain: true, defaultFloat: 300 },
];

export function storeById(id: string): Store {
  return STORES.find((s) => s.id === id) ?? STORES[0];
}

export function storeName(id: string): string {
  return storeById(id).name;
}
