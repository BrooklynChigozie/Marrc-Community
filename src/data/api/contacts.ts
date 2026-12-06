import { createCollection } from '../store';
import { contacts as contactsSeed } from '../fixtures/contacts';
import type { Contact } from '../types';

const collection = createCollection<Contact>('contacts', contactsSeed);

export function getContacts(): Contact[] {
  return collection.getAll();
}

export function getContact(id: string): Contact | undefined {
  return collection.getById(id);
}

export function addContact(data: Omit<Contact, 'id'>): Contact {
  return collection.add(data);
}

export function updateContact(id: string, patch: Partial<Omit<Contact, 'id'>>): Contact | undefined {
  return collection.update(id, patch);
}

export function deleteContact(id: string): void {
  collection.remove(id);
}
