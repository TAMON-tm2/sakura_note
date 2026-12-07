// 置いた記録をタップしたときの詳細（作成日時の確認・変更・削除）
import { useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import BarcodeScanner from './BarcodeScanner';
import { lookupBarcode, searchUrl } from './barcode';
import { ShapeIcon } from './Stamp';
import TimeRangeBar from './TimeRangeBar';
import { COLORS, SAKURA, SHAPE_GROUPS, TASK_SHAPES, emojiOf } from './theme';
import { addDays, dayKey, diffDays, formatDateTime, formatDay, formatMin, keyToDate, memoWeek, mondayKey } from './dateUtil';
import { DateChoices } from './DatePick';


export default function EditModal({ stamp, isNew, words = [], onChange, onDelete, onClose, onCopy }) {
  const [scan, setScan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState(false);
  // 形の分類（いま選んでいる形が入っている分類から）
  const [group, setGroup] = useState(() =>
    Math.max(0, SHAPE_GROUPS.findIndex((g) => stamp && g.list.includes(stamp.shape))),
  );
  const group0 = useRef(group); // 開いたときの分類（その中で選んでいるアイコンまでスクロールする）
  const iconsRef = useRef(null);
  if (!stamp) return null;
  const set = (patch) => onChange({ ...stamp, ...patch });
  const pr = stamp.product;

  // バーコードの名称をコピー → 単語の「貼り付け」で入れられる
  const copyName = async (name) => {
    await Clipboard.setStringAsync(name);
    setCopied(true);
  };
  const pasteWord = async () => {
    const text = ((await Clipboard.getStringAsync()) || '').trim();
    if (text) set({ word: text });
  };

  // カメラ（購入と同じ）：バーコードで商品情報を取得 ／ 画像検索で見つけたページを保存
  //   単語が空なら商品名（ページ名）を単語に入れる
  const onScanned = async (code) => {
    setScan(false);
    setBusy(true);
    setMsg('');
    const info = await lookupBarcode(code);
    setBusy(false);
    if (info) {
      onChange({ ...stamp, barcode: code, product: info, word: stamp.word || [info.brand, info.name].filter(Boolean).join(' ') });
    } else {
      onChange({ ...stamp, barcode: code });
      setMsg('商品情報が見つかりませんでした（単語は手入力してください）');
    }
  };
  const isTask = TASK_SHAPES.includes(stamp.shape);
  const isCal = stamp.area === 'cal';

  // 時間（開始〜終了、分で保存）
  const t = stamp.time;

  // 日付（カレンダーでは矢印の行き先、フリーメモでは日付の表示）
  const moveDay = (d) => set({ endDay: addDays(stamp.endDay, d) });

  // 締切・TODO の開始日と終了日（カレンダーでは開始日＝置いた日の行。変えるとその日へ移動）
  const startDay = isCal ? stamp.day : stamp.startDay;
  const moveStart = (d) => {
    const ns = addDays(startDay, d);
    const ne = stamp.endDay && stamp.endDay < ns ? ns : stamp.endDay;
    set(isCal ? { day: ns, endDay: ne } : { startDay: ns, endDay: ne });
  };
  const moveEnd = (d) => {
    const ne = addDays(stamp.endDay, d);
    set({ endDay: startDay && ne < startDay ? startDay : ne });
  };

  // 移動&コピー：この記録は残したまま、選んだ日に同じ内容の記録を追加し、詳細を閉じてその週を表示する
  //   （「〜まで」・開始日・終了日も同じ日数だけずらす）
  //   カレンダー：選んだ日に追加 ／ フリーメモ：選んだ日の週に追加
  const baseDay = isCal ? stamp.day : memoWeek(stamp);
  const copyTo = (key) => {
    const to = isCal ? key : mondayKey(keyToDate(key));
    const d = diffDays(baseDay, to);
    if (!d) return; // 同じ日（週）へのコピーは重なるだけなのでしない
    const shift = (k) => (k ? addDays(k, d) : k);
    const patch = isCal
      ? { day: to, endDay: shift(stamp.endDay) }
      : { week: to, startDay: shift(stamp.startDay), endDay: shift(stamp.endDay) };
    if (onCopy) onCopy({ ...stamp, ...patch }, to);
    onClose();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.dialog} onPress={() => {}}>
          <ScrollView contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
          <View style={styles.top}>
            <ShapeIcon shape={stamp.shape} color={stamp.color} size={30} />
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>作成日時</Text>
              <Text style={styles.time}>{formatDateTime(stamp.createdAt)}</Text>
              <Text style={styles.label}>{stamp.area === 'cal' ? `カレンダー：${stamp.day}` : 'フリーメモ'}</Text>
              <Text style={styles.label}>場所</Text>
              {stamp.location ? (
                <Pressable
                  onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${stamp.location.lat},${stamp.location.lng}`)}
                >
                  <Text style={styles.place}>
                    {stamp.location.address || `${stamp.location.lat.toFixed(5)}, ${stamp.location.lng.toFixed(5)}`}（地図で見る）
                  </Text>
                </Pressable>
              ) : (
                <Text style={styles.label}>{isNew ? '取得中…' : '記録なし'}</Text>
              )}
            </View>
            {/* カメラ：バーコード・画像検索（Web 版ではカメラを使わないので出さない） */}
            {Platform.OS !== 'web' ? (
              <Pressable onPress={() => setScan(true)} style={styles.cam} hitSlop={6}>
                <Text style={{ fontSize: 26 }}>📷</Text>
              </Pressable>
            ) : null}
          </View>

          {isTask ? (
            <Pressable onPress={() => set({ done: !stamp.done })} style={styles.check}>
              <Text style={styles.checkBox}>{stamp.done ? '☑' : '☐'}</Text>
              <Text style={styles.checkText}>{stamp.done ? '完了' : '未完了（タップで完了）'}</Text>
            </Pressable>
          ) : null}

          <Text style={styles.label}>単語</Text>
          <View style={styles.nameRow}>
            <TextInput
              value={stamp.word}
              onChangeText={(t) => set({ word: t })}
              placeholder={stamp.shape === 'none' ? '文字を入力' : '（なし）'}
              style={[styles.input, { flex: 1, minWidth: 0 }]}
            />
            {/* コピーした文字（バーコードの名称など）を単語に貼り付ける */}
            <Pressable onPress={pasteWord} style={styles.smallBtn} hitSlop={4}>
              <Text style={styles.smallBtnText}>📋 貼り付け</Text>
            </Pressable>
          </View>
          {words.length ? (
            <View style={styles.row}>
              {words.map((w) => (
                <Pressable
                  key={w}
                  onPress={() => set({ word: stamp.word === w ? '' : w })}
                  style={[styles.chip, stamp.word === w && styles.chipOn]}
                >
                  <Text style={[styles.chipText, stamp.word === w && { color: '#fff' }]}>{w}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {busy ? <ActivityIndicator color={SAKURA.main} /> : null}
          {msg ? <Text style={styles.warn}>{msg}</Text> : null}
          {stamp.url ? (
            <View style={styles.product}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>画像検索で保存したページ</Text>
                <Pressable onPress={() => Linking.openURL(stamp.url)}>
                  <Text style={styles.place} numberOfLines={2}>
                    {stamp.urlTitle || stamp.url}
                  </Text>
                </Pressable>
              </View>
              <Pressable onPress={() => set({ url: '', urlTitle: '' })} hitSlop={8}>
                <Text style={styles.label}>✕</Text>
              </Pressable>
            </View>
          ) : null}
          {stamp.barcode ? (
            <View style={styles.product}>
              {pr && pr.image ? <Image source={{ uri: pr.image }} style={styles.img} /> : null}
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>バーコード：{stamp.barcode}</Text>
                {pr ? (
                  <>
                    {pr.name ? (
                      <View style={styles.nameRow}>
                        <Text style={[styles.pName, { flexShrink: 1 }]}>{pr.name}</Text>
                        <Pressable onPress={() => copyName(pr.name)} style={styles.smallBtn} hitSlop={4}>
                          <Text style={styles.smallBtnText}>{copied ? '✓ コピーしました' : '📋 名称コピー'}</Text>
                        </Pressable>
                      </View>
                    ) : null}
                    {pr.brand ? <Text style={styles.pText}>メーカー：{pr.brand}</Text> : null}
                    {pr.quantity ? <Text style={styles.pText}>内容量：{pr.quantity}</Text> : null}
                    {pr.category ? <Text style={styles.pText}>分類：{pr.category}</Text> : null}
                  </>
                ) : null}
                <Pressable onPress={() => Linking.openURL(searchUrl(stamp.barcode))}>
                  <Text style={styles.place}>Webで調べる</Text>
                </Pressable>
              </View>
              <Pressable onPress={() => set({ barcode: '', product: null })} hitSlop={8}>
                <Text style={styles.label}>✕</Text>
              </Pressable>
            </View>
          ) : null}

          <Text style={styles.label}>色</Text>
          <View style={styles.row}>
            {COLORS.map((c) => (
              <Pressable
                key={c}
                onPress={() => set({ color: c })}
                style={[styles.color, { backgroundColor: c }, stamp.color === c && styles.colorOn]}
              />
            ))}
          </View>

          {/* 形：分類を選んで、その候補から選ぶ（絵文字は絵文字のまま、図形は選んだ色で表示） */}
          {/* 分類は1行に同じ幅で並べる（スクロールしない） */}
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
          {/* 候補のアイコンは1行に並べ、入りきらない分は左右にスクロール
              （分類を変えたら左端から。開いたときは選んでいるアイコンが見える位置へ） */}
          <ScrollView
            key={group}
            ref={iconsRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.icons}
            keyboardShouldPersistTaps="handled"
          >
            {SHAPE_GROUPS[group].list.map((s) => {
              const e = emojiOf(s);
              const on = stamp.shape === s;
              return (
                <Pressable
                  key={s}
                  onPress={() => set({ shape: s })}
                  onLayout={
                    on && group === group0.current
                      ? (ev) => iconsRef.current?.scrollTo({ x: Math.max(0, ev.nativeEvent.layout.x - 80), animated: false })
                      : undefined
                  }
                  style={[styles.emoji, on && styles.shapeOn]}
                >
                  {e ? <Text style={styles.emojiText}>{e}</Text> : <ShapeIcon shape={s} color={stamp.color} size={22} />}
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={styles.label}>時間</Text>
          {t ? (
            <View style={{ gap: 6 }}>
              <TimeRangeBar start={t.start} end={t.end} color={stamp.color} onChange={(time) => set({ time })} />
              {isCal ? (
                <Toggle
                  on={!!stamp.showTimeArrow}
                  label="アイコンの上に ←→ を表示"
                  onPress={() => set({ showTimeArrow: !stamp.showTimeArrow })}
                />
              ) : null}
              <Pressable onPress={() => set({ time: null })}>
                <Text style={styles.clear}>× 時間を消す</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => set({ time: { start: 9 * 60, end: 10 * 60 } })} style={styles.addBtn}>
              <Text style={styles.addText}>＋ 時間を指定</Text>
            </Pressable>
          )}

          {isTask ? (
            <>
              <Text style={styles.label}>日付（開始日〜終了日）</Text>
              {startDay ? (
                <Stepper label="開始日" value={formatDay(startDay)} onMinus={() => moveStart(-1)} onPlus={() => moveStart(1)} />
              ) : (
                <Pressable
                  onPress={() => {
                    // 今日を開始日に。終了日が今日より前なら終了日にそろえる
                    const today = dayKey(new Date());
                    set({ startDay: stamp.endDay && stamp.endDay < today ? stamp.endDay : today });
                  }}
                  style={styles.addBtn}
                >
                  <Text style={styles.addText}>＋ 開始日を指定</Text>
                </Pressable>
              )}
              {stamp.endDay ? (
                <Stepper label="終了日" value={formatDay(stamp.endDay)} onMinus={() => moveEnd(-1)} onPlus={() => moveEnd(1)} />
              ) : (
                <Pressable
                  onPress={() => set({ endDay: addDays(startDay || dayKey(new Date()), isCal ? 1 : 0) })}
                  style={styles.addBtn}
                >
                  <Text style={styles.addText}>＋ 終了日を指定</Text>
                </Pressable>
              )}
              {isCal && stamp.endDay ? (
                <Toggle
                  on={!!stamp.showDayArrow}
                  label="開始日から終了日まで縦の矢印を表示"
                  onPress={() => set({ showDayArrow: !stamp.showDayArrow })}
                />
              ) : null}
              {stamp.endDay || (!isCal && stamp.startDay) ? (
                <Pressable onPress={() => set(isCal ? { endDay: null } : { endDay: null, startDay: null })}>
                  <Text style={styles.clear}>× {isCal ? '終了日' : '日付'}を消す</Text>
                </Pressable>
              ) : null}
            </>
          ) : (
            <>
            <Text style={styles.label}>{isCal ? '日付（どの日まで続くか）' : '日付'}</Text>
            {stamp.endDay ? (
              <View style={{ gap: 6 }}>
                <Stepper
                  label={isCal ? 'まで' : '日付'}
                  value={formatDay(stamp.endDay)}
                  onMinus={() => moveDay(-1)}
                  onPlus={() => moveDay(1)}
                />
                {isCal ? (
                  <Toggle
                    on={!!stamp.showDayArrow}
                    label="その日まで縦の矢印を表示"
                    onPress={() => set({ showDayArrow: !stamp.showDayArrow })}
                  />
                ) : null}
                <Pressable onPress={() => set({ endDay: null })}>
                  <Text style={styles.clear}>× 日付を消す</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={() => set({ endDay: isCal ? addDays(stamp.day, 1) : dayKey(new Date()) })}
                style={styles.addBtn}
              >
                <Text style={styles.addText}>＋ 日付を指定</Text>
              </Pressable>
            )}
            </>
          )}

          {/* 移動&コピー：購入の「次の購入予定」と同じ選び方（1週間後〜1年後・カレンダー） */}
          <View style={styles.move}>
            <Text style={styles.label}>
              📅 移動&コピー（{formatDay(baseDay)}
              {isCal ? '' : ' の週'} から）
            </Text>
            <DateChoices base={baseDay} onPick={copyTo} />
          </View>

          <View style={styles.btns}>
            <Pressable onPress={() => onDelete(stamp)} style={styles.btn}>
              <Text style={[styles.btnText, { color: SAKURA.sun }]}>{isNew ? '取消' : '削除'}</Text>
            </Pressable>
            <Pressable onPress={onClose} style={[styles.btn, styles.btnMain]}>
              <Text style={[styles.btnText, { color: '#fff' }]}>{isNew ? '決定' : '閉じる'}</Text>
            </Pressable>
          </View>
          </ScrollView>
        </Pressable>
      </Pressable>
      <BarcodeScanner
        visible={scan}
        onScanned={onScanned}
        onSaveUrl={({ url, title }) => {
          setScan(false);
          set({ url, urlTitle: title, word: !stamp.word || stamp.word === stamp.urlTitle ? title : stamp.word });
        }}
        onClose={() => setScan(false)}
      />
    </Modal>
  );
}

function Toggle({ on, label, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.toggle} hitSlop={4}>
      <Text style={styles.toggleBox}>{on ? '☑' : '☐'}</Text>
      <Text style={styles.toggleText}>{label}</Text>
    </Pressable>
  );
}

function Stepper({ label, value, onMinus, onPlus }) {
  return (
    <View style={styles.stepper}>
      <Text style={styles.stepLabel}>{label}</Text>
      <Pressable onPress={onMinus} hitSlop={6} style={styles.stepBtn}>
        <Text style={styles.stepBtnText}>−</Text>
      </Pressable>
      <Text style={styles.stepValue}>{value}</Text>
      <Pressable onPress={onPlus} hitSlop={6} style={styles.stepBtn}>
        <Text style={styles.stepBtnText}>＋</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: 24 },
  dialog: { backgroundColor: '#fff', borderRadius: 14, padding: 18, maxHeight: '92%' },
  check: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  checkBox: { fontSize: 26, color: SAKURA.main },
  checkText: { fontSize: 15, color: SAKURA.text },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepLabel: { width: 44, fontSize: 13, color: SAKURA.text },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: SAKURA.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontSize: 18, color: SAKURA.main, fontWeight: 'bold' },
  stepValue: { minWidth: 76, textAlign: 'center', fontSize: 16, fontWeight: 'bold', color: SAKURA.text },
  addBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: SAKURA.line,
  },
  addText: { fontSize: 13, color: SAKURA.main },
  clear: { fontSize: 12, color: SAKURA.sub },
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
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  toggleBox: { fontSize: 20, color: SAKURA.main },
  toggleText: { fontSize: 13, color: SAKURA.text },
  top: { flexDirection: 'row', gap: 14, alignItems: 'center', marginBottom: 4 },
  label: { fontSize: 12, color: SAKURA.sub },
  time: { fontSize: 16, color: SAKURA.text, fontWeight: 'bold' },
  place: { fontSize: 13, color: '#1565C0', textDecorationLine: 'underline' },
  input: { borderWidth: 1, borderColor: SAKURA.line, borderRadius: 8, padding: 10, fontSize: 16 },
  row: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  color: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: '#fff' },
  colorOn: { borderColor: '#333' },
  shape: { width: 32, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  smallBtn: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 12, borderWidth: 1, borderColor: SAKURA.line, backgroundColor: '#fff' },
  smallBtnText: { fontSize: 11, color: SAKURA.main },
  tabs: { flexDirection: 'row', gap: 4 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 3, borderRadius: 10, borderWidth: 1, borderColor: SAKURA.line },
  tabIcon: { fontSize: 16, lineHeight: 20, includeFontPadding: false },
  tabText: { fontSize: 10, color: SAKURA.text },
  icons: { flexDirection: 'row', gap: 6, paddingRight: 4 },
  emoji: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  emojiText: { fontSize: 22, lineHeight: 28, textAlign: 'center', includeFontPadding: false },
  shapeOn: { backgroundColor: SAKURA.light, borderWidth: 1.5, borderColor: SAKURA.main },
  cam: { width: 48, height: 48, borderRadius: 24, backgroundColor: SAKURA.light, alignItems: 'center', justifyContent: 'center' },
  warn: { fontSize: 12, color: SAKURA.sun },
  product: { flexDirection: 'row', gap: 10, padding: 8, borderRadius: 8, backgroundColor: SAKURA.bg },
  img: { width: 64, height: 64, borderRadius: 6, backgroundColor: '#eee' },
  pName: { fontSize: 15, fontWeight: 'bold', color: SAKURA.text },
  pText: { fontSize: 12, color: SAKURA.text },
  move: { gap: 6, paddingTop: 8, marginTop: 4, borderTopWidth: 1, borderTopColor: SAKURA.line },
  btns: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  btn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8 },
  btnMain: { backgroundColor: SAKURA.main },
  btnText: { fontSize: 15, color: SAKURA.text, fontWeight: 'bold' },
});
