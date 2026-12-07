// 記録1つ分（形＋単語）の表示
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import { useContext, useMemo, useRef, useState } from 'react';
import { dragState } from './drag';
import Svg, { Line, Polygon } from 'react-native-svg';
import { ScaleContext } from './scale';
import { EMOJI, TASK_SHAPES } from './theme';
import { formatDay, formatMin, stampFx, timeToFx } from './dateUtil';

// '2026-12-08' → '12/8'
const shortDay = (key) => `${Number(key.slice(5, 7))}/${Number(key.slice(8, 10))}`;

const S = 22;

// 24x24 の枠に収まる五角星の頂点（中心 12,13.1 / 外径 12 / 内径 4.8）
const STAR_POINTS = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 === 0 ? 12 : 4.8;
  const a = (Math.PI / 5) * i - Math.PI / 2;
  return `${(12 + r * Math.cos(a)).toFixed(2)},${(13.1 + r * Math.sin(a)).toFixed(2)}`;
}).join(' ');

export function ShapeIcon({ shape, color, size = S }) {
  switch (shape) {
    case 'none':
      // 図形なし：選ぶボタンでは「文」で表す（置いた記録は文字だけになる）
      return (
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: size * 0.8, lineHeight: size, fontWeight: 'bold', color, includeFontPadding: false }}>
            文
          </Text>
        </View>
      );
    case 'square':
      return <View style={{ width: size, height: size, borderRadius: 3, backgroundColor: color }} />;
    case 'triangle':
      return (
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: size / 2,
            borderRightWidth: size / 2,
            borderBottomWidth: size,
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderBottomColor: color,
          }}
        />
      );
    case 'diamond':
      return (
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              width: size * 0.72,
              height: size * 0.72,
              backgroundColor: color,
              transform: [{ rotate: '45deg' }],
            }}
          />
        </View>
      );
    case 'star':
      // 文字の★は端末ごとに位置がずれて欠けるため、図形として描く
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Polygon points={STAR_POINTS} fill={color} />
        </Svg>
      );
    case 'deadline':
    case 'todo': {
      // 絵文字は色が変えられないので、選んだ色の丸枠で囲む（ほかの形より少し大きく）
      const z = size * 1.2;
      return (
        <View
          style={{
            width: z,
            height: z,
            borderRadius: z / 2,
            borderWidth: 2,
            borderColor: color,
            backgroundColor: '#fff',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            style={{
              fontSize: z * 0.62,
              lineHeight: z * 0.78,
              textAlign: 'center',
              includeFontPadding: false,
            }}
          >
            {EMOJI[shape]}
          </Text>
        </View>
      );
    }
    case 'circle':
    default:
      return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
  }
}

// 時間の長さをアイコンの上の ←→ で表す（エリアの横幅＝12時間ぶん）
const HOURS_PER_WIDTH = 12;

function TimeSpan({ time, color, areaWidth, onTimeline, center = 32, sc = 1 }) {
  // 時刻の文字もピンチの倍率に合わせる（矢印の上に載るよう位置もずらす）
  const textStyle = { fontSize: 8 * sc, lineHeight: 10 * sc };
  const top = -(9 + 10 * sc);
  const labelW = 80 * sc;
  const aw = areaWidth > 40 ? areaWidth : 120;
  if (onTimeline) {
    // カレンダー：アイコン（開始時刻）から終了時刻の位置まで矢印を伸ばす
    const w = Math.max(18, (timeToFx(time.end) - timeToFx(time.start)) * aw);
    return (
      <View pointerEvents="none" style={[styles.span, { top, left: center, width: Math.max(w, labelW), alignItems: 'flex-start' }]}>
        <Text style={[styles.spanText, textStyle, { marginLeft: -12 * sc }]} numberOfLines={1}>
          {formatMin(time.start)}-{formatMin(time.end)}
        </Text>
        <Arrow w={w} color={color} />
      </View>
    );
  }
  // フリーメモ：アイコンの上に、長さ＝時間の長さの矢印（横幅いっぱいで約12時間）
  const mins = Math.max(0, time.end - time.start);
  const w = Math.min(aw, Math.max(18, (aw * mins) / (HOURS_PER_WIDTH * 60)));
  return (
    <View
      pointerEvents="none"
      style={[styles.span, { top, width: Math.max(w, labelW), left: center - Math.max(w, labelW) / 2 }]}
    >
      <Text style={[styles.spanText, textStyle]} numberOfLines={1}>
        {formatMin(time.start)}-{formatMin(time.end)}
      </Text>
      <Arrow w={w} color={color} />
    </View>
  );
}

function Arrow({ w, color }) {
  return (
    <Svg width={w} height={8}>
      <Line x1={2} y1={4} x2={w - 2} y2={4} stroke={color} strokeWidth={1.5} />
      <Polygon points={`0,4 5,0.5 5,7.5`} fill={color} />
      <Polygon points={`${w},4 ${w - 5},0.5 ${w - 5},7.5`} fill={color} />
    </Svg>
  );
}

