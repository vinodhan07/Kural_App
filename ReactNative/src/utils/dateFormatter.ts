/**
 * Formats a timestamp into a natural, human-friendly relative date string.
 * Examples:
 * - "Today at 02:45 PM"
 * - "Yesterday at 06:10 PM"
 * - "Thu at 11:20 AM" (if within last 6 days)
 * - "Oct 12 at 09:00 AM" (if older)
 */
export function formatRelativeDate(timestamp: number): string {
  const noteDate = new Date(timestamp);
  const now = new Date();

  const isToday =
    noteDate.getDate() === now.getDate() &&
    noteDate.getMonth() === now.getMonth() &&
    noteDate.getFullYear() === now.getFullYear();

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday =
    noteDate.getDate() === yesterday.getDate() &&
    noteDate.getMonth() === yesterday.getMonth() &&
    noteDate.getFullYear() === yesterday.getFullYear();

  const timeStr = noteDate.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });

  if (isToday) {
    return `Today at ${timeStr}`;
  }

  if (isYesterday) {
    return `Yesterday at ${timeStr}`;
  }

  // If within the last 6 days, show weekday name
  const diffDays = Math.round((now.getTime() - noteDate.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays > 0 && diffDays < 7) {
    const weekday = noteDate.toLocaleDateString(undefined, { weekday: "short" });
    return `${weekday} at ${timeStr}`;
  }

  // Otherwise show month and day
  const dateStr = noteDate.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  return `${dateStr} at ${timeStr}`;
}

export function formatDateGroup(timestamp: number): string {
  const noteDate = new Date(timestamp);
  return noteDate.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatTimeShort(timestamp: number): string {
  const noteDate = new Date(timestamp);
  const now = new Date();
  const isToday =
    noteDate.getDate() === now.getDate() &&
    noteDate.getMonth() === now.getMonth() &&
    noteDate.getFullYear() === now.getFullYear();

  const time = noteDate
    .toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
    .toLowerCase();

  if (isToday) {
    return time;
  }

  const monthDay = noteDate.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  return `${monthDay}, ${time}`;
}

