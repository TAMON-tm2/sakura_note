// 撮った写真で画像検索（Google レンズ）し、開いたページの URL を保存する画面
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { SAKURA } from './theme';

// 写真（base64）を Bing の画像検索へ送る小さなページ（Googleレンズはアプリ内からだと 403 で拒否されるため使わない）
// 写真を受け取ったら自動で検索する。うまくいかないときはボタンで再実行
const uploadHtml = () => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:sans-serif;text-align:center;padding:16px">
<img id="p" style="max-width:70%;max-height:40vh;border-radius:8px"><p id="m">写真を読み込んでいます…</p>
<button onclick="bing()" style="font-size:18px;padding:12px 20px;margin:6px">Bingで検索</button>
<form id="g" method="POST" enctype="multipart/form-data" action="https://lens.google.com/v3/upload?ep=ccm&s=&hl=ja&st=${Date.now()}"><input type="file" name="encoded_image" id="gi"></form>
<form id="b" method="POST" enctype="multipart/form-data" action="https://www.bing.com/images/search?view=detailv2&iss=sbiupload&FORM=SBIIDP"><input type="hidden" name="imageBin" id="bi"></form>
<script>
var B64 = '';
function setPhoto(b) { B64 = b; document.getElementById('p').src = 'data:image/jpeg;base64,' + b; bing(); }
function msg(t) { document.getElementById('m').innerText = t; }
function lens() {
  if (!B64) return msg('写真がまだ読み込まれていません');
  try {
    var bin = atob(B64), arr = new Uint8Array(bin.length);
    for (var k = 0; k < bin.length; k++) arr[k] = bin.charCodeAt(k);
    var dt = new DataTransfer();
    dt.items.add(new File([arr], 'photo.jpg', { type: 'image/jpeg' }));
    document.getElementById('gi').files = dt.files;
    msg('送信先: ' + document.getElementById('g').action);
    document.getElementById('g').submit();
  } catch (e) { msg('Googleレンズに送れませんでした: ' + e); }
}
function bing() {
  if (!B64) return msg('写真がまだ読み込まれていません');
  document.getElementById('bi').value = B64;
  msg('送信先: ' + document.getElementById('b').action);
  document.getElementById('b').submit();
}
</script></body></html>`;

// PC版の Chrome として開く（スマホ用だとレンズが「アプリで開く」画面になり検索されないことがあるため）
const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// 保存するページの名前：Bing の検索結果はタイトルが「画像」になるので、検索語（q=）を使う。
// それ以外は、ページのタイトル（なければサイト名）
function pageName(url, title) {
  try {
    const host = (url.match(/^https?:\/\/([^/?#]+)/) || [])[1] || '';
    const q = (url.match(/[?&]q=([^&#]*)/) || [])[1];
    if (host.includes('bing.com') && q) return decodeURIComponent(q.replace(/\+/g, ' ')).trim();
    const t = (title || '').replace(/\s*[-|｜]\s*(Bing|Google).*$/, '').trim();
    if (t && !['画像', 'Bing', '画像 - Bing'].includes(t)) return t;
    return host.replace(/^www\./, '');
  } catch (e) {
    return title || url;
  }
}

// カメラ画面の中にそのまま表示する（画面の切り替えで開かなくなるのを防ぐ）
export default function ImageSearch({ base64, onSave, onClose }) {
  const web = useRef(null);
  const [nav, setNav] = useState({ url: '', title: '', canGoBack: false });
  // 何が起きているか分かるように、開こうとした URL やエラーを記録して画面下に出す
  const [log, setLog] = useState([]);
  // ページは写真ごとに1回だけ作る（画面を更新するたびに作り直すと、最初のページに戻されて同じURLを繰り返し開いてしまう）
  // 写真はページに直接入れず、読み込み後に送る（大きい写真を入れるとページが開けないため）
  const source = useMemo(() => ({ html: uploadHtml(), baseUrl: 'https://localhost/' }), [base64]);
  const sent = useRef(false);
  const add = (t) => setLog((prev) => [...prev.slice(-19), `${new Date().toTimeString().slice(0, 8)} ${t}`]);
  if (!base64) return null;
  const savable = nav.url.startsWith('http') && !nav.url.startsWith('https://localhost') && !nav.url.includes('/v3/upload') && !nav.url.includes('iss=sbiupload');
  return (
    <View style={styles.wrap}>
        <WebView
          ref={web}
          originWhitelist={['*']}
          userAgent={DESKTOP_UA}
          javaScriptEnabled
          domStorageEnabled
          source={source}
          onNavigationStateChange={(s) => setNav({ url: s.url || '', title: s.title || '', canGoBack: s.canGoBack })}
          // onShouldStartLoadWithRequest は使わない（Android では POST が GET で開き直され、写真が送られなくなるため）
          onLoadStart={(e) => add(`開く: ${e.nativeEvent.url}`)}
          onLoadEnd={(e) => {
            const u = e.nativeEvent.url || '';
            add(`表示完了: ${u}`);
            // 最初のページが開いたら写真を渡す
            if (!sent.current && (u.startsWith('https://localhost') || u.startsWith('about:') || u.startsWith('data:'))) {
              sent.current = true;
              web.current && web.current.injectJavaScript(`setPhoto('${base64.replace(/[^A-Za-z0-9+/=]/g, '')}'); true;`);
              add(`写真を渡しました（${Math.round(base64.length / 1024)}KB）`);
            }
          }}
          onError={(e) => add(`エラー: ${e.nativeEvent.description || ''} ${e.nativeEvent.url || ''}`)}
          onHttpError={(e) => add(`HTTP ${e.nativeEvent.statusCode}: ${e.nativeEvent.url}`)}
          setSupportMultipleWindows={false}
          style={{ flex: 1 }}
        />
        <Text style={styles.url} selectable>
          今のURL：{nav.url}
        </Text>
        <ScrollView style={styles.log}>
          <Text style={styles.logText} selectable>
            {log.join('\n') || '（まだ通信していません）'}
          </Text>
        </ScrollView>
        <View style={styles.bar}>
          <Pressable onPress={() => (nav.canGoBack ? web.current.goBack() : onClose())} style={styles.btn}>
            <Text style={styles.btnText}>{nav.canGoBack ? '‹ 戻る' : 'カメラに戻る'}</Text>
          </Pressable>
          <Pressable
            disabled={!savable}
            onPress={() => onSave({ url: nav.url, title: pageName(nav.url, nav.title) })}
            style={[styles.btn, styles.main, !savable && { opacity: 0.4 }]}
          >
            <Text style={[styles.btnText, { color: '#fff' }]}>このページを保存</Text>
          </Pressable>
        </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#fff', paddingTop: 30 },
  url: { fontSize: 11, color: SAKURA.text, paddingHorizontal: 10, paddingTop: 4 },
  log: { maxHeight: 110, marginHorizontal: 8, padding: 4, backgroundColor: '#F5F5F5', borderRadius: 6 },
  logText: { fontSize: 10, color: '#333' },
  bar: { flexDirection: 'row', justifyContent: 'space-between', padding: 10, paddingBottom: 24 },
  btn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: SAKURA.line },
  main: { backgroundColor: SAKURA.main, borderColor: SAKURA.main },
  btnText: { fontSize: 15, fontWeight: 'bold', color: SAKURA.text },
});
