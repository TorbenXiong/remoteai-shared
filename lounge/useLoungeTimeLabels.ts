import { useEffect, useMemo, useState } from 'react';
import type { LoungeMessage } from './types';

const TIME_GAP_MS = 5 * 60_000;

function loungeTimeFormatter(locale: string, today: Date) {
  const year = today.getFullYear();
  const monday = today.getDate() - (today.getDay() || 7) + 1;
  const weekStart = new Date(year, today.getMonth(), monday);
  const weekEnd = new Date(year, today.getMonth(), monday + 7);
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long' });
  const monthDay = new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric' });
  const fullDate = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', day: 'numeric' });

  return (date: Date) => {
    const clock = time.format(date);
    if (date.toDateString() === today.toDateString()) return clock;
    if (date >= weekStart && date < weekEnd) return `${weekday.format(date)} ${clock}`;
    const format = date.getFullYear() === year ? monthDay : fullDate;
    return `${format.format(date)} ${clock}`;
  };
}

export function useLoungeTimeFormatter(locale: string) {
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    const timer = setTimeout(() => setToday(new Date()), midnight.getTime() - Date.now());
    return () => clearTimeout(timer);
  }, [today]);
  return useMemo(() => loungeTimeFormatter(locale, today), [locale, today]);
}

export function useLoungeTimeLabels(messages: LoungeMessage[], locale: string) {
  const format = useLoungeTimeFormatter(locale);
  return useMemo(() => {
    const dates = messages.map(message => new Date(message.sentAt));
    return dates.map((date, index) => {
      const previous = dates[index - 1];
      if (previous && date.getTime() - previous.getTime() <= TIME_GAP_MS
        && date.toDateString() === previous.toDateString()) return;
      return format(date);
    });
  }, [messages, format]);
}
