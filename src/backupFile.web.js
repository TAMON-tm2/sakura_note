// バックアップファイルの保存と読み込み（Web 版）
// ・保存：ファイルとしてダウンロードする
// ・読み込み：ファイルを選ぶ画面を開き、選んだファイルの中身（文字）を返す

export async function saveBackupFile(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// 選ばなかったときは null
export function pickBackupFile() {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json,text/plain';
    input.onchange = () => {
      const f = input.files && input.files[0];
      if (!f) return resolve(null);
      f.text().then(resolve, reject);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}
