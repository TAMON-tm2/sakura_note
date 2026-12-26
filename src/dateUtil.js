// 日付まわりの小さな関数
const pad = (n) => String(n).padStart(2, '0');
export const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

export function dayKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// weekOffset 週ずらした週の月曜日〜日曜日（7日分）
export function getWeekDays(weekOffset) {
  const today = new Date();
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const diff = (monday.getDay() + 6) % 7; // 月曜=0
  monday.setDate(monday.getDate() - diff + weekOffset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

export function formatDateTime(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}(${WEEKDAYS[d.getDay()]}) ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// 'YYYY-MM-DD' ⇔ Date
export function keyToDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key, n) {
  const d = keyToDate(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

// a から b まで何日あるか（b が前なら負）
export function diffDays(a, b) {
  return Math.round((keyToDate(b) - keyToDate(a)) / 86400000);
}

// '2026-12-08' → '12/8(火)'
export function formatDay(key) {
  const d = keyToDate(key);
  return `${d.getMonth() + 1}/${d.getDate()}(${WEEKDAYS[d.getDay()]})`;
}

// '2026-12-08' → '2026/12/8(火)'（年も分かるように）
export function formatDayY(key) {
  return `${keyToDate(key).getFullYear()}/${formatDay(key)}`;
}

// 分 → '9:30'
export function formatMin(m) {
  return `${Math.floor(m / 60)}:${pad(m % 60)}`;
}

// monthOffset か月ずらした月の1日〜末日
export function getMonthDays(monthOffset) {
  const t = new Date();
  const first = new Date(t.getFullYear(), t.getMonth() + monthOffset, 1);
  const n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return Array.from({ length: n }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1));
}

// 今月から見て、その日の月は何か月先か
export function monthOffsetFor(key) {
  const d = keyToDate(key);
  const t = new Date();
  return (d.getFullYear() - t.getFullYear()) * 12 + (d.getMonth() - t.getMonth());
}

// 今週から見て、その日の週は何週先か（月曜はじまり）
export function weekOffsetFor(key) {
  const mon = (d) => {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x;
  };
  return Math.round((mon(keyToDate(key)) - mon(new Date())) / (7 * 86400000));
}

// 週表示の横位置と時刻の対応（横幅を5等分して見立てる）
//   左の1/5 = 0〜9時、まん中の3/5 = 9〜20時、右の1/5 = 20〜24時
const TIME_SCALE = [
  [0, 0],
  [9 * 60, 0.2],
  [20 * 60, 0.8],
  [24 * 60, 1],
];
export function timeToFx(min) {
  for (let i = 1; i < TIME_SCALE.length; i++) {
    const [m0, f0] = TIME_SCALE[i - 1];
    const [m1, f1] = TIME_SCALE[i];
    if (min <= m1) return f0 + ((Math.max(min, m0) - m0) / (m1 - m0)) * (f1 - f0);
  }
  return 1;
}

// 記録を表示する横位置（カレンダーで時間指定があれば開始時刻の位置、なければ置いた場所）
export function stampFx(st) {
  if (st.area === 'cal' && st.time) return Math.min(0.97, Math.max(0.03, timeToFx(st.time.start)));
  return st.fx;
}

// カレンダーでアイコンを置く日（⏰締切は終了日、それ以外は置いた日＝開始日）
export function iconDay(st) {
  return st.shape === 'deadline' && st.endDay ? st.endDay : st.day;
}

// その日を含む週の月曜日（'YYYY-MM-DD'）
export function mondayKey(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return dayKey(x);
}

// フリーメモがどの週のものか（置いたときの週。古い記録は作った日の週）
export function memoWeek(st) {
  return st.week || mondayKey(new Date(st.createdAt));
}
