// 月のカレンダー表（横に月〜日の7日、週ごとに行が変わる）。月タブと購入タブで共用
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SAKURA } from './theme';
import { dayKey, getMonthDays } from './dateUtil';

const HEAD = ['月', '火', '水', '木', '金', '土', '日'];

export default function MonthGrid({ monthOffset, onPressDay, onPressDate, renderDay, renderTop }) {
  const days = getMonthDays(monthOffset);
  const todayKey = dayKey(new Date());
  const lead = (days[0].getDay() + 6) % 7; // 1日の前の空き（月曜はじまり）
  const cells = [...Array(lead).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        {HEAD.map((h, i) => (
          <Text key={h} style={[styles.headText, i === 5 && { color: SAKURA.sat }, i === 6 && { color: SAKURA.sun }]}>
            {h}
          </Text>
        ))}
      </View>
      <ScrollView style={{ flex: 1 }}>
        {weeks.map((w, wi) => (
          <View key={wi} style={styles.week}>
            {w.map((d, i) => {
              if (!d) return <View key={i} style={[styles.cell, styles.empty]} />;
              const key = dayKey(d);
              const color = i === 6 ? SAKURA.sun : i === 5 ? SAKURA.sat : SAKURA.text;
              return (
                <Pressable
                  key={key}
                  onPress={() => onPressDay && onPressDay(key)}
                  style={[styles.cell, key === todayKey && styles.today]}
                >
                  <Pressable onPress={() => (onPressDate || onPressDay)(key)} hitSlop={4}>
                    <Text style={[styles.date, { color }]}>{d.getDate()}</Text>
                  </Pressable>
                  {renderTop ? renderTop(key) : null}
                  {renderDay(key)}
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#fff' },
  head: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: SAKURA.line },
  headText: { flex: 1, textAlign: 'center', fontSize: 11, color: SAKURA.text, paddingVertical: 2 },
  week: { flexDirection: 'row', minHeight: 72, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: SAKURA.line },
  cell: { flex: 1, padding: 2, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: SAKURA.line, overflow: 'hidden' },
  empty: { backgroundColor: SAKURA.bg },
  today: { backgroundColor: '#FFF0F4' },
  date: { fontSize: 12, fontWeight: 'bold' },
});
