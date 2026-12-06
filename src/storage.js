// 端末内への保存（アプリを閉じても残ります）
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'sakura-note-v1';

export async function loadData() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export async function saveData(data) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) {
    // 保存に失敗しても画面は動き続けるようにする
  }
}
