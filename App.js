// sakura_note：左＝1週間カレンダー、右＝フリーメモ
// ・タップした場所に「作成日時・色・形・単語」を記録
// ・右へスワイプ＝カレンダーだけ、左へスワイプ＝メモだけ、丸を描く（または真ん中の丸ボタン）＝半々
// ・カレンダーだけのときに右へスワイプ＝前の週、メモだけのときに左へスワイプ＝次の週
// ・月タブでは右へスワイプ＝前の月、左へスワイプ＝次の月
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import CalendarPane from './src/CalendarPane';
import MemoPane from './src/MemoPane';
import Toolbar from './src/Toolbar';
import EditModal from './src/EditModal';
import PurchaseModal from './src/PurchaseModal';
import SettingsMenu, { mergeById } from './src/SettingsMenu';
import FilterModal, { EMPTY_FILTER, FilterListModal, filterLabel, isFilterOn, matchFilter } from './src/FilterModal';
import { isCircleGesture } from './src/gesture';
import { loadData, saveData } from './src/storage';
import { getCurrentPlace } from './src/location';
import { iconDay, memoWeek, monthOffsetFor, weekOffsetFor } from './src/dateUtil';
import { dragState } from './src/drag';
import { MAX_SCALE, MIN_SCALE, ScaleContext } from './src/scale';
import { COLORS, DEFAULT_WORDS, MENU_COLORS, REMOVED_WORDS, SAKURA, WORDS_VERSION } from './src/theme';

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
  // 購入タブの記録 { id, createdAt, location, day, kind: 'bought'|'planned', name, memo, barcode, product }
  const [purchases, setPurchases] = useState([]);
  const [buyId, setBuyId] = useState(null);
  const [newBuyId, setNewBuyId] = useState(null);
  const [words, setWords] = useState(DEFAULT_WORDS);
  const [tool, setTool] = useState({ color: COLORS[0], shape: 'circle', memoShape: 'none', word: '' });
  // タップして置いたばかりの記録（詳細で選んだ色・形を次の初期値にするため）
  const [newId, setNewId] = useState(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [monthOffset, setMonthOffset] = useState(0);
  const [calView, setCalView] = useState('week'); // 'week' | 'month' | 'buy'
  const calViewRef = useRef(calView);
  calViewRef.current = calView;
  const [mode, setMode] = useState('split');
  const modeRef = useRef(mode); // スワイプの判定で今の表示（半々・カレンダーだけ・メモだけ）を見るため
  modeRef.current = mode;
  const [editingId, setEditingId] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false); // 右下の ⋮（設定）メニュー
  // 表示する記録の絞り込み（⋮ →「フィルタ」。保存しないので、アプリを閉じると解除）
  const [filter, setFilter] = useState(EMPTY_FILTER);
  const [filterOpen, setFilterOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false); // フィルタに当てはまる予定の一覧
  const [jumpId, setJumpId] = useState(null); // 一覧から移動した予定（少しの間、点線の枠で目立たせる）
  const jumpTimer = useRef(null);
  // 文字の大きさ（ピンチイン／アウトで変える）
  const [textScale, setTextScale] = useState(1);
  const scaleRef = useRef(1);
  scaleRef.current = textScale;
  const pinch = useRef(null); // { dist, base } ピンチ中だけ入る
  const pinched = useRef(false);

  // Web 版：横スワイプをブラウザの「戻る・進む」に使わせない（週の切り替えのスワイプでページが戻らないように）
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.documentElement.style.overscrollBehaviorX = 'none';
    document.body.style.overscrollBehaviorX = 'none';
  }, []);

  // ---- 保存と読み込み ----
  useEffect(() => {
    loadData().then((d) => {
      if (d) {
        if (Array.isArray(d.stamps)) setStamps(d.stamps);
        if (Array.isArray(d.purchases)) setPurchases(d.purchases);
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
    if (loaded) saveData({ stamps, purchases, words, tool, textScale, wordsVersion: WORDS_VERSION });
  }, [loaded, stamps, purchases, words, tool, textScale]);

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
    // 現在地を取得して、取れたらその記録に追加する
    getCurrentPlace().then((loc) => {
      if (loc) setStamps((prev) => prev.map((x) => (x.id === id ? { ...x, location: loc } : x)));
    });
  };
  // 移動&コピー：詳細画面で選んだ日に、同じ内容の記録を新しく追加する（元の記録はそのまま）
  //   作成日時・場所はコピーしたときのもの、締切・TODO の完了チェックは未完了にする
  const copyStamp = (st, to) => {
    if (st.shape === 'none' && !(st.word || '').trim()) return; // 何も表示できない記録はコピーしない
    const now = new Date();
    const id = `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`;
    const { location, done, ...rest } = st;
    setStamps((prev) => [...prev, { ...rest, id, createdAt: now.toISOString() }]);
    getCurrentPlace().then((loc) => {
      if (loc) setStamps((prev) => prev.map((x) => (x.id === id ? { ...x, location: loc } : x)));
    });
    // コピー先が見えるよう、その日の週を表示する（月表示から開いたときも週表示にする）
    setWeekOffset(weekOffsetFor(to));
    setMonthOffset(monthOffsetFor(to));
    setCalView('week');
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
  // フィルタに当てはまる記録だけを表示する（詳細を開いている記録は、条件から外れても閉じるまで表示）
  const filterOn = isFilterOn(filter);
  const shown = useMemo(
    () => (filterOn ? stamps.filter((x) => x.id === editingId || matchFilter(x, filter)) : stamps),
    [stamps, filter, filterOn, editingId]
  );

  // 一覧で選んだ予定へ移動：その週を週表示で開き、予定のある側（カレンダー／フリーメモ）が見えるようにする
  const jumpTo = (st) => {
    setListOpen(false);
    const isCal = st.area === 'cal';
    const day = isCal ? iconDay(st) : memoWeek(st);
    setWeekOffset(weekOffsetFor(day));
    setMonthOffset(monthOffsetFor(day));
    setCalView('week');
    if (isCal && mode === 'memo') setMode('split');
    if (!isCal && mode === 'calendar') setMode('split');
    setJumpId(st.id);
    clearTimeout(jumpTimer.current);
    jumpTimer.current = setTimeout(() => setJumpId(null), 4000);
  };
  useEffect(() => () => clearTimeout(jumpTimer.current), []);

  // ---- 購入の記録（作成日時・位置情報は予定の記録と同じ方法で残す） ----
  const addPurchase = (day, kind, base = {}) => {
    const now = new Date();
    const id = `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`;
    setPurchases((prev) => [...prev, { ...base, id, createdAt: now.toISOString(), day, kind, location: undefined }]);
    setNewBuyId(id);
    setBuyId(id);
    getCurrentPlace().then((loc) => {
      if (loc) setPurchases((prev) => prev.map((x) => (x.id === id ? { ...x, location: loc } : x)));
    });
  };
  const buying = purchases.find((x) => x.id === buyId) || null;

  // ---- 画面の分割（アニメーション） ----
  const ratio = useRef(new Animated.Value(RATIO.split)).current;
  useEffect(() => {
    // 月表示のときはフリーメモを出さず、カレンダーを全幅にする（左へスワイプすればメモだけの画面）
    const to = calView !== 'week' ? 1 : RATIO[mode]; // 月・購入タブはフリーメモなし
    Animated.timing(ratio, { toValue: to, duration: 250, useNativeDriver: false }).start();
  }, [mode, calView, ratio]);

  // ---- スワイプ・丸描きの判定 ----
  // 指を置いた位置と今の位置は、自分で記録した座標から求める
  // （PanResponder の移動量 g.dx は、月表示などで前の操作の値が残ってずれることがあったため使わない）
  const points = useRef([]);
  const addPoint = (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const p = points.current;
    const last = p[p.length - 1];
    if (!last || Math.hypot(x - last.x, y - last.y) > 6) p.push({ x, y });
  };
  // 指を置いた位置から (x, y) までの移動量
  const moved = (x, y) => {
    const s = points.current[0];
    if (!s || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { dx: x - s.x, dy: y - s.y };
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
        onMoveShouldSetPanResponderCapture: (e, g) => {
          // 2本指はピンチ（文字の大きさ）として扱う
          const touches = e.nativeEvent.touches;
          if (g.numberActiveTouches >= 2 || (touches && touches.length >= 2)) return true;
          if (dragState.active) return false; // 記録を動かしている最中
          const { pageX, pageY } = e.nativeEvent;
          addPoint(pageX, pageY);
          const m = moved(pageX, pageY);
          if (!m || Math.hypot(m.dx, m.dy) <= 18) return false;
          // 月表示や、拡大して縦にスクロールできる週表示では、横向きの動きだけをスワイプとして扱う
          if (calViewRef.current !== 'week' || scaleRef.current > 1) return Math.abs(m.dx) > Math.abs(m.dy);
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
          if (!pinched.current) addPoint(e.nativeEvent.pageX, e.nativeEvent.pageY);
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderTerminate: () => {
          pinch.current = null;
          pinched.current = false;
          points.current = [];
        },
        onPanResponderRelease: (e) => {
          // ピンチした後は、スワイプや丸の判定をしない
          if (pinched.current) {
            pinch.current = null;
            pinched.current = false;
            points.current = [];
            return;
          }
          // 指を離した位置（取れなければ最後に記録した位置）までの移動量
          addPoint(e.nativeEvent.pageX, e.nativeEvent.pageY);
          const last = points.current[points.current.length - 1];
          const g = (last && moved(last.x, last.y)) || { dx: 0, dy: 0 };
          const horizontal = Math.abs(g.dx) > 50 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5;
          if (calViewRef.current === 'month') {
            // 月タブ：左→右で前の月、右→左で次の月
            if (horizontal) setMonthOffset((m) => m + (g.dx > 0 ? -1 : 1));
          } else if (calViewRef.current !== 'week') {
            // 購入タブはフリーメモを出さないので、スワイプで画面を切り替えない
          } else if (isCircleGesture(points.current)) {
            setMode('split');
          } else if (horizontal) {
            if (g.dx > 0 && modeRef.current === 'calendar') {
              // カレンダーだけの画面で左→右：前の週へ
              setWeekOffset((w) => w - 1);
            } else if (g.dx < 0 && modeRef.current === 'memo') {
              // メモだけの画面で右→左：次の週へ
              setWeekOffset((w) => w + 1);
            } else {
              setMode(g.dx > 0 ? 'calendar' : 'memo');
            }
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
            stamps={shown}
            selectedId={editingId || jumpId}
            onAdd={addStamp}
            onOpen={(st) => setEditingId(st.id)}
            onMove={(st) => setStamps((prev) => prev.map((x) => (x.id === st.id ? st : x)))}
            purchases={purchases}
            onAddPurchase={addPurchase}
            onOpenPurchase={(p) => setBuyId(p.id)}
          />
        </Animated.View>
        <View style={styles.right}>
          <MemoPane
            stamps={shown}
            selectedId={editingId || jumpId}
            weekOffset={weekOffset}
            setWeekOffset={setWeekOffset}
            onAdd={addStamp}
            onOpen={(st) => setEditingId(st.id)}
            onMove={(st) => setStamps((prev) => prev.map((x) => (x.id === st.id ? st : x)))}
          />
        </View>

        {/* 真ん中の丸ボタン：タップで半々に戻す */}
        {calView === 'week' ? (
        <Animated.View style={[styles.handleWrap, { left: handleLeft }]} pointerEvents="box-none">
          <Pressable onPress={() => setMode('split')} hitSlop={8} style={styles.handle}>
            <Text style={styles.handleText}>{mode === 'split' ? '✿' : '↔'}</Text>
          </Pressable>
        </Animated.View>
        ) : null}
      </View>
      </ScaleContext.Provider>

      {/* フィルタ中は、単語の行の上に条件と件数を出す（タップで変更、✕で解除） */}
      {filterOn ? (
        <View style={styles.filterBar}>
          <Pressable onPress={() => setFilterOpen(true)} style={styles.filterInfo} hitSlop={4}>
            <Text style={styles.filterText} numberOfLines={1}>
              🔍 フィルタ中：
            </Text>
            {filter.color ? <View style={[styles.filterDot, { backgroundColor: filter.color }]} /> : null}
            <Text style={[styles.filterText, { flexShrink: 1 }]} numberOfLines={1}>
              {filterLabel(filter)}（{shown.filter((x) => matchFilter(x, filter)).length} / {stamps.length} 件）
            </Text>
          </Pressable>
          <Pressable onPress={() => setListOpen(true)} hitSlop={8} style={styles.filterClear}>
            <Text style={styles.filterListText}>☰ 一覧</Text>
          </Pressable>
          <Pressable onPress={() => setFilter(EMPTY_FILTER)} hitSlop={8} style={styles.filterClear}>
            <Text style={styles.filterClearText}>✕ 解除</Text>
          </Pressable>
        </View>
      ) : null}

      {/* 下の単語の行（「＋」と追加した単語）はいつも表示 */}
      <Toolbar
        words={words}
        setWords={setWords}
        word={tool.word || ''}
        setWord={(w) => setTool({ ...tool, word: w })}
        onMenu={() => setMenuOpen(true)}
      />

      {/* 設定メニュー：予定・メモ・購入の記録と単語を書き出し・読み込み（色や文字の大きさなどの設定は含めない）。
          sakura_buy で書き出したファイルからは、購入の記録だけを読み込める */}
      <SettingsMenu
        visible={menuOpen}
        app="sakura_note"
        accept={['sakura_note', 'sakura_buy']}
        colors={MENU_COLORS}
        summary={`予定・メモ ${stamps.length} 件・購入 ${purchases.length} 件・単語 ${words.length} 個`}
        items={[
          {
            icon: '🔍',
            label: filterOn ? 'フィルタ（絞り込み中）' : 'フィルタ',
            sub: 'アイコン・色・単語で、表示する記録を絞り込む',
            onPress: () => {
              setMenuOpen(false);
              // iPhone では、閉じている途中の画面があると次の画面が開かないので、少し待ってから開く
              setTimeout(() => setFilterOpen(true), 350);
            },
          },
        ]}
        getData={() => ({ stamps, purchases, words })}
        onRestore={(b) => {
          const st = mergeById(stamps, b.data.stamps);
          const pu = mergeById(purchases, b.data.purchases);
          const inWords = Array.isArray(b.data.words) ? b.data.words.filter((w) => typeof w === 'string' && w) : [];
          const newWords = inWords.filter((w) => !words.includes(w));
          setStamps(st.list);
          setPurchases(pu.list);
          if (newWords.length) setWords([...words, ...newWords]);
          const from = b.app === 'sakura_buy' ? '（sakura_buy で書き出したファイルから、購入の記録を読み込みました）' : '';
          return `予定・メモ ${st.added} 件、購入 ${pu.added} 件、単語 ${newWords.length} 個を追加しました${from}。`;
        }}
        onClose={() => setMenuOpen(false)}
      />

      <FilterModal
        visible={filterOpen}
        filter={filter}
        setFilter={setFilter}
        words={words}
        count={stamps.filter((x) => matchFilter(x, filter)).length}
        total={stamps.length}
        onClose={() => setFilterOpen(false)}
      />

      <FilterListModal
        visible={listOpen}
        items={stamps.filter((x) => matchFilter(x, filter))}
        onPick={jumpTo}
        onClose={() => setListOpen(false)}
      />

      <EditModal
        key={editing ? editing.id : 'none'}
        stamp={editing}
        isNew={!!editing && editing.id === newId}
        words={words}
        onChange={updateStamp}
        onDelete={deleteStamp}
        onClose={closeEdit}
        onCopy={copyStamp}
      />

      <PurchaseModal
        item={buying}
        isNew={!!buying && buying.id === newBuyId}
        onChange={(p) => setPurchases((prev) => prev.map((x) => (x.id === p.id ? p : x)))}
        onDelete={(p) => {
          setPurchases((prev) => prev.filter((x) => x.id !== p.id));
          setBuyId(null);
        }}
        onClose={() => {
          setBuyId(null);
          setNewBuyId(null);
        }}
        onAddNext={(p, day) => addPurchase(day, 'planned', { name: p.name, barcode: p.barcode, product: p.product })}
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
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SAKURA.light,
    borderTopWidth: 1,
    borderTopColor: SAKURA.line,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 8,
  },
  filterInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 0 },
  filterText: { fontSize: 12, color: SAKURA.text, fontWeight: 'bold' },
  filterDot: { width: 12, height: 12, borderRadius: 6 },
  filterClear: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: '#fff' },
  filterClearText: { fontSize: 12, color: SAKURA.sun, fontWeight: 'bold' },
  filterListText: { fontSize: 12, color: SAKURA.main, fontWeight: 'bold' },
});
