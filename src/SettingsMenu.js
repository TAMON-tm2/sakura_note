// 右下の「⋮」（設定）ボタンと、そこから開くメニュー
// メニュー：データの書き出し（ファイルに保存）／データの読み込み（ファイルから復元）／文字でコピー・貼り付け
// ・書き出し：今のデータをファイル（JSON）にして保存する（保存先は共有メニューで選ぶ。Web 版はダウンロード）
// ・読み込み：保存したファイルを選んで、今のデータに追加する（今のデータは消さない）
// ※ point_hunting・sakura_note・sakura_buy で同じファイルを使う（何を保存・復元するか、色は App.js から渡す）
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { pickBackupFile, saveBackupFile } from './backupFile';

const pad = (n) => String(n).padStart(2, '0');
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// 同じ id のものは今のものを残し、無いものだけ追加する
export function mergeById(cur = [], inc = []) {
  const ids = new Set(cur.map((x) => x.id));
  const added = (Array.isArray(inc) ? inc : []).filter((x) => x && x.id && !ids.has(x.id));
  return { list: [...cur, ...added], added: added.length };
}

// 「⋮」ボタン（置く場所は各アプリで style を渡して決める）
export function MenuButton({ onPress, colors, style }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={[s.dotsBtn, { borderColor: colors.line }, style]} accessibilityLabel="設定">
      <Text style={[s.dots, { color: colors.text }]}>⋮</Text>
    </Pressable>
  );
}

/**
 * app       このアプリの名前（ファイル名とバックアップの種類に使う）
 * accept    読み込めるバックアップの種類（例：['sakura_buy', 'sakura_note']）
 * summary   今のデータの件数などの説明
 * getData   書き出すデータを返す関数
 * onRestore (backup) => 結果の説明。backup は { app, data }。使えないときは Error を投げる
 * colors    { main, light, line, text, sub, bg, danger, ok }
 * items     （なくてもよい）メニューの上に足す項目 [{ icon, label, sub, onPress }]（例：sakura_note の「フィルタ」）
 */
