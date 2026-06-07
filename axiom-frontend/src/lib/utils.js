/**
 * Parse a date string from the API, ensuring UTC interpretation.
 * Backend timestamps are UTC but may lack the "Z" suffix (especially from SQLite).
 * Without "Z", browsers interpret them as local time, causing offset bugs.
 */
export function parseUTCDate(dateStr) {
  if (!dateStr) return new Date();
  // If the string has no timezone indicator, append Z to force UTC interpretation
  const str = String(dateStr);
  if (!str.endsWith('Z') && !str.includes('+') && !/\d{2}:\d{2}$/.test(str.slice(-6))) {
    return new Date(str + 'Z');
  }
  return new Date(str);
}

/**
 * Format a date as a relative time string (e.g., "2 hours ago", "3 days ago")
 */
export function formatRelativeDate(date) {
  const now = new Date();
  const diff = now - date;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const weeks = Math.floor(days / 7);
  const months = Math.floor(days / 30);

  if (seconds < 0) return 'just now'; // Guard against slight clock skew
  if (seconds < 60) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days}d ago`;
  if (weeks < 4) return `${weeks}w ago`;
  if (months < 12) return `${months}mo ago`;

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Format a date as a readable string (e.g., "Mar 15, 2026")
 */
export function formatDate(date) {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
