// 右下の ⋮ →「フィルタ」：アイコン・色・単語で、表示する記録を絞り込む
// ・アイコンと色は、選んだものと同じ記録だけ（「指定なし」なら絞り込まない）
// ・単語は部分一致（「会」なら「会議」「会食」「打ち合わせ会」も表示）
// ・3つとも指定したときは、全部に当てはまる記録だけを表示する
// ・選ぶとすぐに反映する（アプリを閉じると解除される）
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ShapeIcon } from './Stamp';
import { COLORS, SAKURA, SHAPE_GROUPS, SHAPE_NAMES, emojiOf, shapeName } from './theme';
import { formatDayY, formatMin, iconDay, memoWeek } from './dateUtil';

export const EMPTY_FILTER = { shape: null, color: null, word: '' };

export const isFilterOn = (f) => !!(f && (f.shape || f.color || (f.word || '').trim()));

// 記録が条件に当てはまるか
export function matchFilter(st, f) {
  if (!isFilterOn(f)) return true;
  if (f.shape && st.shape !== f.shape) return false;
  if (f.color && st.color !== f.color) return false;
  const q = (f.word || '').trim().toLowerCase();
  if (q && !(st.word || '').toLowerCase().includes(q)) return false;
  return true;
}

// 画面下に出す「いまの条件」の説明（色は App.js で丸を描く）
export function filterLabel(f) {
  const parts = [];
  if (f.shape) parts.push(emojiOf(f.shape) || SHAPE_NAMES[f.shape] || 'アイコン');
  if ((f.word || '').trim()) parts.push(`「${f.word.trim()}…」`);
  return parts.join(' ');
}

