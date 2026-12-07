// 日付を「1週間後・1ヶ月後…」やカレンダーで選ぶ部品（購入の「次の購入予定」と、予定の「移動」で共用）
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SAKURA } from './theme';
import { addDays, dayKey, keyToDate } from './dateUtil';

// 選択肢：[表示, 数, 'd'=日 / 'm'=月]
export const NEXT = [
  ['1週間', 7, 'd'],
  ['2週間', 14, 'd'],
  ['3週間', 21, 'd'],
  ['1ヶ月', 1, 'm'],
  ['3ヶ月', 3, 'm'],
  ['半年', 6, 'm'],
  ['1年', 12, 'm'],
];

// n か月後（月末は調整：1/31 の1か月後 → 2/28）
export function addMonths(key, n) {
  const d = keyToDate(key);
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  t.setDate(Math.min(d.getDate(), last));
  return dayKey(t);
}

export const afterKey = (base, n, unit) => (unit === 'm' ? addMonths(base, n) : addDays(base, n));

// 日付を選ぶ小さなカレンダー（月曜はじまり）
export function MiniCalendar({ base, offset, setOffset, onPick }) {
  const b = keyToDate(base);
  const first = new Date(b.getFullYear(), b.getMonth() + offset, 1);
  const n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const cells = [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  return (
    <View style={styles.mini}>
      <View style={styles.miniHead}>
        <Pressable onPress={() => setOffset(offset - 1)} hitSlop={10}>
          <Text style={styles.miniArrow}>‹</Text>
        </Pressable>
        <Text style={styles.miniTitle}>
          {first.getFullYear()}年{first.getMonth() + 1}月
        </Text>
        <Pressable onPress={() => setOffset(offset + 1)} hitSlop={10}>
          <Text style={styles.miniArrow}>›</Text>
        </Pressable>
      </View>
      <View style={styles.miniGrid}>
        {['月', '火', '水', '木', '金', '土', '日'].map((w) => (
          <Text key={w} style={styles.miniWd}>{w}</Text>
        ))}
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={styles.miniCell} />;
          const key = dayKey(new Date(first.getFullYear(), first.getMonth(), d));
          return (
            <Pressable key={i} style={[styles.miniCell, key === base && styles.miniBase]} onPress={() => onPick(key)}>
              <Text style={[styles.miniDay, i % 7 === 5 && { color: SAKURA.sat }, i % 7 === 6 && { color: SAKURA.sun }]}>{d}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// 「1週間・2週間…・1年・🗓 カレンダー」のボタン一式。選んだ日付（'YYYY-MM-DD'）を onPick に渡す
export function DateChoices({ base, onPick }) {
  const [cal, setCal] = useState(null); // カレンダー：表示中の月のずれ（null＝閉じている）
  return (
    <>
      <View style={styles.row}>
        {NEXT.map(([label, n, unit]) => (
          <Pressable key={label} onPress={() => onPick(afterKey(base, n, unit))} style={styles.addBtn}>
            <Text style={styles.addText}>{label}</Text>
          </Pressable>
        ))}
        <Pressable onPress={() => setCal(cal === null ? 0 : null)} style={[styles.addBtn, cal !== null && styles.addOn]}>
          <Text style={styles.addText}>🗓 カレンダー</Text>
        </Pressable>
      </View>
      {cal !== null ? (
        <MiniCalendar
          base={base}
          offset={cal}
          setOffset={setCal}
          onPick={(key) => {
            setCal(null);
            onPick(key);
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  addBtn: { alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 14, borderWidth: 1, borderColor: SAKURA.line },
  addText: { fontSize: 12, color: '#1E88E5' },
  addOn: { backgroundColor: '#E3F2FD', borderColor: '#1E88E5' },
  mini: { borderWidth: 1, borderColor: SAKURA.line, borderRadius: 8, padding: 6 },
  miniHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
  miniArrow: { fontSize: 22, color: SAKURA.main },
  miniTitle: { fontSize: 14, fontWeight: 'bold', color: SAKURA.text },
  miniGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  miniWd: { width: '14.28%', textAlign: 'center', fontSize: 11, color: SAKURA.sub },
  miniCell: { width: '14.28%', height: 32, alignItems: 'center', justifyContent: 'center' },
  miniBase: { backgroundColor: SAKURA.light, borderRadius: 16 },
  miniDay: { fontSize: 14, color: SAKURA.text },
});
