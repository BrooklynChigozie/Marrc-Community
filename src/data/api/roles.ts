import { roles as rolesSeed } from '../fixtures/roles';
import type { Role } from '../types';

export function getRoles(): Role[] {
  return rolesSeed;
}

export function getRole(id: string): Role | undefined {
  return rolesSeed.find((role) => role.id === id);
}
