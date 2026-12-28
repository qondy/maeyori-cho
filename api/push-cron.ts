// 毎晩21時ごろ（Vercel Cron・UTC 12時）、きょうの前進をまだ記録していない人に知らせる。直近30日に記録がない人には送らない
import { runCron, jstToday } from './_push';
import type { Req, Res } from './_push';
import { ACTIVE_WITHIN_DAYS, buildReminder } from './_reminder';

export default function handler(req: Req, res: Res): Promise<void> {
  return runCron(req, res, async (db, uid, today) => {
    // date フィールド（YYYY-MM-DD）で直近30日ぶんだけ読む。文面に記録の中身は使わない
    const from = jstToday(new Date(Date.parse(`${today}T12:00:00+09:00`) - ACTIVE_WITHIN_DAYS * 86_400_000));
    const snap = await db
      .collection('users')
      .doc(uid)
      .collection('steps')
      .where('date', '>=', from)
      .where('date', '<=', today)
      .select('date')
      .get();
    const dates = snap.docs.map((d) => d.get('date')).filter((v): v is string => typeof v === 'string');
    const body = buildReminder(dates, today);
    if (!body) return null;
    return { title: 'まえより帳', body, tag: 'daily-reminder' };
  });
}
