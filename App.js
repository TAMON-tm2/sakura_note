// sakura_note：左＝1週間カレンダー、右＝フリーメモ
// ・タップした場所に「作成日時・色・形・単語」を記録
// ・右へスワイプ＝カレンダーだけ、左へスワイプ＝メモだけ、丸を描く（または真ん中の丸ボタン）＝半々
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import CalendarPane from './src/CalendarPane';
import MemoPane from './src/MemoPane';
import Toolbar from './src/Toolbar';
import EditModal from './src/EditModal';
import { isCircleGesture } from './src/gesture';
import { loadData, saveData } from './src/storage';
import { MAX_SCALE, MIN_SCALE, ScaleContext } from './src/scale';
import { COLORS, DEFAULT_WORDS, REMOVED_WORDS, SAKURA, WORDS_VERSION } from './src/theme';

const RATIO = { split: 0.5, calendar: 1, memo: 0 };

export default function App() {
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}

function Main() {
  const { width: W } = useWindowDimensions();
  const [loaded, setLoaded] = useState(false);
  const [stamps, setStamps] = useState([]);
  const [words, setWords] = useState(DEFAULT_WORDS);
  const [tool, setTool] = useState({ color: COLORS[0], shape: 'circle', memoShape: 'none', word: '' });
  // タップして置いたばかりの記録（詳細で選んだ色・形を次の初期値にするため）
  const [newId, setNewId] = useState(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [monthOffset, setMonthOffset] = useState(0);
  const [calView, setCalView] = useState('week'); // 'week' | 'month'
  const calViewRef = useRef(calView);
  calViewRef.current = calView;
  const [mode, setMode] = useState('split');
  const [editingId, setEditingId] = useState(null);
  // 文字の大きさ（ピンチイン／アウトで変える）
  const [textScale, setTextScale] = useState(1);
  const scaleRef = useRef(1);
  scaleRef.current = textScale;
  const pinch = useRef(null); // { dist, base } ピンチ中だけ入る
  const pinched = useRef(false);

  // ---- 保存と読み込み ----
  useEffect(() => {
    loadData().then((d) => {
      if (d) {
        if (Array.isArray(d.stamps)) setStamps(d.stamps);
        if (Array.isArray(d.words)) {
          // 以前の初期単語を1回だけ取り除く（前回の版で消したものは、その後足し直していても残す）
          const removed =
            d.wordsVersion === WORDS_VERSION ? [] : d.wordsVersion === 2 ? ['重要'] : REMOVED_WORDS;
          setWords(d.words.filter((w) => !removed.includes(w)));
        }
        if (Number.isFinite(d.textScale)) setTextScale(Math.min(MAX_SCALE, Math.max(MIN_SCALE, d.textScale)));
        if (d.tool) setTool({ ...d.tool, word: '' }); // 単語の選択は毎回なしから
      }
      setLoaded(true);
    });
  }, []);
  useEffect(() => {
    if (loaded) saveData({ stamps, words, tool, textScale, wordsVersion: WORDS_VERSION });
  }, [loaded, stamps, words, tool, textScale]);

  // ---- 記録の追加・変更・削除 ----
  // タップした場所に記録を置き、すぐに詳細画面（全部の設定項目）を開く
  const addStamp = (pos) => {
    const now = new Date();
    const id = `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`;
    setStamps((prev) => [
      ...prev,
      {
        id,
        createdAt: now.toISOString(),
        color: tool.color,
        shape: pos.area === 'memo' ? tool.memoShape || 'none' : tool.shape,
        word: tool.word || '', // 下の単語の行で選んでいる単語
        ...pos,
      },
    ]);
    setNewId(id);
    setEditingId(id);
  };
  const updateStamp = (st) => {
    setStamps((prev) => prev.map((x) => (x.id === st.id ? st : x)));
    // 置いたばかりの記録で選んだ色・形は、次に置くときの初期値にする
    if (st.id === newId) {
      const key = st.area === 'memo' ? 'memoShape' : 'shape';
      if (st.color !== tool.color || st.shape !== tool[key]) setTool({ ...tool, color: st.color, [key]: st.shape });
    }
  };
  const deleteStamp = (st) => {
    setStamps((prev) => prev.filter((x) => x.id !== st.id));
    closeEdit();
  };
  const closeEdit = () => {
    // 形が「文」（図形なし）で文字が空のまま閉じたら、その記録は追加しない（何も表示できないため）
    const st = stamps.find((x) => x.id === editingId);
    if (st && st.shape === 'none' && !(st.word || '').trim()) {
      setStamps((prev) => prev.filter((x) => x.id !== st.id));
    }
    setEditingId(null);
    setNewId(null);
  };
  const editing = stamps.find((x) => x.id === editingId) || null;

  // ---- 画面の分割（アニメーション） ----
  const ratio = useRef(new Animated.Value(RATIO.split)).current;
  useEffect(() => {
    // 月表示のときはフリーメモを出さず、カレンダーを全幅にする（左へスワイプすればメモだけの画面）
    const to = calView === 'month' && mode === 'split' ? 1 : RATIO[mode];
    Animated.timing(ratio, { toValue: to, duration: 250, useNativeDriver: false }).start();
  }, [mode, calView, ratio]);

  // ---- スワイプ・丸描きの判定 ----
  const points = useRef([]);
  const addPoint = (x, y) => {
    const p = points.current;
    const last = p[p.length - 1];
    if (!last || Math.hypot(x - last.x, y - last.y) > 6) p.push({ x, y });
  };
  const pan = useMemo(
    () =>
      PanResponder.create({
        // 指を置いた瞬間から軌跡を記録しておく（タップはそのまま下に通す）
        onStartShouldSetPanResponderCapture: (e) => {
          points.current = [{ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }];
          return false;
        },
        // 指が少し動いたらジェスチャーとして扱う（ただのタップは記録になる）
        onMoveShouldSetPanResponderCapture: (_, g) => {
          // 2本指はピンチ（文字の大きさ）として扱う
          if (g.numberActiveTouches >= 2) return true;
          addPoint(g.moveX, g.moveY);
          if (Math.hypot(g.dx, g.dy) <= 18) return false;
          // 月表示や、拡大して縦にスクロールできる週表示では、横向きの動きだけをスワイプとして扱う
          if (calViewRef.current === 'month' || scaleRef.current > 1) return Math.abs(g.dx) > Math.abs(g.dy);
          return true;
        },
        onPanResponderMove: (e, g) => {
          const t = e.nativeEvent.touches;
          if (t && t.length >= 2) {
            const dist = Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
            if (!pinch.current) pinch.current = { dist: Math.max(dist, 1), base: scaleRef.current };
            pinched.current = true;
            const next = pinch.current.base * (dist / pinch.current.dist);
            if (!Number.isFinite(next)) return; // 指の位置が取れないときは何もしない
            const v = Math.round(Math.min(MAX_SCALE, Math.max(MIN_SCALE, next)) * 20) / 20; // 0.05きざみ
            if (v !== scaleRef.current) setTextScale(v);
            return;
          }
          pinch.current = null;
          if (!pinched.current) addPoint(g.moveX, g.moveY);
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderTerminate: () => {
          pinch.current = null;
          pinched.current = false;
          points.current = [];
        },
        onPanResponderRelease: (_, g) => {
          // ピンチした後は、スワイプや丸の判定をしない
          if (pinched.current) {
            pinch.current = null;
            pinched.current = false;
            points.current = [];
            return;
          }
          if (isCircleGesture(points.current)) {
            setMode('split');
          } else if (Math.abs(g.dx) > 50 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5) {
            setMode(g.dx > 0 ? 'calendar' : 'memo');
          }
          points.current = [];
        },
      }),
    []
  );

  const leftWidth = ratio.interpolate({ inputRange: [0, 1], outputRange: [0, W] });
  const handleLeft = ratio.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [4, W / 2 - 20, W - 44],
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar style="dark" />
      <ScaleContext.Provider value={textScale}>
      <View style={styles.panes} {...pan.panHandlers}>
        <Animated.View style={[styles.left, { width: leftWidth }]}>
          <CalendarPane
            view={calView}
            setView={setCalView}
            monthOffset={monthOffset}
            setMonthOffset={setMonthOffset}
            weekOffset={weekOffset}
            setWeekOffset={setWeekOffset}
            stamps={stamps}
            selectedId={editingId}
            onAdd={addStamp}
            onOpen={(st) => setEditingId(st.id)}
          />
        </Animated.View>
        <View style={styles.right}>
          <MemoPane stamps={stamps} selectedId={editingId} onAdd={addStamp} onOpen={(st) => setEditingId(st.id)} />
        </View>

        {/* 真ん中の丸ボタン：タップで半々に戻す */}
        <Animated.View style={[styles.handleWrap, { left: handleLeft }]} pointerEvents="box-none">
          <Pressable onPress={() => setMode('split')} hitSlop={8} style={styles.handle}>
            <Text style={styles.handleText}>{mode === 'split' ? '✿' : '↔'}</Text>
          </Pressable>
        </Animated.View>
      </View>
      </ScaleContext.Provider>

      {/* 下の単語の行（「＋」と追加した単語）はいつも表示 */}
      <Toolbar
        words={words}
        setWords={setWords}
        word={tool.word || ''}
        setWord={(w) => setTool({ ...tool, word: w })}
      />

      <EditModal
        stamp={editing}
        isNew={!!editing && editing.id === newId}
        words={words}
        onChange={updateStamp}
        onDelete={deleteStamp}
        onClose={closeEdit}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: SAKURA.light },
  panes: { flex: 1, flexDirection: 'row' },
  left: { overflow: 'hidden', borderRightWidth: 1, borderRightColor: SAKURA.line },
  right: { flex: 1, overflow: 'hidden' },
  handleWrap: { position: 'absolute', top: '50%', marginTop: -20 },
  handle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: SAKURA.main,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  handleText: { fontSize: 18, color: SAKURA.main },
});
