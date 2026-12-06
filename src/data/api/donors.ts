import { createCollection } from '../store';
import { donors as donorsSeed } from '../fixtures/donors';
import type { Donor } from '../types';

const collection = createCollection<Donor>('donors', donorsSeed);

export function getDonors(): Donor[] {
  return collection.getAll();
}

export function getDonor(id: string): Donor | undefined {
  return collection.getById(id);
}

export function addDonor(data: Omit<Donor, 'id'>): Donor {
  return collection.add(data);
}

export function updateDonor(id: string, patch: Partial<Omit<Donor, 'id'>>): Donor | undefined {
  return collection.update(id, patch);
}

export function deleteDonor(id: string): void {
  collection.remove(id);
}
