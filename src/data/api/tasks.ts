import { createCollection } from '../store';
import { tasks as tasksSeed } from '../fixtures/tasks';
import type { Task } from '../types';

const collection = createCollection<Task>('tasks', tasksSeed);

export function getTasks(): Task[] {
  return collection.getAll();
}

export function getTask(id: string): Task | undefined {
  return collection.getById(id);
}

export function addTask(data: Omit<Task, 'id'>): Task {
  return collection.add(data);
}

export function updateTask(id: string, patch: Partial<Omit<Task, 'id'>>): Task | undefined {
  return collection.update(id, patch);
}

export function deleteTask(id: string): void {
  collection.remove(id);
}
