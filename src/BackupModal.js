// データのバックアップと復元（機種変更、Expo Go とアプリ版の間の移し替えなど）
// ・バックアップ：今のデータをファイル（JSON）にして保存する（保存先は共有メニューで選ぶ。Web 版はダウンロード）
// ・復元：保存したファイルを選んで、今のデータに追加する（今のデータは消さない）
// ・その他の方法：ファイルを使えないとき用に、文字のコピー・貼り付けでも移せる
// ※ sakura_note と sakura_buy で同じファイルを使う（何を保存・復元するかは App.js から渡す）
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { pickBackupFile, saveBackupFile } from './backupFile';
import { SAKURA } from './theme';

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

/**
 * app       このアプリの名前（ファイル名とバックアップの種類に使う）
 * accept    復元できるバックアップの種類（例：['sakura_buy', 'sakura_note']）
 * summary   今のデータの件数などの説明
 * getData   保存するデータを返す関数
 * onRestore (backup) => 結果の説明。backup は { app, data }。使えないときは Error を投げる
 */
export default function BackupModal({ visible, app, accept, summary, getData, onRestore, onClose }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { text, ok }
  const [more, setMore] = useState(false);
  const [paste, setPaste] = useState('');

  const makeText = () => JSON.stringify({ app, version: 1, exportedAt: new Date().toISOString(), data: getData() }, null, 2);
  const restoreText = (text) => {
    let b;
    try {
      b = JSON.parse(String(text).trim());
    } catch (e) {
      throw new Error('バックアップの形式が正しくありません。このアプリで保存したファイル（または文字の全部）を選んでください。');
    }
    if (!b || !accept.includes(b.app) || !b.data || typeof b.data !== 'object') {
      throw new Error('このアプリで使えるバックアップではありません。');
    }
    setMsg({ ok: true, text: `復元しました。${onRestore(b)}` });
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

  const backup = () =>
    run(async () => {
      await saveBackupFile(`${app}_${today()}.json`, makeText());
      setMsg({ ok: true, text: '保存先に送りました。Google ドライブなど、あとで取り出せる場所に保存したか確認してください。' });
    });
  const restore = () =>
    run(async () => {
      const text = await pickBackupFile();
      if (text != null) restoreText(text);
    });
  const copy = () =>
    run(async () => {
      await Clipboard.setStringAsync(makeText());
      setMsg({ ok: true, text: 'コピーしました。移したい側で「貼り付けて復元」を使ってください。' });
    });
  const shareText = () => run(() => Share.share({ message: makeText() }));
  const pasteRestore = () =>
    run(async () => {
      restoreText(paste.trim() ? paste : await Clipboard.getStringAsync());
      setPaste('');
    });
  const close = () => {
    setMsg(null);
    setMore(false);
    setPaste('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={s.back}>
        <View style={s.box}>
          <ScrollView contentContainerStyle={{ paddingBottom: 4 }} keyboardShouldPersistTaps="handled">
            <Text style={s.title}>💾 バックアップ・復元</Text>
            <Text style={s.now}>今のデータ：{summary}</Text>

            <Pressable style={[s.big, s.main, busy && s.off]} disabled={busy} onPress={backup}>
              <Text style={s.bigText}>📤 バックアップ（ファイルに保存）</Text>
              <Text style={s.bigSub}>保存先を選べます（Google ドライブ・メール・LINE など）</Text>
            </Pressable>
            <Pressable style={[s.big, s.sub, busy && s.off]} disabled={busy} onPress={restore}>
              <Text style={[s.bigText, { color: SAKURA.text }]}>📥 復元（ファイルから読み込み）</Text>
              <Text style={[s.bigSub, { color: SAKURA.sub }]}>保存したファイルを選ぶと、今のデータに追加します</Text>
            </Pressable>
            {busy && <ActivityIndicator color={SAKURA.main} style={{ marginTop: 6 }} />}
            {!!msg && <Text style={[s.msg, !msg.ok && { color: SAKURA.sun }]}>{msg.text}</Text>}

            <Text style={s.tip}>
              機種変更のときは、古い端末で「バックアップ」して Google ドライブに保存し、新しい端末で「復元」してそのファイルを選んでください。
            </Text>

            <Pressable onPress={() => setMore(!more)} hitSlop={6}>
              <Text style={s.moreLink}>{more ? '▲' : '▼'} その他の方法（文字のコピー・貼り付け）</Text>
            </Pressable>
            {more && (
              <View style={s.moreBox}>
                <View style={s.row}>
                  <Pressable style={s.small} onPress={copy}>
                    <Text style={s.smallText}>文字をコピー</Text>
                  </Pressable>
                  <Pressable style={s.small} onPress={shareText}>
                    <Text style={s.smallText}>文字を共有</Text>
                  </Pressable>
                </View>
                <TextInput
                  style={s.input}
                  multiline
                  value={paste}
                  onChangeText={setPaste}
                  placeholder="ここに貼り付け（空のままなら、コピー中の文字を使います）"
                  autoCorrect={false}
                  autoCapitalize="none"
                />
                <Pressable style={s.small} onPress={pasteRestore}>
                  <Text style={s.smallText}>貼り付けて復元</Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
          <Pressable style={s.close} onPress={close}>
            <Text style={s.closeText}>閉じる</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  back: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: 20 },
  box: { backgroundColor: '#fff', borderRadius: 14, padding: 16, maxHeight: '90%' },
  title: { fontSize: 18, fontWeight: 'bold', color: SAKURA.text },
  now: { fontSize: 13, color: SAKURA.sub, marginTop: 4, marginBottom: 12 },
  big: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 14, marginBottom: 10 },
  main: { backgroundColor: SAKURA.main },
  sub: { backgroundColor: SAKURA.light, borderWidth: 1, borderColor: SAKURA.line },
  off: { opacity: 0.5 },
  bigText: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  bigSub: { fontSize: 12, color: '#fff', marginTop: 3 },
  msg: { fontSize: 13, color: '#43A047', marginTop: 4, lineHeight: 19, fontWeight: 'bold' },
  tip: { fontSize: 12, color: SAKURA.sub, marginTop: 10, lineHeight: 18 },
  moreLink: { fontSize: 12, color: SAKURA.main, marginTop: 14, textDecorationLine: 'underline' },
  moreBox: { marginTop: 8, padding: 10, borderRadius: 10, backgroundColor: SAKURA.bg, gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  small: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: SAKURA.line,
    alignItems: 'center',
  },
  smallText: { fontSize: 13, fontWeight: 'bold', color: SAKURA.text },
  input: {
    minHeight: 70,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: SAKURA.line,
    borderRadius: 8,
    padding: 8,
    fontSize: 11,
    color: SAKURA.sub,
    backgroundColor: '#fff',
    textAlignVertical: 'top',
  },
  close: { marginTop: 10, paddingVertical: 11, borderRadius: 8, backgroundColor: SAKURA.light, alignItems: 'center' },
  closeText: { fontSize: 15, fontWeight: 'bold', color: SAKURA.text },
});
