// Web 版ではカメラでのバーコード読取・画像検索は使えないので、何も表示しない
// （アプリ版は BarcodeScanner.js。Web ではこちらが読み込まれ、カメラやアプリ内ブラウザの部品を読み込まない）
export default function BarcodeScanner() {
  return null;
}