export default function FilterModal({ visible, filter, setFilter, words = [], count, total, onClose }) {
  const f = filter || EMPTY_FILTER;
  const set = (patch) => setFilter({ ...f, ...patch });
  // 形の分類（いま選んでいるアイコンが入っている分類から）
  const [group, setGroup] = useState(() => Math.max(0, SHAPE_GROUPS.findIndex((g) => f.shape && g.list.includes(f.shape))));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.dialog} onPress={() => {}}>
          <ScrollView contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>🔍 フィルタ</Text>
            <Text style={styles.sub}>
              {isFilterOn(f) ? `表示中：${count} 件 ／ 全部で ${total} 件` : `指定なし（全部で ${total} 件を表示）`}
            </Text>

            {/* アイコン */}
            <View style={styles.head}>
              <Text style={styles.label}>アイコン</Text>
              {f.shape ? (
                <View style={styles.picked}>
                  {emojiOf(f.shape) ? (
                    <Text style={{ fontSize: 18 }}>{emojiOf(f.shape)}</Text>
                  ) : (
                    <ShapeIcon shape={f.shape} color={f.color || SAKURA.text} size={18} />
                  )}
                </View>
              ) : null}
              <Chip label="指定なし" on={!f.shape} onPress={() => set({ shape: null })} />
            </View>
            <View style={styles.tabs}>
              {SHAPE_GROUPS.map((g, i) => (
                <Pressable key={g.label} onPress={() => setGroup(i)} style={[styles.tab, group === i && styles.chipOn]}>
                  <Text style={styles.tabIcon}>{g.icon}</Text>
                  <Text style={[styles.tabText, group === i && { color: '#fff', fontWeight: 'bold' }]} numberOfLines={1}>
                    {g.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <ScrollView key={group} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.icons}>
              {SHAPE_GROUPS[group].list.map((s) => {
                const e = emojiOf(s);
                const on = f.shape === s;
                return (
                  <Pressable key={s} onPress={() => set({ shape: on ? null : s })} style={[styles.emoji, on && styles.shapeOn]}>
                    {e ? <Text style={styles.emojiText}>{e}</Text> : <ShapeIcon shape={s} color={f.color || SAKURA.text} size={22} />}
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* 色 */}
            <View style={styles.head}>
              <Text style={styles.label}>色</Text>
              <Chip label="指定なし" on={!f.color} onPress={() => set({ color: null })} />
            </View>
            <View style={styles.row}>
              {COLORS.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => set({ color: f.color === c ? null : c })}
                  style={[styles.color, { backgroundColor: c }, f.color === c && styles.colorOn]}
                />
              ))}
            </View>

            {/* 単語（前方一致） */}
            <Text style={styles.label}>単語（入れた文字を含むものを表示）</Text>
            <View style={styles.nameRow}>
              <TextInput
                value={f.word}
                onChangeText={(t) => set({ word: t })}
                placeholder="例：会（会議・打ち合わせ会も表示）"
                style={[styles.input, { flex: 1, minWidth: 0 }]}
                autoCorrect={false}
                autoCapitalize="none"
              />
              {(f.word || '').length ? (
                <Pressable onPress={() => set({ word: '' })} hitSlop={8}>
                  <Text style={styles.clear}>✕</Text>
                </Pressable>
              ) : null}
            </View>
            {words.length ? (
              <View style={styles.row}>
                {words.map((w) => (
                  <Chip key={w} label={w} on={f.word === w} onPress={() => set({ word: f.word === w ? '' : w })} />
                ))}
              </View>
            ) : null}

            <View style={styles.btns}>
              <Pressable onPress={() => setFilter(EMPTY_FILTER)} style={styles.btn}>
                <Text style={[styles.btnText, { color: SAKURA.sun }]}>全部解除</Text>
              </Pressable>
              <Pressable onPress={onClose} style={[styles.btn, styles.btnMain]}>
                <Text style={[styles.btnText, { color: '#fff' }]}>閉じる</Text>
              </Pressable>
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// フィルタに当てはまる予定の一覧（フィルタ中の表示の「一覧」ボタンから開く）
// ・カレンダーの予定は日付順（同じ日は開始時刻順）、そのあとにフリーメモを週の順に並べる
// ・タップするとその予定へ移動する（onPick）
const sortKey = (st) =>
  st.area === 'cal'
    ? `0 ${iconDay(st)} ${st.time ? String(st.time.start).padStart(4, '0') : '9999'} ${st.createdAt}`
    : `1 ${memoWeek(st)} ${st.createdAt}`;

export function FilterListModal({ visible, items = [], onPick, onClose }) {
  const list = [...items].sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : sortKey(a) > sortKey(b) ? 1 : 0));
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.dialog, { paddingBottom: 12 }]} onPress={() => {}}>
          <Text style={styles.title}>🔍 一覧（{list.length} 件）</Text>
          <Text style={styles.sub}>タップすると、その予定の週へ移動します</Text>
          <ScrollView style={{ flexGrow: 0, flexShrink: 1 }}>
            {list.length ? (
              list.map((st) => {
                const isCal = st.area === 'cal';
                const where = isCal ? formatDayY(iconDay(st)) : `メモ ${formatDayY(memoWeek(st))}〜`;
                const time = isCal && st.time ? `${formatMin(st.time.start)}〜${formatMin(st.time.end)}` : '';
                return (
                  <Pressable
                    key={st.id}
                    onPress={() => onPick(st)}
                    style={({ pressed }) => [styles.item, pressed && { backgroundColor: SAKURA.light }]}
                  >
                    <Text style={[styles.itemDay, !isCal && { color: SAKURA.sub }]} numberOfLines={1}>
                      {where}
                    </Text>
                    <View style={styles.itemIcon}>
                      {st.shape === 'none' ? (
                        <View style={[styles.itemDot, { backgroundColor: st.color }]} />
                      ) : (
                        <ShapeIcon shape={st.shape} color={st.color} size={18} />
                      )}
                    </View>
                    <Text style={[styles.itemWord, st.done && styles.itemDone]} numberOfLines={1}>
                      {(st.word || '').trim() || shapeName(st.shape)}
                    </Text>
                    {time ? <Text style={styles.itemTime}>{time}</Text> : null}
                  </Pressable>
                );
              })
            ) : (
              <Text style={[styles.sub, { paddingVertical: 12 }]}>当てはまる予定はありません</Text>
            )}
          </ScrollView>
          <Pressable onPress={onClose} style={[styles.btn, styles.btnMain, { alignSelf: 'flex-end', marginTop: 10 }]}>
            <Text style={[styles.btnText, { color: '#fff' }]}>閉じる</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Chip({ label, on, onPress }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: 24 },
  dialog: { backgroundColor: '#fff', borderRadius: 14, padding: 18, maxHeight: '92%' },
  title: { fontSize: 17, fontWeight: 'bold', color: SAKURA.text },
  sub: { fontSize: 12, color: SAKURA.sub, marginBottom: 4 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  picked: { minWidth: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, color: SAKURA.sub, flexShrink: 1 },
  row: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { borderWidth: 1, borderColor: SAKURA.line, borderRadius: 8, padding: 10, fontSize: 16 },
  clear: { fontSize: 16, color: SAKURA.sub, paddingHorizontal: 4 },
  color: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: '#fff' },
  colorOn: { borderColor: '#333' },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: SAKURA.line,
    backgroundColor: '#fff',
  },
  chipOn: { backgroundColor: SAKURA.main, borderColor: SAKURA.main },
  chipText: { fontSize: 13, color: SAKURA.text },
  tabs: { flexDirection: 'row', gap: 4 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 3, borderRadius: 10, borderWidth: 1, borderColor: SAKURA.line },
  tabIcon: { fontSize: 16, lineHeight: 20, includeFontPadding: false },
  tabText: { fontSize: 10, color: SAKURA.text },
  icons: { flexDirection: 'row', gap: 6, paddingRight: 4 },
  emoji: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  emojiText: { fontSize: 22, lineHeight: 28, textAlign: 'center', includeFontPadding: false },
  shapeOn: { backgroundColor: SAKURA.light, borderWidth: 1.5, borderColor: SAKURA.main },
  btns: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  btn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8 },
  btnMain: { backgroundColor: SAKURA.main },
  btnText: { fontSize: 15, color: SAKURA.text, fontWeight: 'bold' },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: SAKURA.line,
  },
  itemDay: { width: 112, fontSize: 13, color: SAKURA.text, fontWeight: 'bold' },
  itemIcon: { width: 24, alignItems: 'center' },
  itemDot: { width: 10, height: 10, borderRadius: 5 },
  itemWord: { flex: 1, fontSize: 14, color: SAKURA.text },
  itemDone: { color: SAKURA.sub, textDecorationLine: 'line-through' },
  itemTime: { fontSize: 12, color: SAKURA.sub },
});
