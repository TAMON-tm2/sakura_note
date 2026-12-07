// 月表示：月〜日を横に並べたカレンダー（週ごとに行）に、各日の記録を書き出す
// 並び順：時間指定なし → 時間指定あり（開始の早い順）
import { useContext } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MonthGrid from './MonthGrid';
import { ScaleContext } from './scale';
import { ShapeIcon } from './Stamp';
import { SAKURA, SHAPE_NAMES, TASK_SHAPES } from './theme';
import { dayKey, formatDay, formatMin, getMonthDays, iconDay } from './dateUtil';

// 期間の注記：⏰締切は「（12/1〜）」、それ以外は「（〜12/4）」
function rangeNote(st) {
  const start = st.area === 'cal' ? st.day : st.startDay;
  if (!start || !st.endDay || start === st.endDay) return '';
  return st.shape === 'deadline' ? `（${formatDay(start)}〜）` : `（〜${formatDay(st.endDay)}）`;
}

function sortItems(a, b) {
  const ta = a.time ? a.time.start : -1;
  const tb = b.time ? b.time.start : -1;
  if (ta !== tb) return ta - tb;
  return a.createdAt < b.createdAt ? -1 : 1;
}

// その日に載せる記録：カレンダーに置いたもの＋日付を指定したフリーメモ（開始日があれば開始日）
function itemsByDay(stamps) {
  const map = {};
  stamps.forEach((st) => {
    const key =
      st.area === 'cal'
        ? iconDay(st)
        : st.shape === 'deadline'
          ? st.endDay || st.startDay
          : st.startDay || st.endDay;
    if (!key) return;
    (map[key] = map[key] || []).push(st);
  });
  Object.values(map).forEach((list) => list.sort(sortItems));
  return map;
}

// 2日以上の期間がある記録を集め、重ならないように段（レーン）を割り当てる
const MAX_LANES = 3;
function rangeLanes(stamps, firstKey, lastKey) {
  const ranges = [];
  stamps.forEach((st) => {
    const start = st.area === 'cal' ? st.day : st.startDay;
    const end = st.endDay;
    if (!start || !end || end <= start) return; // 1日だけのものは線なし
    if (end < firstKey || start > lastKey) return; // この月と重ならない
    ranges.push({ id: st.id, start, end, color: st.color });
  });
  ranges.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  const laneEnds = [];
  ranges.forEach((r) => {
    let lane = laneEnds.findIndex((e) => e < r.start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = r.end;
    r.lane = lane;
  });
  return { ranges: ranges.filter((r) => r.lane < MAX_LANES), lanes: Math.min(laneEnds.length, MAX_LANES) };
}

// その日のマスの上部に、期間の線を横に引く（となりのマスとつながって見える）
function RangeBars({ ranges, lanes, k }) {
  if (!lanes) return null;
  return (
    <View pointerEvents="none" style={styles.bars}>
      {Array.from({ length: lanes }, (_, lane) => {
        const r = ranges.find((x) => x.lane === lane && x.start <= k && k <= x.end);
        if (!r) return <View key={lane} style={styles.bar} />;
        const s = r.start === k;
        const e = r.end === k;
        return (
          <View
            key={lane}
            style={[
              styles.bar,
              { backgroundColor: r.color, marginLeft: s ? 2 : -3, marginRight: e ? 2 : -3 },
              s && { borderTopLeftRadius: 2, borderBottomLeftRadius: 2 },
              e && { borderTopRightRadius: 2, borderBottomRightRadius: 2 },
            ]}
          />
        );
      })}
    </View>
  );
}

export default function MonthList({ monthOffset, stamps, onOpen, onPickDay }) {
  const sc = useContext(ScaleContext); // ピンチで変える文字の倍率
  const map = itemsByDay(stamps);
  const md = getMonthDays(monthOffset);
  const { ranges, lanes } = rangeLanes(stamps, dayKey(md[0]), dayKey(md[md.length - 1]));
  return (
    <MonthGrid
      monthOffset={monthOffset}
      renderTop={(k) => <RangeBars ranges={ranges} lanes={lanes} k={k} />}
      onPressDate={onPickDay} // 日付の数字をタップするとその週の表示へ
      renderDay={(key) =>
        (map[key] || []).map((st) => {
          const done = TASK_SHAPES.includes(st.shape) && st.done;
          return (
            <Pressable key={st.id} onPress={() => onOpen(st)} style={styles.item}>
              {st.shape === 'none' ? null : (
                <View style={done && { opacity: 0.45 }}>
                  <ShapeIcon shape={st.shape} color={st.color} size={9 * sc} />
                </View>
              )}
              <Text
                style={[styles.word, { fontSize: 10 * sc }, st.shape === 'none' && { color: st.color, fontWeight: 'bold' }, done && styles.done]}
                numberOfLines={1}
              >
                {st.time ? formatMin(st.time.start) + ' ' : ''}
                {st.word || (st.shape === 'none' ? '・' : SHAPE_NAMES[st.shape])}
                {rangeNote(st)}
              </Text>
            </Pressable>
          );
        })
      }
    />
  );
}

const styles = StyleSheet.create({
  bars: { gap: 2, marginVertical: 2 },
  bar: { height: 3 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 1, minHeight: 14 },
  word: { flexShrink: 1, fontSize: 10, color: SAKURA.text },
  done: { textDecorationLine: 'line-through', color: '#999' },
});
