export const BOOKING_STATUSES = [
  'Requested',
  'Accepted',
  'On the way',
  'In Progress',
  'Completed',
  'Cancelled',
];

export const SERVICE_CATEGORIES = [
  'AC & HVAC',
  'Electrical',
  'Plumbing',
  'Appliance Repair',
  'Carpentry',
  'Home Cleaning',
];

export const SERVICE_AREAS = [
  'Gulberg',
  'DHA',
  'Model Town',
  'Johar Town',
  'Bahria Town',
  'Clifton',
  'F-7 / F-8',
];

export function formatPKR(amount) {
  return `PKR ${Number(amount || 0).toLocaleString('en-PK')}`;
}

export function formatDateTime(iso) {
  try {
    return new Intl.DateTimeFormat('en-PK', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function getStatusStyles(status) {
  switch (status) {
    case 'Completed':
      return { text: 'text-emerald-800', bg: 'bg-emerald-50', border: 'border-emerald-200' };
    case 'In Progress':
    case 'On the way':
      return { text: 'text-sky-800', bg: 'bg-sky-50', border: 'border-sky-200' };
    case 'Accepted':
      return { text: 'text-teal-800', bg: 'bg-teal-50', border: 'border-teal-200' };
    case 'Cancelled':
      return { text: 'text-rose-800', bg: 'bg-rose-50', border: 'border-rose-200' };
    default:
      return { text: 'text-amber-800', bg: 'bg-amber-50', border: 'border-amber-200' };
  }
}
