// Web 版の「カメラ」画面（アプリ版 BarcodeScanner.js の代わり）
//   ・写真を選ぶ／撮る → 写真の中のバーコード（JAN など）を読む（zxing-wasm）
//   ・バーコードがない物 → 写真を共有メニューから Google レンズに送り、見つけたページの URL を貼り付けて保存
// 読み取りの本体（.wasm）は外のサイトから読まず、アプリと同じ所（public/zxing/）から配る
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SAKURA } from './theme';

// public/zxing/ に置いた .wasm の場所（node_modules/zxing-wasm/dist/reader/zxing_reader.wasm の写し。
// zxing-wasm の版を変えたら、このファイルも同じ版のものに置き換える）
const WASM_PATH = `${process.env.EXPO_BASE_URL || ''}/zxing/zxing_reader.wasm`;
const FORMATS = ['EAN13', 'EAN8', 'UPCA', 'UPCE'];

let readerPromise = null;
// 読み取りの部品は、初めて使うときに読み込む
function loadReader() {
  if (!readerPromise) {
    readerPromise = import('zxing-wasm/reader')
      .then((m) => {
        m.prepareZXingModule({
          overrides: { locateFile: (path, prefix) => (path.endsWith('.wasm') ? WASM_PATH : prefix + path) },
        });
        return m;
      })
      .catch((e) => {
        readerPromise = null;
        throw e;
      });
  }
  return readerPromise;
}

