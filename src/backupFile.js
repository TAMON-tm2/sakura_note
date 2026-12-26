// バックアップファイルの保存と読み込み（スマホアプリ版・Expo Go）
// ・保存：一時フォルダにファイルを作り、共有メニューを開く（Google ドライブ・メール・LINE・端末内などを選べる）
// ・読み込み：ファイルを選ぶ画面を開き、選んだファイルの中身（文字）を返す
// Web 版は backupFile.web.js
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

export async function saveBackupFile(name, text) {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  if (!(await Sharing.isAvailableAsync())) throw new Error('この端末では共有メニューを使えません。');
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
    dialogTitle: 'バックアップの保存先を選んでください',
  });
}

// 選ばなかったときは null
// ・選んだファイルはコピーせず、そのまま読む
//   （Expo Go では、コピーしたファイルがこのアプリの読めない場所に置かれ、
//    「Missing 'READ' permission」で断られることがあるため）
// ・それでも読めないときは fetch で読んでみる
export async function pickBackupFile() {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: false });
  if (r.canceled || !r.assets || !r.assets.length) return null;
  const uri = r.assets[0].uri;
  try {
    return await new File(uri).text();
  } catch (e) {
    try {
      const res = await fetch(uri);
      return await res.text();
    } catch (e2) {
      throw new Error(
        `ファイルを読み込めませんでした（${e.message}）。「文字でコピー・貼り付け」で読み込んでください。`
      );
    }
  }
}
