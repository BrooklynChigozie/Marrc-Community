import { createCollection } from '../store';
import { interactions as interactionsSeed } from '../fixtures/interactions';
import type { Interaction } from '../types';

const collection = createCollection<Interaction>('interactions', interactionsSeed);

export function getInteractions(): Interaction[] {
  return collection.getAll();
}

export function getInteraction(id: string): Interaction | undefined {
  return collection.getById(id);
}

export function addInteraction(data: Omit<Interaction, 'id'>): Interaction {
  return collection.add(data);
}

export function updateInteraction(
  id: string,
  patch: Partial<Omit<Interaction, 'id'>>
): Interaction | undefined {
  return collection.update(id, patch);
}

export function deleteInteraction(id: string): void {
  collection.remove(id);
}
