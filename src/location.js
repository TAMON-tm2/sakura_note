// 記録を置いたときの現在地を取得する（アプリを開いている間だけ。バックグラウンド追跡はしない）
import * as Location from 'expo-location';

export async function getCurrentPlace() {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const { latitude: lat, longitude: lng, accuracy } = pos.coords;
    let address = '';
    try {
      const r = (await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng }))[0];
      if (r) address = [r.region, r.city, r.district, r.street, r.name].filter((x, i, a) => x && a.indexOf(x) === i).join(' ');
    } catch (e) {
      // 住所に変換できなくても緯度経度は残す
    }
    return { lat, lng, accuracy: accuracy != null ? Math.round(accuracy) : null, address };
  } catch (e) {
    return null; // 位置情報がオフ等のときは記録しない
  }
}
