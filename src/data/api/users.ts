import { createCollection } from '../store';
import { users as usersSeed } from '../fixtures/users';
import type { User } from '../types';

const collection = createCollection<User>('users', usersSeed);

export function getUsers(): User[] {
  return collection.getAll();
}

export function getUser(id: string): User | undefined {
  return collection.getById(id);
}

export function addUser(data: Omit<User, 'id'>): User {
  return collection.add(data);
}

export function updateUser(id: string, patch: Partial<Omit<User, 'id'>>): User | undefined {
  return collection.update(id, patch);
}

export function deleteUser(id: string): void {
  collection.remove(id);
}
