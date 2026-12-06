import type { BookingStatus, UserRole } from '../models/schemas.ts';

export const SERVICE_CATEGORIES = [
  'AC & HVAC',
  'Electrical',
  'Plumbing',
  'Appliance Repair',
  'Carpentry',
  'Home Cleaning',
] as const;

export const SERVICE_AREAS = [
  'Gulberg',
  'DHA',
  'Model Town',
  'Johar Town',
  'Bahria Town',
  'Clifton',
  'F-7 / F-8',
] as const;

export const BOOKING_STATUSES: BookingStatus[] = [
  'Requested',
  'Accepted',
  'On the way',
  'In Progress',
  'Completed',
  'Cancelled',
];

// Allowed state transitions enforced on the backend before any booking update
export const ALLOWED_STATUS_TRANSITIONS: Record<
  BookingStatus,
  Array<{ to: BookingStatus; roles: UserRole[] }>
> = {
  Requested: [
    { to: 'Accepted', roles: ['provider'] },
    { to: 'Cancelled', roles: ['customer', 'admin'] },
  ],
  Accepted: [
    { to: 'On the way', roles: ['provider'] },
    { to: 'Cancelled', roles: ['customer', 'provider', 'admin'] },
  ],
  'On the way': [
    { to: 'In Progress', roles: ['provider'] },
    { to: 'Cancelled', roles: ['admin'] },
  ],
  'In Progress': [
    { to: 'Completed', roles: ['provider'] },
    { to: 'Cancelled', roles: ['admin'] },
  ],
  Completed: [],
  Cancelled: [],
};

export function formatTrackingNumber(seq: number): string {
  const year = new Date().getFullYear();
  return `SH-${year}-${String(seq).padStart(4, '0')}`;
}

export function formatReceiptNumber(seq: number): string {
  const year = new Date().getFullYear();
  return `RCP-${year}-${String(seq).padStart(4, '0')}`;
}
