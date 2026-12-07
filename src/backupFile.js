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
export async function pickBackupFile() {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (r.canceled || !r.assets || !r.assets.length) return null;
  return new File(r.assets[0].uri).text();
}
