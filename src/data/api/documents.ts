import { createCollection } from '../store';
import { documents as documentsSeed } from '../fixtures/documents';
import type { Document } from '../types';

const collection = createCollection<Document>('documents', documentsSeed);

export function getDocuments(): Document[] {
  return collection.getAll();
}

export function getDocument(id: string): Document | undefined {
  return collection.getById(id);
}

export function addDocument(data: Omit<Document, 'id'>): Document {
  return collection.add(data);
}

export function updateDocument(id: string, patch: Partial<Omit<Document, 'id'>>): Document | undefined {
  return collection.update(id, patch);
}

export function deleteDocument(id: string): void {
  collection.remove(id);
}
