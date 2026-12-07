// 色・形・初期単語などの設定
export const COLORS = ['#FB8C00', '#FDD835', '#43A047', '#1E88E5', '#8E24AA', '#424242', '#E53935'];
export const SHAPES = ['deadline', 'todo', 'none', 'circle', 'square', 'triangle', 'diamond', 'star'];
// 完了チェック（☐→☑）ができる形
export const TASK_SHAPES = ['deadline', 'todo'];
export const EMOJI = { deadline: '⏰', todo: '📌' };
export const SHAPE_NAMES = {
  none: '図形なし',
  circle: '丸',
  square: '四角',
  triangle: '三角',
  diamond: 'ひし形',
  star: '星',
  deadline: '締切',
  todo: 'TODO',
};
// 絵文字の形（詳細画面の候補から選ぶ）。保存するときは 'emoji:🛒' のように記録する
export const EMOJI_GROUPS = [
  { label: '生活', list: ['🛒', '🍙', '☕', '🍺', '🎂', '💊', '🏥', '🏠', '🧺', '🗑️', '💰', '✂️'] },
  { label: '仕事・学校', list: ['💼', '📞', '✉️', '💻', '📚', '✏️', '📝', '🏫'] },
  { label: 'おでかけ・趣味', list: ['🚃', '🚗', '✈️', '🏃', '⚽', '🎵', '🎮', '📷'] },
  { label: '印・気持ち', list: ['❤️', '✨', '💡', '🎉', '⚠️', '❗', '❓', '🌸', '☀️', '☔', '🐶', '🐱'] },
];
export const emojiShape = (e) => `emoji:${e}`;
// 形から表示する絵文字（締切・TODO・絵文字の形。ほかは null）
export const emojiOf = (shape) =>
  EMOJI[shape] || (typeof shape === 'string' && shape.startsWith('emoji:') ? shape.slice(6) : null);
// 単語がないときに表示する名前
export const shapeName = (shape) => SHAPE_NAMES[shape] || emojiOf(shape) || '';

export const DEFAULT_WORDS = []; // 単語は自分で「＋」から追加する
// 以前の初期単語で、もう使わないもの（保存済みの候補からも1回だけ取り除く）
export const REMOVED_WORDS = ['予定', '重要', '済', '買物', 'アイデア'];
export const WORDS_VERSION = 3;

export const SAKURA = {
  main: '#E8708F',
  light: '#FCE4EC',
  bg: '#FFF8FA',
  line: '#F3C6D3',
  text: '#4A3A40',
  sub: '#9A8A90',
  sat: '#1E6FD9',
  sun: '#D93A3A',
};

// 設定メニュー（右下の ⋮）の色
export const MENU_COLORS = {
  main: SAKURA.main,
  light: SAKURA.light,
  line: SAKURA.line,
  text: SAKURA.text,
  sub: SAKURA.sub,
  bg: SAKURA.bg,
  danger: SAKURA.sun,
  ok: '#43A047',
};
