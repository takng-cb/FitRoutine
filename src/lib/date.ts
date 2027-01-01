/** 端末ローカル時刻ベースの日付ユーティリティ。UTC変換は挟まない */

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function today(): string {
  return toDateKey(new Date());
}

export function tomorrow(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toDateKey(d);
}

export function addDays(dateKey: string, days: number): string {
  const d = fromDateKey(dateKey);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

export function fromDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function dowOf(dateKey: string): number {
  return fromDateKey(dateKey).getDay();
}

const DOW_JA = ['日', '月', '火', '水', '木', '金', '土'];

export function formatDateJa(dateKey: string): string {
  const d = fromDateKey(dateKey);
  return `${d.getMonth() + 1}月${d.getDate()}日(${DOW_JA[d.getDay()]})`;
}

/** Date の時刻部分を "07:45" 形式に */
export function toTimeKey(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** "07:45" を当日の Date に */
export function timeToDate(dateKey: string, time: string): Date {
  const d = fromDateKey(dateKey);
  const [h, m] = time.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d;
}

/** 7日移動平均。日付昇順の配列を受け取り、同じ長さで返す */
export function movingAverage(values: (number | null)[], window = 7): (number | null)[] {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1).filter((v): v is number => v != null);
    if (slice.length === 0) return null;
    return slice.reduce((a, b) => a + b, 0) / slice.length;
  });
}
