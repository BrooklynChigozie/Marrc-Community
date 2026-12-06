import { createCollection } from '../store';
import { matters as mattersSeed } from '../fixtures/matters';
import type { Matter } from '../types';

const collection = createCollection<Matter>('matters', mattersSeed);

export function getMatters(): Matter[] {
  return collection.getAll();
}

export function getMatter(id: string): Matter | undefined {
  return collection.getById(id);
}

export function addMatter(data: Omit<Matter, 'id'>): Matter {
  return collection.add(data);
}

export function updateMatter(id: string, patch: Partial<Omit<Matter, 'id'>>): Matter | undefined {
  return collection.update(id, patch);
}

export function deleteMatter(id: string): void {
  collection.remove(id);
}
