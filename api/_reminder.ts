// 夜の「きょうの前進がまだ」通知の判定（Firestore に触らない小さな関数。node で確かめやすいように分けている）
import { daysBetween } from './_push';

/** 直近この日数のあいだに1回も記録がない人には送らない（使っていない人を追いかけない） */
export const ACTIVE_WITHIN_DAYS = 30;

/**
 * steps の date（日本時間の YYYY-MM-DD）の一覧から、きょうの前進がまだで、直近30日に記録がある人にだけ文面を返す。
 * 送らない日は null。
 */
export function buildReminder(dates: string[], today: string): string | null {
  const days = new Set(dates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)));
  if (days.has(today)) return null;
  const active = Array.from(days).some((d) => {
    const ago = daysBetween(d, today);
    return ago >= 1 && ago <= ACTIVE_WITHIN_DAYS;
  });
  if (!active) return null;
  // きのうまでの連続日数（アプリの「連続（日）」と同じ数え方）
  let streak = 0;
  for (;;) {
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - (streak + 1));
    if (!days.has(d.toISOString().slice(0, 10))) break;
    streak += 1;
  }
  const lead = streak >= 2 ? `${streak}日連続で前進中です。` : '';
  return `${lead}きょうの前進はまだです。ちょっとしたことを1つだけでも記録しませんか？`;
}
