// 時間の範囲を選ぶバー（0:00〜24:00）。つまみを左右に動かして開始・終了を決める
// バーのどこかを触ると、近いほうのつまみがそこへ移動し、そのまま指で動かせます
import { useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { SAKURA } from './theme';
import { formatMin } from './dateUtil';

const DAY = 24 * 60;
const SNAP = 15; // 15分きざみ
const THUMB = 26;

export default function TimeRangeBar({ start, end, color, onChange }) {
  const [width, setWidth] = useState(0);
  const [editing, setEditing] = useState(null); // 'start' | 'end' | null（時刻の文字をタップして直接選ぶ）

  // 直接選んだ時刻を反映（開始＜終了になるよう、もう片方を必要ならずらす）
  const pick = (which, m) => {
    if (which === 'start') {
      const s2 = Math.min(m, DAY - SNAP);
      onChange({ start: s2, end: end > s2 ? end : Math.min(DAY, s2 + 60) });
    } else {
      const e2 = Math.max(m, SNAP);
      onChange({ start: start < e2 ? start : Math.max(0, e2 - 60), end: e2 });
    }
  };
  // つまみを動かしている間も最新の値を使えるように ref に入れておく
  const st = useRef({});
  st.current = { start, end, width, onChange };
  const active = useRef(null);
  const grabX = useRef(0);

  const toMin = (x) => {
    const w = st.current.width - THUMB;
    if (w <= 0) return 0;
    const m = ((x - THUMB / 2) / w) * DAY;
    return Math.min(DAY, Math.max(0, Math.round(m / SNAP) * SNAP));
  };

  const move = (x) => {
    const { start: s, end: e, onChange: cb } = st.current;
    const m = toMin(x);
    if (active.current === 'start') cb({ start: Math.min(m, e - SNAP), end: e });
    else cb({ start: s, end: Math.max(m, s + SNAP) });
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const x = e.nativeEvent.locationX;
        grabX.current = x;
        const m = toMin(x);
        const { start: s, end: e2 } = st.current;
        // 近いほうのつまみを動かす
        active.current = Math.abs(m - s) < Math.abs(m - e2) ? 'start' : 'end';
        move(x);
      },
      onPanResponderMove: (_, g) => move(grabX.current + g.dx),
      onPanResponderRelease: () => (active.current = null),
    })
  ).current;

  const pos = (m) => (m / DAY) * Math.max(0, width - THUMB);

  return (
    <View>
      <View style={styles.valueRow}>
        <Pressable onPress={() => setEditing(editing === 'start' ? null : 'start')} hitSlop={6}>
          <Text style={[styles.value, styles.valueBtn, editing === 'start' && styles.valueOn]}>{formatMin(start)}</Text>
        </Pressable>
        <Text style={styles.value}>〜</Text>
        <Pressable onPress={() => setEditing(editing === 'end' ? null : 'end')} hitSlop={6}>
          <Text style={[styles.value, styles.valueBtn, editing === 'end' && styles.valueOn]}>{formatMin(end)}</Text>
        </Pressable>
      </View>
      {editing ? (
        <TimePicker
          label={editing === 'start' ? '開始' : '終了'}
          value={editing === 'start' ? start : end}
          maxHour={editing === 'start' ? 23 : 24}
          color={color}
          onPick={(m) => pick(editing, m)}
          onClose={() => setEditing(null)}
        />
      ) : null}
      <View
        style={styles.touch}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        {...pan.panHandlers}
      >
        <View pointerEvents="none" style={styles.track} />
        {width > 0 ? (
          <>
            <View
              pointerEvents="none"
              style={[
                styles.fill,
                { left: pos(start) + THUMB / 2, width: pos(end) - pos(start), backgroundColor: color },
              ]}
            />
            <View pointerEvents="none" style={[styles.thumb, { left: pos(start), borderColor: color }]} />
            <View pointerEvents="none" style={[styles.thumb, { left: pos(end), borderColor: color }]} />
          </>
        ) : null}
      </View>
      <View style={styles.ticks} pointerEvents="none">
        {[0, 6, 12, 18, 24].map((h) => (
          <Text key={h} style={styles.tick}>
            {h}
          </Text>
        ))}
      </View>
    </View>
  );
}

// 時（0〜23 / 終了は24まで）と分（00・15・30・45）をタップで選ぶ
function TimePicker({ label, value, maxHour, color, onPick, onClose }) {
  const h = Math.floor(value / 60);
  const m = value % 60;
  const hours = Array.from({ length: maxHour + 1 }, (_, i) => i);
  return (
    <View style={styles.picker}>
      <View style={styles.pickerHead}>
        <Text style={styles.pickerTitle}>{label}の時刻を選ぶ</Text>
        <Pressable onPress={onClose} hitSlop={8}>
          <Text style={styles.pickerClose}>決定</Text>
        </Pressable>
      </View>
      <View style={styles.grid}>
        {hours.map((x) => (
          <Pressable
            key={x}
            onPress={() => onPick(x === 24 ? DAY : x * 60 + m)}
            style={[styles.cell, h === x && { backgroundColor: color, borderColor: color }]}
          >
            <Text style={[styles.cellText, h === x && { color: '#fff' }]}>{x}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.grid}>
        {[0, 15, 30, 45].map((x) => (
          <Pressable
            key={x}
            disabled={h === 24}
            onPress={() => onPick(h * 60 + x)}
            style={[
              styles.cell,
              styles.minCell,
              m === x && { backgroundColor: color, borderColor: color },
              h === 24 && x !== 0 && { opacity: 0.3 },
            ]}
          >
            <Text style={[styles.cellText, m === x && { color: '#fff' }]}>:{String(x).padStart(2, '0')}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  valueRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginBottom: 2 },
  valueBtn: {
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: SAKURA.line,
    overflow: 'hidden',
  },
  valueOn: { backgroundColor: SAKURA.light, borderColor: SAKURA.main },
  picker: { borderWidth: 1, borderColor: SAKURA.line, borderRadius: 10, padding: 8, gap: 6, marginVertical: 4 },
  pickerHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pickerTitle: { fontSize: 12, color: SAKURA.sub },
  pickerClose: { fontSize: 14, color: SAKURA.main, fontWeight: 'bold' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cell: {
    width: 34,
    height: 30,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: SAKURA.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  minCell: { width: 52 },
  cellText: { fontSize: 13, color: SAKURA.text },
  value: { fontSize: 16, fontWeight: 'bold', color: SAKURA.text, textAlign: 'center' },
  touch: { height: 40, justifyContent: 'center' },
  track: {
    position: 'absolute',
    left: THUMB / 2,
    right: THUMB / 2,
    height: 6,
    borderRadius: 3,
    backgroundColor: SAKURA.light,
  },
  fill: { position: 'absolute', height: 6, borderRadius: 3 },
  thumb: {
    position: 'absolute',
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: '#fff',
    borderWidth: 3,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
  ticks: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: THUMB / 2 - 4 },
  tick: { fontSize: 10, color: SAKURA.sub },
});
