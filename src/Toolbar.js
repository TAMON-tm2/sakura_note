// 画面下の単語の行（いつも表示）：「＋」で単語を追加し、タップで次に置く記録の単語を選ぶ
// 色・形・締切/TODO などは、タップして記録を置いたときに開く詳細画面で決める
import { useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SAKURA } from './theme';
import { VERSION_LABEL } from './version';

export default function Toolbar({ words, setWords, word, setWord, onBackup }) {
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');

  const addWord = () => {
    const w = text.trim();
    if (w) {
      if (!words.includes(w)) setWords([...words, w]);
      setWord(w);
    }
    setText('');
    setAdding(false);
  };

  const removeWord = (w) => {
    // Web 版では Alert が出ないので、ブラウザの確認ダイアログを使う
    if (Platform.OS === 'web') {
      if (window.confirm(`「${w}」を候補から消しますか？\n（置いた記録は消えません）`)) {
        setWords(words.filter((x) => x !== w));
        if (word === w) setWord('');
      }
      return;
    }
    Alert.alert('単語を削除', `「${w}」を候補から消しますか？\n（置いた記録は消えません）`, [
      { text: 'やめる', style: 'cancel' },
      {
        text: '消す',
        style: 'destructive',
        onPress: () => {
          setWords(words.filter((x) => x !== w));
          if (word === w) setWord('');
        },
      },
    ]);
  };

  return (
    <View style={styles.bar}>
      <ScrollView
        horizontal
        style={{ flex: 1 }}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        keyboardShouldPersistTaps="handled"
      >
        {words.map((w) => (
          <Chip
            key={w}
            label={w}
            on={word === w}
            onPress={() => setWord(word === w ? '' : w)}
            onLongPress={() => removeWord(w)}
          />
        ))}
        <Chip label="＋" onPress={() => setAdding(true)} />
      </ScrollView>
      {/* バックアップ・復元 */}
      {onBackup ? (
        <Pressable onPress={onBackup} hitSlop={6} style={styles.backupBtn}>
          <Text style={styles.backupText}>💾</Text>
        </Pressable>
      ) : null}
      {/* バージョン（どのビルドが入っているかの確認用） */}
      <Text style={styles.version} numberOfLines={1}>
        {VERSION_LABEL}
      </Text>

      <Modal visible={adding} transparent animationType="fade" onRequestClose={() => setAdding(false)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>単語を追加</Text>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="例：会議"
              autoFocus
              style={styles.input}
              onSubmitEditing={addWord}
              returnKeyType="done"
            />
            <View style={styles.dialogBtns}>
              <Pressable onPress={() => setAdding(false)} style={styles.btn}>
                <Text style={styles.btnText}>やめる</Text>
              </Pressable>
              <Pressable onPress={addWord} style={[styles.btn, styles.btnMain]}>
                <Text style={[styles.btnText, { color: '#fff' }]}>追加</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Chip({ label, on, onPress, onLongPress }) {
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  version: { fontSize: 10, color: SAKURA.sub, marginLeft: 6 },
  backupBtn: {
    marginLeft: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: SAKURA.line,
    backgroundColor: '#fff',
  },
  backupText: { fontSize: 15 },
  bar: {
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: SAKURA.line,
    paddingHorizontal: 6,
    paddingTop: 6,
    paddingBottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  color: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#fff' },
  colorOn: { borderColor: '#333', transform: [{ scale: 1.12 }] },
  sep: { width: 1, height: 22, backgroundColor: SAKURA.line, marginHorizontal: 2 },
  shape: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shapeOn: { backgroundColor: SAKURA.light, borderWidth: 1.5, borderColor: SAKURA.main },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SAKURA.line,
    marginRight: 6,
    backgroundColor: '#fff',
  },
  chipOn: { backgroundColor: SAKURA.main, borderColor: SAKURA.main },
  chipText: { fontSize: 13, color: SAKURA.text },
  done: { backgroundColor: SAKURA.main, marginLeft: 4 },
  undo: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: SAKURA.light },
  undoText: { fontSize: 13, color: SAKURA.main, fontWeight: 'bold' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: 32 },
  dialog: { backgroundColor: '#fff', borderRadius: 14, padding: 18, gap: 12 },
  dialogTitle: { fontSize: 16, fontWeight: 'bold', color: SAKURA.text },
  input: { borderWidth: 1, borderColor: SAKURA.line, borderRadius: 8, padding: 10, fontSize: 16 },
  dialogBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  btn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  btnMain: { backgroundColor: SAKURA.main },
  btnText: { fontSize: 15, color: SAKURA.text },
});
