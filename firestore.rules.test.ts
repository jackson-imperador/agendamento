/**
 * Phase 0 Payload-First Security Test Specification for Barbearia IMPERADOR.
 * Verifies that all Dirty Dozen adversarial payloads are rejected with PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
  reason: string;
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    collection: 'appointments/appt-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'appt-1', ownerUid: 'anon', status: 'pending_approval' },
    reason: 'Unauthenticated request without existing deterministic cli_(p|e)_* profile cannot create appointment.'
  },
  {
    id: 'DD-02',
    collection: 'admins/spoof-uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'spoof-uid', email: 'jackson.tcrx@gmail.com', role: 'owner' },
    reason: 'Unverified email token cannot escalate to admin.'
  },
  {
    id: 'DD-03',
    collection: 'clients/user-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'user-1', ownerUid: 'user-1', tier: 'Clube Black Imperial', points: 0 },
    reason: 'Clients cannot self-assign paid VIP tiers on registration.'
  },
  {
    id: 'DD-04',
    collection: 'clients/user-2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'user-2', ownerUid: 'user-2', tier: 'Cliente Cadastrado', points: 500 },
    reason: 'Clients cannot self-grant welcome loyalty points.'
  },
  {
    id: 'DD-05',
    collection: 'appointments/appt-2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'appt-2', ownerUid: 'user-1', isVerified: true },
    reason: 'Shadow ghost fields rejected by keys().hasOnly().'
  },
  {
    id: 'DD-06',
    collection: 'appointments/appt-3',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'appt-3', ownerUid: 'victim-uid', status: 'confirmed' },
    reason: 'Owner UID spoofing rejected by identity integrity check.'
  },
  {
    id: 'DD-07',
    collection: `appointments/${'a'.repeat(160)}`,
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'bad' },
    reason: 'Oversized document ID rejected by isValidId().'
  },
  {
    id: 'DD-08',
    collection: 'clients',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'Blanket collection list without ownerUid or staffEmails match is denied.'
  },
  {
    id: 'DD-09',
    collection: 'appointments/appt-cancelled',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'confirmed' },
    reason: 'Cancelled appointments are terminally locked for non-admin callers.'
  },
  {
    id: 'DD-10',
    collection: 'public_storefront/catalog',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { docType: 'catalog', servicesJson: '[]' },
    reason: 'Non-admin callers cannot modify public storefront catalog.'
  },
  {
    id: 'DD-11',
    collection: 'appointments/appt-4',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'appt-4', ownerUid: 'user-1', serverCreatedAt: '2020-01-01T00:00:00Z' },
    reason: 'Backdated client timestamps rejected by request.time check.'
  },
  {
    id: 'DD-12',
    collection: 'public_storefront/schedule',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { docType: 'schedule', bookedSlotKeys: new Array(1050).fill('x') },
    reason: 'Unbounded slot array rejected by size <= 1000 guard.'
  }
];