// 保存するページの名前（アプリ版 ImageSearch.js と同じ決め方。Web 版ではページのタイトルが取れないので、
// Bing の検索結果なら検索語、それ以外はサイト名）
function pageName(url) {
  try {
    const host = (url.match(/^https?:\/\/([^/?#]+)/) || [])[1] || '';
    const q = (url.match(/[?&]q=([^&#]*)/) || [])[1];
    if (host.includes('bing.com') && q) return decodeURIComponent(q.replace(/\+/g, ' ')).trim();
    return host.replace(/^www\./, '');
  } catch (e) {
    return url;
  }
}

// 文字の中から http(s) の URL を1つ取り出す（共有で「タイトル + URL」の形で来ることもあるため）
function findUrl(text) {
  const m = (text || '').match(/https?:\/\/[^\s"'<>]+/);
  return m ? m[0] : '';
}

// 写真を共有メニューに渡せるか（navigator.canShare({ files }) が使えるブラウザだけ）
function canShareFile(file) {
  try {
    const f = file || new File([new Uint8Array([0])], 'photo.jpg', { type: 'image/jpeg' });
    return typeof navigator !== 'undefined' && typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' && navigator.canShare({ files: [f] });
  } catch (e) {
    return false;
  }
}

export default function BarcodeScanner({ visible, onScanned, onSaveUrl, onClose }) {
  const input = useRef(null);
  const [file, setFile] = useState(null); // 選んだ写真
  const [preview, setPreview] = useState('');
  const [reading, setReading] = useState(false);
  const [msg, setMsg] = useState(''); // バーコードの知らせ
  const [shareMsg, setShareMsg] = useState('');
  const [url, setUrl] = useState('');
  const [urlMsg, setUrlMsg] = useState('');
  const [shareOk, setShareOk] = useState(false);

  useEffect(() => {
    if (visible) {
      setShareOk(canShareFile());
      return;
    }
    // 閉じたら元に戻す
    setFile(null);
    setPreview('');
    setReading(false);
    setMsg('');
    setShareMsg('');
    setUrl('');
    setUrlMsg('');
  }, [visible]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  if (!visible) return null;

  const onPick = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = ''; // 同じ写真をもう一度選べるように
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setMsg('');
    setShareMsg('');
    setReading(true);
    try {
      const zx = await loadReader();
      const res = await zx.readBarcodes(f, { formats: FORMATS, tryHarder: true, maxNumberOfSymbols: 1 });
      const hit = (res || []).find((r) => r.isValid && r.text);
      setReading(false);
      if (hit) {
        onScanned(hit.text);
      } else {
        setMsg('バーコードを読み取れませんでした。バーコードが大きく写った写真で試してください（バーコードがない物は、下の「Googleレンズで調べる」へ）');
      }
    } catch (err) {
      setReading(false);
      setMsg('読み取りの準備に失敗しました。通信状態を確かめて、もう一度試してください');
    }
  };

  const shareToLens = async () => {
    setShareMsg('');
    if (!file) {
      setShareMsg('先に「写真を選ぶ／撮る」で写真を選んでください');
      return;
    }
    if (!canShareFile(file)) {
      setShareMsg('このブラウザでは写真を共有メニューに渡せません');
      return;
    }
    try {
      await navigator.share({ files: [file] });
    } catch (err) {
      if (err && err.name === 'AbortError') return; // 共有メニューを閉じただけ
      setShareMsg('共有メニューを開けませんでした');
    }
  };

  const save = (text) => {
    const u = findUrl(text);
    if (!u) {
      setUrlMsg('http:// か https:// で始まるURLを貼り付けてください');
      return false;
    }
    setUrlMsg('');
    onSaveUrl({ url: u, title: pageName(u) });
    return true;
  };
  // 欄が空ならクリップボードから読む（断られたら手で貼り付けてもらう）
  const pasteSave = async () => {
    if (url.trim()) {
      save(url);
      return;
    }
    let text = '';
    try {
      text = await navigator.clipboard.readText();
    } catch (err) {
      setUrlMsg('クリップボードを読めませんでした。上の欄に長押しで貼り付けてから、もう一度押してください');
      return;
    }
    setUrl(text || '');
    save(text);
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.wrap}>
        <View style={styles.header}>
          <Text style={styles.title}>📷 写真で調べる</Text>
          <Pressable onPress={onClose} style={styles.closeX} hitSlop={8}>
            <Text style={styles.closeXText}>✕</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.h}>バーコードを読む</Text>
            <Text style={styles.note}>バーコード（JAN）が大きく写った写真を選ぶか、その場で撮ってください</Text>
            <input
              ref={input}
              type="file"
              accept="image/*"
              onChange={onPick}
              style={{ display: 'none' }}
              data-testid="photo-input"
            />
            <Pressable
              onPress={() => input.current && input.current.click()}
              style={[styles.btn, reading && { opacity: 0.5 }]}
              disabled={reading}
            >
              <Text style={styles.btnText}>🖼️ 写真を選ぶ／撮る</Text>
            </Pressable>
            {preview ? (
              <View style={styles.previewRow}>
                <Image source={{ uri: preview }} style={styles.preview} resizeMode="contain" />
                {reading ? (
                  <View style={styles.readingRow}>
                    <ActivityIndicator color={SAKURA.main} />
                    <Text style={styles.note}>読み取り中…</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
            {msg ? <Text style={styles.msg}>{msg}</Text> : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.h}>バーコードがない物（Googleレンズ）</Text>
            <Text style={styles.note}>
              写真を共有メニューから Google レンズに送って調べ、見つけたページのURLをコピーしてここに貼り付けて保存
            </Text>
            {shareOk ? (
              <Pressable onPress={shareToLens} style={[styles.btn, !file && styles.btnOff]}>
                <Text style={styles.btnText}>🔍 Googleレンズで調べる</Text>
              </Pressable>
            ) : (
              <Text style={styles.msg}>
                このブラウザは写真の共有に対応していないため、Googleレンズに送れません（スマホの Chrome や Safari で開いてください）
              </Text>
            )}
            {shareOk && !file ? <Text style={styles.sub}>先に上の「写真を選ぶ／撮る」で写真を選んでください</Text> : null}
            {shareMsg ? <Text style={styles.msg}>{shareMsg}</Text> : null}

            <Text style={[styles.label, { marginTop: 6 }]}>調べたページのURL（空のまま押すとクリップボードから貼り付け）</Text>
            <TextInput
              value={url}
              onChangeText={(t) => {
                setUrl(t);
                setUrlMsg('');
              }}
              placeholder="https://…"
              placeholderTextColor={SAKURA.sub}
              style={styles.input}
              autoCapitalize="none"
              autoCorrect={false}
              inputMode="url"
            />
            <Pressable onPress={pasteSave} style={styles.btn}>
              <Text style={styles.btnText}>📋 URLを貼り付けて保存</Text>
            </Pressable>
            {urlMsg ? <Text style={styles.msg}>{urlMsg}</Text> : null}
          </View>

          <Pressable onPress={onClose} style={[styles.btn, styles.btnSub]}>
            <Text style={[styles.btnText, { color: SAKURA.main }]}>閉じる</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: SAKURA.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: SAKURA.light,
    borderBottomWidth: 1,
    borderBottomColor: SAKURA.line,
  },
  title: { flex: 1, fontSize: 17, fontWeight: 'bold', color: SAKURA.text },
  closeX: { paddingHorizontal: 6 },
  closeXText: { fontSize: 20, color: SAKURA.sub },
  body: { padding: 16, gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: SAKURA.line,
    padding: 14,
    gap: 10,
  },
  h: { fontSize: 15, fontWeight: 'bold', color: SAKURA.text },
  note: { fontSize: 13, color: SAKURA.text, lineHeight: 19 },
  sub: { fontSize: 12, color: SAKURA.sub },
  label: { fontSize: 12, color: SAKURA.sub },
  msg: { fontSize: 13, color: SAKURA.sun, lineHeight: 19 },
  btn: { backgroundColor: SAKURA.main, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 24, alignItems: 'center' },
  btnOff: { opacity: 0.5 },
  btnSub: { backgroundColor: '#fff', borderWidth: 1, borderColor: SAKURA.main },
  btnText: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  preview: { width: 96, height: 96, borderRadius: 8, backgroundColor: SAKURA.light },
  readingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    borderWidth: 1,
    borderColor: SAKURA.line,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 14,
    color: SAKURA.text,
    backgroundColor: '#fff',
    minWidth: 0,
  },
});