export default function Stamp({ stamp, selected, onPress, onMove, areaWidth, iconSize: baseIcon = S }) {
  // タップ＝詳細を開く／長押ししてから動かす＝位置を変える（時間指定ありのカレンダーは縦だけ）
  const lockX = stamp.area === 'cal' && !!stamp.time;
  const [drag, setDrag] = useState(null); // 動かしている間のずれ {dx, dy}
  const latest = useRef({});
  latest.current = { stamp, onPress, onMove, lockX };
  const timer = useRef(null);
  const dragging = useRef(false);
  const responder = useMemo(() => {
    const stop = () => {
      clearTimeout(timer.current);
      dragging.current = false;
      dragState.active = false;
      setDrag(null);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        dragging.current = false;
        timer.current = setTimeout(() => {
          dragging.current = true;
          dragState.active = true;
          setDrag({ dx: 0, dy: 0 });
        }, 300);
      },
      onPanResponderMove: (_, g) => {
        if (dragging.current) setDrag({ dx: latest.current.lockX ? 0 : g.dx, dy: g.dy });
        else if (Math.hypot(g.dx, g.dy) > 8) clearTimeout(timer.current); // 長押し前に動いたらスワイプ扱い
      },
      onPanResponderTerminationRequest: () => !dragging.current,
      onPanResponderRelease: (_, g) => {
        const { stamp: st, onPress: tap, onMove: move, lockX: lx } = latest.current;
        const wasDrag = dragging.current;
        stop();
        if (wasDrag) {
          if (move && (g.dx || g.dy)) move(st, lx ? 0 : g.dx, g.dy);
        } else if (Math.hypot(g.dx, g.dy) <= 8) tap(st);
      },
      onPanResponderTerminate: stop,
    });
  }, []);
  const sc = useContext(ScaleContext); // ピンチで変える文字の倍率
  const done = TASK_SHAPES.includes(stamp.shape) && stamp.done;
  const textOnly = stamp.shape === 'none';
  const small = baseIcon < S;
  const iconSize = baseIcon * sc;
  const boxW = (textOnly ? 140 : 64) * sc; // 文字だけのときは幅を広くとる
  return (
    <View
      {...responder.panHandlers}
      hitSlop={6}
      style={[
        styles.wrap,
        {
          left: `${stampFx(stamp) * 100}%`,
          top: `${stamp.fy * 100}%`,
          marginTop: -iconSize / 2,
          width: boxW,
          marginLeft: -boxW / 2,
        },
        selected && styles.selected, // いま置いた記録（下のバーで編集中）
        drag && { transform: [{ translateX: drag.dx }, { translateY: drag.dy }, { scale: 1.2 }], zIndex: 10, opacity: 0.85 },
      ]}
    >
      {/* フリーメモでは時間の矢印は出さない */}
      {stamp.area === 'cal' && stamp.time && stamp.showTimeArrow ? (
        <TimeSpan time={stamp.time} color={stamp.color} areaWidth={areaWidth} onTimeline={stamp.area === 'cal'} center={boxW / 2} sc={sc} />
      ) : null}
      {textOnly ? (
        // 図形なし：文字だけを記録の色で表示
        <Text
          style={[styles.textOnly, { color: stamp.color, fontSize: (small ? 12 : 14) * sc }]}
          numberOfLines={1}
        >
          {stamp.word || '・'}
        </Text>
      ) : (
        <>
          <View style={done && styles.done}>
            <ShapeIcon shape={stamp.shape} color={stamp.color} size={iconSize} />
            {done ? <Text style={styles.check}>☑</Text> : null}
          </View>
          {stamp.word ? (
            <Text style={[styles.word, { fontSize: 11 * sc }, done && styles.wordDone]} numberOfLines={1}>
              {stamp.word}
            </Text>
          ) : null}
        </>
      )}
      {/* フリーメモでは日付を文字で表示（カレンダーでは縦の矢印で表示） */}
      {stamp.area === 'memo' && (stamp.endDay || stamp.startDay) ? (
        <Text style={[styles.date, { fontSize: 9 * sc }]} numberOfLines={1}>
          {stamp.startDay && stamp.endDay && stamp.startDay !== stamp.endDay
            ? `${shortDay(stamp.startDay)}〜${shortDay(stamp.endDay)}`
            : stamp.endDay
              ? formatDay(stamp.endDay)
              : `${formatDay(stamp.startDay)}〜`}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    alignItems: 'center',
  },
  word: {
    fontSize: 11,
    color: '#333',
    backgroundColor: 'rgba(255,255,255,0.75)',
    paddingHorizontal: 2,
    borderRadius: 3,
    marginTop: 1,
  },
  textOnly: { fontWeight: 'bold', backgroundColor: 'rgba(255,255,255,0.6)', paddingHorizontal: 2, borderRadius: 3 },
  selected: { borderWidth: 1.5, borderColor: '#E8708F', borderStyle: 'dashed', borderRadius: 6 },
  wordDone: { textDecorationLine: 'line-through', color: '#999' },
  done: { opacity: 0.45 },
  check: { position: 'absolute', right: -9, bottom: -5, fontSize: 12, color: '#2E7D32' },
  date: { fontSize: 9, color: '#555', backgroundColor: 'rgba(255,255,255,0.75)', paddingHorizontal: 2 },
  span: { position: 'absolute', top: -19, alignItems: 'center' },
  spanText: { fontSize: 8, color: '#555', lineHeight: 10 },
});
