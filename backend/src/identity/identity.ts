import { ForbiddenException } from '@nestjs/common';
import type { Role } from '../../../src/models/ai-studio.js';

export type Principal = { userId: string; workspaceId: string; role: Role };

// Single local owner. Only reachable in the local profile; a deployment needs real sign-in.
export const localOwner: Principal = {
  userId: '00000000-0000-4000-8000-000000000001',
  workspaceId: '00000000-0000-4000-8000-000000000002',
  role: 'owner',
};

export function requireAccess(principal: Principal, action: 'read' | 'write'): void {
  if (action === 'write' && principal.role === 'viewer') {
    throw new ForbiddenException('Your role is read-only.');
  }
}
