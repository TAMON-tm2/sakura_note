// 購入タブ：月の毎日を上から並べ、「購入した日」と「購入予定日」を一覧にする
// ・日付の行をタップ →「購入した」「購入予定」を選んで記録を追加
// ・記録をタップ → 詳細（作成日時・場所・バーコード読取）
import { useContext, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { ScaleContext } from './scale';
import MonthGrid from './MonthGrid';
import { SAKURA } from './theme';
import { formatDay } from './dateUtil';

export const KIND = {
  bought: { icon: '🛒', label: '購入した', color: '#43A047' },
  planned: { icon: '📅', label: '購入予定', color: '#1E88E5' },
};
export const itemName = (p) => p.name || (p.product && p.product.name) || '（品名なし）';

export default function PurchaseList({ monthOffset, purchases, onAdd, onOpen }) {
  const sc = useContext(ScaleContext);
  const [pickDay, setPickDay] = useState(null);
  const map = {};
  purchases.forEach((p) => (map[p.day] = map[p.day] || []).push(p));

  return (
    <View style={{ flex: 1 }}>
      <MonthGrid
        monthOffset={monthOffset}
        onPressDay={setPickDay}
        renderDay={(key) =>
          (map[key] || []).map((p) => (
            <Pressable key={p.id} onPress={() => onOpen(p)} style={styles.item}>
              <Text style={{ fontSize: 9 * sc }}>{KIND[p.kind].icon}</Text>
              <Text style={[styles.word, { fontSize: 10 * sc, color: KIND[p.kind].color }]} numberOfLines={1}>
                {itemName(p)}
              </Text>
            </Pressable>
          ))
        }
      />

      {/* 日付をタップしたときの選択 */}
      <Modal visible={!!pickDay} transparent animationType="fade" onRequestClose={() => setPickDay(null)}>
        <Pressable style={styles.backdrop} onPress={() => setPickDay(null)}>
          <View style={styles.dialog}>
            <Text style={styles.dTitle}>{pickDay ? formatDay(pickDay) : ''}</Text>
            {Object.entries(KIND).map(([k, v]) => (
              <Pressable
                key={k}
                style={[styles.choice, { borderColor: v.color }]}
                onPress={() => {
                  const day = pickDay;
                  setPickDay(null);
                  onAdd(day, k);
                }}
              >
                <Text style={[styles.choiceText, { color: v.color }]}>
                  {v.icon} {v.label}
                </Text>
              </Pressable>
            ))}
            <Pressable onPress={() => setPickDay(null)} style={styles.cancel}>
              <Text style={{ color: SAKURA.sub }}>キャンセル</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: '#fff' },
  row: { flexDirection: 'row', minHeight: 30, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: SAKURA.line },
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
  item: { flexDirection: 'row', alignItems: 'center', gap: 1, minHeight: 14 },
  word: { flexShrink: 1, fontWeight: 'bold' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: 40 },
  dialog: { backgroundColor: '#fff', borderRadius: 14, padding: 18, gap: 10 },
  dTitle: { fontSize: 16, fontWeight: 'bold', color: SAKURA.text, textAlign: 'center' },
  choice: { borderWidth: 2, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  choiceText: { fontSize: 16, fontWeight: 'bold' },
  cancel: { alignItems: 'center', paddingVertical: 6 },
});
