// 購入記録の詳細（作成日時・場所・品名・購入/予定・日付・バーコードで商品情報）
import { useState } from 'react';
import { ActivityIndicator, Image, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import BarcodeScanner from './BarcodeScanner';
import { KIND } from './PurchaseList';
import { lookupBarcode, searchUrl } from './barcode';
import { SAKURA } from './theme';
import { addDays, dayKey, formatDateTime, formatDay, keyToDate } from './dateUtil';

// 次の購入予定の選択肢：[表示, 数, 'd'=日 / 'm'=月]
const NEXT = [
  ['1週間', 7, 'd'],
  ['2週間', 14, 'd'],
  ['3週間', 21, 'd'],
  ['1ヶ月', 1, 'm'],
  ['3ヶ月', 3, 'm'],
  ['半年', 6, 'm'],
  ['1年', 12, 'm'],
];

// n か月後（月末は調整：1/31 の1か月後 → 2/28）
function addMonths(key, n) {
  const d = keyToDate(key);
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  t.setDate(Math.min(d.getDate(), last));
  return dayKey(t);
}

// 日付を選ぶ小さなカレンダー（月曜はじまり）
function MiniCalendar({ base, offset, setOffset, onPick }) {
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

export default function PurchaseModal({ item, isNew, onChange, onDelete, onClose, onAddNext }) {
  const [scan, setScan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [cal, setCal] = useState(null); // カレンダー入力：表示中の月のずれ（null＝閉じている）
  if (!item) return null;
  const set = (patch) => onChange({ ...item, ...patch });
  const pr = item.product;

  const onScanned = async (code) => {
    setScan(false);
    setBusy(true);
    setMsg('');
    const info = await lookupBarcode(code);
    setBusy(false);
    if (info) {
      onChange({ ...item, barcode: code, product: info, name: item.name || [info.brand, info.name].filter(Boolean).join(' ') });
    } else {
      onChange({ ...item, barcode: code });
      setMsg('商品情報が見つかりませんでした（品名は手入力してください）');
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.dialog} onPress={() => {}}>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 8, paddingBottom: 4 }} keyboardShouldPersistTaps="handled">
            <View style={styles.top}>
              <Text style={{ fontSize: 30 }}>{KIND[item.kind].icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>作成日時</Text>
                <Text style={styles.time}>{formatDateTime(item.createdAt)}</Text>
                <Text style={styles.label}>場所</Text>
                {item.location ? (
                  <Pressable
                    onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${item.location.lat},${item.location.lng}`)}
                  >
                    <Text style={styles.link}>
                      {item.location.address || `${item.location.lat.toFixed(5)}, ${item.location.lng.toFixed(5)}`}（地図で見る）
                    </Text>
                  </Pressable>
                ) : (
                  <Text style={styles.label}>{isNew ? '取得中…' : '記録なし'}</Text>
                )}
              </View>
              {/* カメラ：バーコードを写して商品情報を取得（Web 版ではカメラを使わないので出さない） */}
              {Platform.OS !== 'web' ? (
                <Pressable onPress={() => setScan(true)} style={styles.cam} hitSlop={6}>
                  <Text style={{ fontSize: 26 }}>📷</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.row}>
              {Object.entries(KIND).map(([k, v]) => (
                <Pressable
                  key={k}
                  onPress={() => set({ kind: k })}
                  style={[styles.chip, item.kind === k && { backgroundColor: v.color, borderColor: v.color }]}
                >
                  <Text style={[styles.chipText, item.kind === k && { color: '#fff' }]}>
                    {v.icon} {v.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>日付</Text>
            <View style={styles.stepper}>
              <Pressable onPress={() => set({ day: addDays(item.day, -1) })} hitSlop={6} style={styles.stepBtn}>
                <Text style={styles.stepBtnText}>−</Text>
              </Pressable>
              <Text style={styles.stepValue}>{formatDay(item.day)}</Text>
              <Pressable onPress={() => set({ day: addDays(item.day, 1) })} hitSlop={6} style={styles.stepBtn}>
                <Text style={styles.stepBtnText}>＋</Text>
              </Pressable>
            </View>

            <Text style={styles.label}>品名</Text>
            <TextInput
              style={styles.input}
              value={item.name || ''}
              onChangeText={(v) => set({ name: v })}
              placeholder="例：牛乳"
            />

            {busy ? <ActivityIndicator color={SAKURA.main} /> : null}
            {msg ? <Text style={styles.warn}>{msg}</Text> : null}
            {item.url ? (
              <View style={styles.product}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>画像検索で保存したページ</Text>
                  <Pressable onPress={() => Linking.openURL(item.url)}>
                    <Text style={styles.link} numberOfLines={2}>
                      {item.urlTitle || item.url}
                    </Text>
                  </Pressable>
                </View>
                <Pressable onPress={() => set({ url: '', urlTitle: '' })} hitSlop={8}>
                  <Text style={styles.label}>✕</Text>
                </Pressable>
              </View>
            ) : null}
            {item.barcode ? (
              <View style={styles.product}>
                {pr && pr.image ? <Image source={{ uri: pr.image }} style={styles.img} /> : null}
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>バーコード：{item.barcode}</Text>
                  {pr ? (
                    <>
                      {pr.name ? <Text style={styles.pName}>{pr.name}</Text> : null}
                      {pr.brand ? <Text style={styles.pText}>メーカー：{pr.brand}</Text> : null}
                      {pr.quantity ? <Text style={styles.pText}>内容量：{pr.quantity}</Text> : null}
                      {pr.category ? <Text style={styles.pText}>分類：{pr.category}</Text> : null}
                    </>
                  ) : null}
                  <Pressable onPress={() => Linking.openURL(searchUrl(item.barcode))}>
                    <Text style={styles.link}>Webで調べる</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

          </ScrollView>
          <View style={styles.next}>
          {/* 同じ品物の次回の予定をすぐ作る（スクロールしなくても見えるよう下に固定） */}
            <Text style={styles.label}>📅 次の購入予定を作る（{formatDay(item.day)} から）</Text>
            <View style={styles.row}>
              {NEXT.map(([label, n, unit]) => (
                <Pressable
                  key={label}
                  onPress={() => onAddNext(item, unit === 'm' ? addMonths(item.day, n) : addDays(item.day, n))}
                  style={styles.addBtn}
                >
                  <Text style={styles.addText}>{label}</Text>
                </Pressable>
              ))}
              <Pressable onPress={() => setCal(cal ? null : 0)} style={[styles.addBtn, cal !== null && styles.addOn]}>
                <Text style={styles.addText}>🗓 カレンダー</Text>
              </Pressable>
            </View>
            {cal !== null ? (
              <MiniCalendar
                base={item.day}
                offset={cal}
                setOffset={setCal}
                onPick={(key) => {
                  setCal(null);
                  onAddNext(item, key);
                }}
              />
            ) : null}

          </View>
          {/* 削除・閉じるはスクロールしなくても見えるよう、いつも下に固定 */}
          <View style={styles.btns}>
            <Pressable onPress={() => onDelete(item)} style={styles.btn}>
              <Text style={[styles.btnText, { color: SAKURA.sun }]}>🗑 削除</Text>
            </Pressable>
            <Pressable onPress={onClose} style={[styles.btn, styles.btnMain]}>
              <Text style={[styles.btnText, { color: '#fff' }]}>{isNew ? '決定' : '閉じる'}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
      <BarcodeScanner
        visible={scan}
        onScanned={onScanned}
        onSaveUrl={({ url, title }) => {
          setScan(false);
          set({ url, urlTitle: title, name: !item.name || item.name === item.urlTitle ? title : item.name });
        }}
        onClose={() => setScan(false)}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: 24 },
  dialog: { backgroundColor: '#fff', borderRadius: 14, padding: 18, maxHeight: '92%' },
  top: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  cam: { width: 48, height: 48, borderRadius: 24, backgroundColor: SAKURA.light, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, color: SAKURA.sub },
  time: { fontSize: 16, color: SAKURA.text, fontWeight: 'bold' },
  link: { fontSize: 13, color: '#1565C0', textDecorationLine: 'underline' },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: SAKURA.line },
  chipText: { fontSize: 14, color: SAKURA.text, fontWeight: 'bold' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: SAKURA.light, alignItems: 'center', justifyContent: 'center' },
  stepBtnText: { fontSize: 18, color: SAKURA.main, fontWeight: 'bold' },
  stepValue: { minWidth: 90, textAlign: 'center', fontSize: 16, fontWeight: 'bold', color: SAKURA.text },
  input: { borderWidth: 1, borderColor: SAKURA.line, borderRadius: 8, padding: 10, fontSize: 16 },
  warn: { fontSize: 12, color: SAKURA.sun },
  product: { flexDirection: 'row', gap: 10, padding: 8, borderRadius: 8, backgroundColor: SAKURA.bg },
  img: { width: 64, height: 64, borderRadius: 6, backgroundColor: '#eee' },
  pName: { fontSize: 15, fontWeight: 'bold', color: SAKURA.text },
  pText: { fontSize: 12, color: SAKURA.text },
  next: { gap: 4, paddingTop: 6, borderTopWidth: 1, borderTopColor: SAKURA.line },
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
  btns: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  btn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8 },
  btnMain: { backgroundColor: SAKURA.main },
  btnText: { fontSize: 15, color: SAKURA.text, fontWeight: 'bold' },
});
