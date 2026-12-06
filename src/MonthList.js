// 月表示：その月の毎日を上から並べ、各日の記録を一覧に書き出す
// 並び順：時間指定なし → 時間指定あり（開始の早い順）
import { useContext } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ScaleContext } from './scale';
import { ShapeIcon } from './Stamp';
import { SAKURA, SHAPE_NAMES, TASK_SHAPES } from './theme';
import { WEEKDAYS, dayKey, formatDay, formatMin, getMonthDays, iconDay } from './dateUtil';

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

// 2日以上の期間がある記録を集め、重ならないように列（レーン）を割り当てる
const LANE_W = 7;
const MAX_LANES = 4;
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
  const shown = ranges.filter((r) => r.lane < MAX_LANES);
  return { ranges: shown, lanes: Math.min(laneEnds.length, MAX_LANES) };
}

// その日の行に、期間の線を1本ずつ描く（行をまたいでつながって見える）
function RangeGutter({ ranges, lanes, dayKeyStr }) {
  if (!lanes) return null;
  return (
    <View pointerEvents="none" style={{ width: lanes * LANE_W + 4 }}>
      {ranges
        .filter((r) => r.start <= dayKeyStr && dayKeyStr <= r.end)
        .map((r) => {
          const isStart = r.start === dayKeyStr;
          const isEnd = r.end === dayKeyStr;
          const left = 2 + r.lane * LANE_W;
          return (
            <View key={r.id} style={StyleSheet.absoluteFill}>
              <View
                style={{
                  position: 'absolute',
                  left: left + 1.5,
                  width: 3,
                  top: isStart ? '50%' : 0,
                  bottom: isEnd ? '50%' : 0,
                  backgroundColor: r.color,
                }}
              />
              {isStart || isEnd ? (
                <View
                  style={{
                    position: 'absolute',
                    left,
                    top: '50%',
                    marginTop: -3,
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: r.color,
                  }}
                />
              ) : null}
            </View>
          );
        })}
    </View>
  );
}

export default function MonthList({ monthOffset, stamps, onOpen, onPickDay }) {
  const sc = useContext(ScaleContext); // ピンチで変える文字の倍率
  const days = getMonthDays(monthOffset);
  const todayKey = dayKey(new Date());
  const map = itemsByDay(stamps);
  const { ranges, lanes } = rangeLanes(stamps, dayKey(days[0]), dayKey(days[days.length - 1]));

  return (
    <ScrollView style={styles.list}>
      {days.map((d) => {
        const key = dayKey(d);
        const wd = d.getDay();
        const color = wd === 0 ? SAKURA.sun : wd === 6 ? SAKURA.sat : SAKURA.text;
        const items = map[key] || [];
        return (
          <View key={key} style={[styles.row, key === todayKey && styles.today, wd === 0 && styles.weekEnd]}>
            {/* 日付をタップするとその週の表示へ */}
            <Pressable style={styles.label} onPress={() => onPickDay(key)} hitSlop={4}>
              <Text style={[styles.date, { color }]}>{d.getDate()}</Text>
              <Text style={[styles.wd, { color }]}>{WEEKDAYS[wd]}</Text>
            </Pressable>
            <RangeGutter ranges={ranges} lanes={lanes} dayKeyStr={key} />
            <View style={styles.items}>
              {items.map((st) => {
                const done = TASK_SHAPES.includes(st.shape) && st.done;
                return (
                  <Pressable key={st.id} onPress={() => onOpen(st)} style={styles.item}>
                    <View style={[styles.icon, { width: 18 * sc }, done && { opacity: 0.45 }]}>
                      {st.shape === 'none' ? null : <ShapeIcon shape={st.shape} color={st.color} size={13 * sc} />}
                    </View>
                    {st.time ? (
                      <Text style={[styles.time, { fontSize: 10 * sc }]}>
                        {formatMin(st.time.start)}-{formatMin(st.time.end)}
                      </Text>
                    ) : null}
                    <Text style={[styles.word, { fontSize: 12 * sc }, st.shape === 'none' && { color: st.color, fontWeight: 'bold' }, done && styles.done]} numberOfLines={1}>
                      {st.word || (st.shape === 'none' ? '・' : SHAPE_NAMES[st.shape])}
                      {rangeNote(st)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: '#fff' },
  row: {
    flexDirection: 'row',
    minHeight: 30,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: SAKURA.line,
  },
  weekEnd: { borderBottomWidth: 1.5, borderBottomColor: SAKURA.main },
  today: { backgroundColor: '#FFF0F4' },
  label: {
    width: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: SAKURA.line,
  },
  date: { fontSize: 13, fontWeight: 'bold' },
  wd: { fontSize: 10 },
  items: { flex: 1, paddingVertical: 3, paddingHorizontal: 4, gap: 2, justifyContent: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 20 },
  icon: { width: 18, alignItems: 'center' },
  time: { fontSize: 10, color: SAKURA.sub },
  word: { flexShrink: 1, fontSize: 12, color: SAKURA.text },
  done: { textDecorationLine: 'line-through', color: '#999' },
});
