// 右側：自由に記録できるメモ
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Stamp from './Stamp';
import { SAKURA } from './theme';
import { dayKey, getWeekDays, memoWeek } from './dateUtil';

// 週ごとのフリーメモ：表示中の週（カレンダーと同じ週）のメモだけを出す
export default function MemoPane({ stamps, selectedId, weekOffset, setWeekOffset, onAdd, onOpen, onMove }) {
  const size = useRef(null);
  const [areaWidth, setAreaWidth] = useState(0);
  const days = getWeekDays(weekOffset);
  const week = dayKey(days[0]);
  const memo = stamps.filter((st) => st.area === 'memo' && memoWeek(st) === week);

  return (
    <View style={styles.pane}>
      <View style={styles.header}>
        <Pressable hitSlop={10} onPress={() => setWeekOffset(weekOffset - 1)}>
          <Text style={styles.arrow}>‹</Text>
        </Pressable>
        <Pressable onPress={() => setWeekOffset(0)} style={{ flexShrink: 1, flexGrow: 1, alignItems: 'center' }}>
          <Text style={styles.title} numberOfLines={1}>
            メモ {days[0].getMonth() + 1}/{days[0].getDate()}〜{days[6].getMonth() + 1}/{days[6].getDate()}（{memo.length}）
            {weekOffset !== 0 ? ' ⟲' : ''}
          </Text>
        </Pressable>
        <Pressable hitSlop={10} onPress={() => setWeekOffset(weekOffset + 1)}>
          <Text style={styles.arrow}>›</Text>
        </Pressable>
      </View>
      <View style={styles.area}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onLayout={(e) => {
            size.current = e.nativeEvent.layout;
            setAreaWidth(e.nativeEvent.layout.width);
          }}
          onPress={(e) => {
            const s = size.current;
            if (!s || !s.width) return;
            onAdd({
              area: 'memo',
              week, // この週のメモとして保存
              fx: (e.nativeEvent.locationX ?? e.nativeEvent.offsetX) / s.width,
              fy: (e.nativeEvent.locationY ?? e.nativeEvent.offsetY) / s.height,
            });
          }}
        />
        {memo.map((st) => (
          <Stamp
            key={st.id}
            stamp={st}
            selected={st.id === selectedId}
            onPress={onOpen}
            onMove={(m, dx, dy) => {
              const s = size.current;
              if (!s || !s.width) return;
              const c = (v) => Math.min(0.97, Math.max(0.03, v));
              onMove({ ...m, fx: c(m.fx + dx / s.width), fy: c(m.fy + dy / s.height) });
            }}
            areaWidth={areaWidth}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pane: { flex: 1, backgroundColor: SAKURA.bg },
  header: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    backgroundColor: SAKURA.light,
  },
  title: { fontSize: 13, color: SAKURA.text, fontWeight: 'bold' },
  arrow: { fontSize: 24, color: SAKURA.main, fontWeight: 'bold', paddingHorizontal: 4 },
  area: { flex: 1, overflow: 'hidden' },
});
