// アプリのバージョン表示
// VERSION は app.json の expo.version、BUILD はコードを変えるたびに更新する日付（どのビルドが入っているか見分けるため）
import appJson from '../app.json';

export const VERSION = (appJson && appJson.expo && appJson.expo.version) || '';
export const BUILD = '2026-12-09 21:30';
export const VERSION_LABEL = `v${VERSION}（${BUILD}）`;
