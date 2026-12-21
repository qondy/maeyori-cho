/**
 * 直近1年のヒートマップ（記録した日ほど濃くなるマス目）。
 * ライブラリなし・DOM APIだけで描く（文字列は textContent / aria-label で入れるのでXSS対策済み）。
 * マスが小さいので、タップするとその日の内容を下の1行に出す（もう一度タップで戻る）。
 */
import { addDays, parseKey } from './dates';

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export interface YearHeatmapOptions {
  today: string;
  /** 表示する週の数（今日の週を含む） */
  weeks?: number;
  /** 月曜始まりにするか（アプリのカレンダーに合わせる） */
  mondayFirst?: boolean;
  levelOf: (key: string) => HeatLevel;
  /** マスの読み上げ・タップ時に出す1行 */
  labelOf: (key: string) => string;
  /** 何もタップしていないときに出す1行 */
  summary: string;
}

export const YEAR_WEEKS = 53;

/** 列（週）ごとに7日分の日付。今日より先は null */
export function buildWeeks(today: string, weeks = YEAR_WEEKS, mondayFirst = false): (string | null)[][] {
  const dow = (parseKey(today).getDay() + (mondayFirst ? 6 : 0)) % 7;
  const start = addDays(today, -dow - (weeks - 1) * 7);
  const cols: (string | null)[][] = [];
  for (let c = 0; c < weeks; c++) {
    const col: (string | null)[] = [];
    for (let r = 0; r < 7; r++) {
      const key = addDays(start, c * 7 + r);
      col.push(key > today ? null : key);
    }
    cols.push(col);
  }
  return cols;
}

/** 表示している期間で、条件を満たした日数といちばん長い連続日数 */
export function summarizeWeeks(weeks: (string | null)[][], hit: (key: string) => boolean): { days: number; best: number } {
  let days = 0;
  let best = 0;
  let run = 0;
  weeks.forEach((col) => col.forEach((key) => {
    if (!key) return;
    if (hit(key)) {
      days++;
      run++;
      if (run > best) best = run;
    } else {
      run = 0;
    }
  }));
  return { days, best };
}

const DOW_SUN = ['日', '月', '火', '水', '木', '金', '土'];
const DOW_MON = ['月', '火', '水', '木', '金', '土', '日'];

function div(className: string, text?: string): HTMLDivElement {
  const el = document.createElement('div');
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/** 月の名前を出す列（その週に1日がある列。先頭の列は次の1日まで3週以上あるときだけ） */
function monthLabels(weeks: (string | null)[][]): { col: number; text: string }[] {
  const firsts: { col: number; text: string }[] = [];
  weeks.forEach((col, c) => {
    const first = col.find((k) => k !== null && k.endsWith('-01'));
    if (first) firsts.push({ col: c, text: `${Number(first.slice(5, 7))}月` });
  });
  const head = weeks[0].find((k) => k !== null);
  if (head && (firsts.length === 0 || firsts[0].col >= 3) && !head.endsWith('-01')) {
    firsts.unshift({ col: 0, text: `${Number(head.slice(5, 7))}月` });
  }
  return firsts;
}

export function renderYearHeatmap(container: HTMLElement, opts: YearHeatmapOptions): void {
  const weeks = buildWeeks(opts.today, opts.weeks ?? YEAR_WEEKS, opts.mondayFirst ?? false);
  container.style.setProperty('--yheat-weeks', String(weeks.length));

  const caption = div('yheat__caption', opts.summary);
  caption.setAttribute('aria-live', 'polite');
  let selected: HTMLButtonElement | null = null;

  const dowNames = opts.mondayFirst ? DOW_MON : DOW_SUN;
  const dow = div('yheat__dow');
  dow.setAttribute('aria-hidden', 'true');
  dowNames.forEach((name) => {
    dow.append(div('yheat__dow-label', name === '月' || name === '水' || name === '金' ? name : ''));
  });

  const months = div('yheat__months');
  months.setAttribute('aria-hidden', 'true');
  const labels = monthLabels(weeks);
  labels.forEach((m, i) => {
    const next = labels[i + 1]?.col ?? weeks.length;
    const label = div('yheat__month', m.text);
    label.style.gridColumn = `${m.col + 1} / span ${Math.max(1, Math.min(4, next - m.col))}`;
    months.append(label);
  });

  const grid = div('yheat__grid');
  weeks.forEach((col) => col.forEach((key) => {
    if (!key) {
      grid.append(div('yheat__cell is-empty'));
      return;
    }
    const label = opts.labelOf(key);
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = `yheat__cell yheat--${opts.levelOf(key)}${key === opts.today ? ' is-today' : ''}`;
    cell.title = label;
    cell.setAttribute('aria-label', label);
    cell.addEventListener('click', () => {
      if (selected) selected.classList.remove('is-selected');
      if (selected === cell) {
        selected = null;
        caption.textContent = opts.summary;
        return;
      }
      selected = cell;
      cell.classList.add('is-selected');
      caption.textContent = label;
    });
    grid.append(cell);
  }));

  // 右端（今日）から見えるように、横スクロールは rtl で持ち、中身だけ ltr に戻す
  const inner = div('yheat__inner');
  inner.append(months, grid);
  const scroll = div('yheat__scroll');
  scroll.append(inner);
  const body = div('yheat__body');
  body.append(dow, scroll);

  const legend = div('yheat__legend');
  legend.setAttribute('aria-hidden', 'true');
  legend.append(div('yheat__legend-text', '少ない'));
  ([0, 1, 2, 3, 4] as HeatLevel[]).forEach((lv) => legend.append(div(`yheat__swatch yheat--${lv}`)));
  legend.append(div('yheat__legend-text', '多い'));

  const foot = div('yheat__foot');
  foot.append(caption, legend);

  container.replaceChildren(body, foot);
}