export default function SettingsMenu({ visible, app, accept, summary, getData, onRestore, onClose, colors, items = [] }) {
  const c = colors;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { text, ok }
  const [textMode, setTextMode] = useState(false); // 文字でコピー・貼り付け
  const [paste, setPaste] = useState('');

  const makeText = () => JSON.stringify({ app, version: 1, exportedAt: new Date().toISOString(), data: getData() }, null, 2);
  const restoreText = (text) => {
    let b;
    try {
      b = JSON.parse(String(text).trim());
    } catch (e) {
      throw new Error('ファイルの形式が正しくありません。このアプリで書き出したファイル（または文字の全部）を選んでください。');
    }
    // 以前の書き出し形式（data に包まず、そのまま並べていたもの）も読めるようにする
    const data = b && b.data && typeof b.data === 'object' ? b.data : b;
    if (!b || !accept.includes(b.app) || !data || typeof data !== 'object') {
      throw new Error('このアプリで読み込めるファイルではありません。');
    }
    setMsg({ ok: true, text: `読み込みました。${onRestore({ app: b.app, data })}` });
  };
  const run = async (fn) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    }
    setBusy(false);
  };

  const exportFile = () =>
    run(async () => {
      await saveBackupFile(`${app}_${today()}.json`, makeText());
      setMsg({ ok: true, text: '書き出しました。Google ドライブなど、あとで取り出せる場所に保存したか確認してください。' });
    });
  const importFile = () =>
    run(async () => {
      const text = await pickBackupFile();
      if (text != null) restoreText(text);
    });
  const copy = () =>
    run(async () => {
      await Clipboard.setStringAsync(makeText());
      setMsg({ ok: true, text: 'コピーしました。移したい側で「貼り付けて読み込み」を使ってください。' });
    });
  const shareText = () => run(() => Share.share({ message: makeText() }));
  const pasteImport = () =>
    run(async () => {
      restoreText(paste.trim() ? paste : await Clipboard.getStringAsync());
      setPaste('');
    });
  const close = () => {
    setMsg(null);
    setTextMode(false);
    setPaste('');
    onClose();
  };

  const Item = ({ icon, label, sub, onPress }) => (
    <Pressable
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => [s.item, { borderColor: c.line }, pressed && { backgroundColor: c.light }, busy && { opacity: 0.5 }]}
    >
      <Text style={s.icon}>{icon}</Text>
      <View style={{ flex: 1 }}>
        <Text style={[s.label, { color: c.text }]}>{label}</Text>
        {!!sub && <Text style={[s.sub, { color: c.sub }]}>{sub}</Text>}
      </View>
    </Pressable>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={s.back} onPress={close}>
        <Pressable style={s.menu} onPress={() => {}}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={[s.title, { color: c.text }]}>⚙ 設定</Text>
            <Text style={[s.now, { color: c.sub }]}>今のデータ：{summary}</Text>

            {items.map((it) => (
              <Item key={it.label} icon={it.icon} label={it.label} sub={it.sub} onPress={it.onPress} />
            ))}
            <Item icon="📤" label="データの書き出し" sub="ファイルに保存（Google ドライブ・メール・LINE など）" onPress={exportFile} />
            <Item icon="📥" label="データの読み込み" sub="書き出したファイルを選んで、今のデータに追加" onPress={importFile} />
            <Item
              icon="📋"
              label={textMode ? '▲ 文字でコピー・貼り付け' : '文字でコピー・貼り付け'}
              sub="ファイルを使えないときの方法"
              onPress={() => {
                setTextMode(!textMode);
                setMsg(null);
              }}
            />
            {textMode && (
              <View style={[s.textBox, { backgroundColor: c.bg }]}>
                <View style={s.row}>
                  <Pressable style={[s.small, { borderColor: c.line }]} onPress={copy}>
                    <Text style={[s.smallText, { color: c.text }]}>文字をコピー</Text>
                  </Pressable>
                  <Pressable style={[s.small, { borderColor: c.line }]} onPress={shareText}>
                    <Text style={[s.smallText, { color: c.text }]}>文字を共有</Text>
                  </Pressable>
                </View>
                <TextInput
                  style={[s.input, { borderColor: c.line, color: c.sub }]}
                  multiline
                  value={paste}
                  onChangeText={setPaste}
                  placeholder="ここに貼り付け（空のままなら、コピー中の文字を使います）"
                  autoCorrect={false}
                  autoCapitalize="none"
                />
                <Pressable style={[s.small, { borderColor: c.line }]} onPress={pasteImport}>
                  <Text style={[s.smallText, { color: c.text }]}>貼り付けて読み込み</Text>
                </Pressable>
              </View>
            )}

            {busy && <ActivityIndicator color={c.main} style={{ marginTop: 8 }} />}
            {!!msg && <Text style={[s.msg, { color: msg.ok ? c.ok : c.danger }]}>{msg.text}</Text>}
          </ScrollView>
          <Pressable style={[s.close, { backgroundColor: c.light }]} onPress={close}>
            <Text style={[s.closeText, { color: c.text }]}>閉じる</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  dotsBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: { fontSize: 22, fontWeight: 'bold', lineHeight: 26 },
  // 右下のボタンの近くに出す
  back: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'flex-end', alignItems: 'flex-end', padding: 12, paddingBottom: 56 },
  menu: { width: '100%', maxWidth: 380, maxHeight: '85%', backgroundColor: '#fff', borderRadius: 14, padding: 14 },
  title: { fontSize: 17, fontWeight: 'bold' },
  now: { fontSize: 12, marginTop: 2, marginBottom: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 8, borderBottomWidth: 1 },
  icon: { fontSize: 22 },
  label: { fontSize: 15, fontWeight: 'bold' },
  sub: { fontSize: 11, marginTop: 2 },
  textBox: { marginTop: 8, padding: 10, borderRadius: 10, gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  small: { flex: 1, paddingVertical: 9, borderRadius: 8, backgroundColor: '#fff', borderWidth: 1, alignItems: 'center' },
  smallText: { fontSize: 13, fontWeight: 'bold' },
  input: {
    minHeight: 70,
    maxHeight: 120,
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    fontSize: 11,
    backgroundColor: '#fff',
    textAlignVertical: 'top',
  },
  msg: { fontSize: 13, marginTop: 10, lineHeight: 19, fontWeight: 'bold' },
  close: { marginTop: 10, paddingVertical: 11, borderRadius: 8, alignItems: 'center' },
  closeText: { fontSize: 15, fontWeight: 'bold' },
});
