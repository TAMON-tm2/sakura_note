// 左側：上から下に日付が進む1週間カレンダー
import { useContext, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';
import Stamp from './Stamp';
import MonthList from './MonthList';
import PurchaseList from './PurchaseList';
import { ScaleContext } from './scale';
import { SAKURA } from './theme';
import {
  WEEKDAYS,
  addDays,
  dayKey,
  diffDays,
  getMonthDays,
  getWeekDays,
  iconDay,
  stampFx,
  monthOffsetFor,
  weekOffsetFor,
} from './dateUtil';

const LABEL_W = 40;

export default function CalendarPane({
  view,
  setView,
  weekOffset,
  setWeekOffset,
  monthOffset,
  setMonthOffset,
  stamps,
  selectedId,
  onAdd,
  onOpen,
  onMove,
  purchases = [],
  onAddPurchase,
  onOpenPurchase,
}) {
  const isMonth = view !== 'week'; // 月・購入は月単位で表示
  // ピンチの倍率に合わせて、日付の文字・行の高さ・日付欄の幅も大きくする（はみ出す分は縦スクロール）
  const sc = useContext(ScaleContext);
  const days = getWeekDays(weekOffset);
  const todayKey = dayKey(new Date());
  const sizes = useRef({});
  const [body, setBody] = useState({ width: 0, height: 0 });
  const weekStart = dayKey(days[0]);
  const labelW = Math.max(34, LABEL_W * sc);
  const rowH = (body.height / 7) * Math.max(sc, 1); // 小さくするときは画面いっぱいのまま
  const contentH = rowH * 7;
  // 長押しで動かした記録の新しい位置（日付の行をまたいだら日付も変える）
  const moveStamp = (st, dx, dy) => {
    const areaW = body.width - labelW;
    if (!rowH || !areaW) return;
    const row = diffDays(weekStart, iconDay(st));
    const y = (row + st.fy) * rowH + dy;
    const nr = Math.min(6, Math.max(0, Math.floor(y / rowH)));
    const fy = Math.min(0.85, Math.max(0.1, (y - nr * rowH) / rowH));
    const patch = { fy };
    if (!st.time) patch.fx = Math.min(0.97, Math.max(0.03, st.fx + dx / areaW));
    const d = nr - row;
    if (d) {
      if (st.shape === 'deadline' && st.endDay) {
        // ⏰締切はアイコンが終了日にあるので終了日を動かす（開始日より前なら開始日も合わせる）
        patch.endDay = addDays(st.endDay, d);
        if (patch.endDay < st.day) patch.day = patch.endDay;
      } else {
        patch.day = addDays(st.day, d);
        if (st.endDay) patch.endDay = addDays(st.endDay, d); // 矢印の行き先も同じ日数ずらす
      }
    }
    onMove({ ...st, ...patch });
  };
  const first = days[0];
  const last = days[6];

  return (
    <View style={styles.pane}>
      <View style={styles.header}>
        <Pressable
          hitSlop={10}
          onPress={() => (isMonth ? setMonthOffset(monthOffset - 1) : setWeekOffset(weekOffset - 1))}
        >
          <Text style={styles.arrow}>‹</Text>
        </Pressable>
        <Pressable
          onPress={() => (isMonth ? setMonthOffset(0) : setWeekOffset(0))}
          style={{ flexShrink: 1, flexGrow: 1, alignItems: 'center' }}
        >
          <Text style={styles.title} numberOfLines={1}>
            {/* 週表示も年が分かるように、最初の日に年を付ける（年をまたぐ週は最後の日にも付ける） */}
            {isMonth
              ? monthTitle(monthOffset)
              : `${first.getFullYear()}/${first.getMonth() + 1}/${first.getDate()}〜${
                  last.getFullYear() !== first.getFullYear() ? `${last.getFullYear()}/` : ''
                }${last.getMonth() + 1}/${last.getDate()}`}
            {(isMonth ? monthOffset : weekOffset) !== 0 ? ' ⟲' : ''}
          </Text>
        </Pressable>
        <Pressable
          hitSlop={10}
          onPress={() => (isMonth ? setMonthOffset(monthOffset + 1) : setWeekOffset(weekOffset + 1))}
        >
          <Text style={styles.arrow}>›</Text>
        </Pressable>
        {/* 週／月の切り替え */}
        <View style={styles.seg}>
          {[
            ['week', '週'],
            ['month', '月'],
            ['buy', '購'],
          ].map(([v, label], i) => [
            // ボタンの間の点線（片側だけの dashed は Android で出ないことがあるので点を並べる）
            i > 0 ? (
              <View key={`sep-${v}`} style={styles.sep}>
                {[0, 1, 2, 3, 4].map((k) => (
                  <View key={k} style={styles.dot} />
                ))}
              </View>
            ) : null,
            <Pressable
              key={v}
              hitSlop={4}
              onPress={() => {
                if (v === view) return;
                // 月にするときは今週なら今月・ほかの週はその週の木曜の月を、週にするときは表示中の月の1日の週を開く
                if (v !== 'week') {
                  if (view === 'week') setMonthOffset(weekOffset === 0 ? 0 : monthOffsetFor(dayKey(days[3])));
                } else if (monthOffset !== monthOffsetFor(dayKey(new Date()))) {
                  setWeekOffset(weekOffsetFor(dayKey(getMonthDays(monthOffset)[0])));
                } else setWeekOffset(0);
                setView(v);
              }}
              style={[styles.segBtn, view === v && styles.segOn]}
            >
              <Text style={[styles.segText, view === v && { color: '#fff' }]}>{label}</Text>
            </Pressable>,
          ])}
        </View>
      </View>

      {view === 'buy' ? (
        <PurchaseList monthOffset={monthOffset} purchases={purchases} onAdd={onAddPurchase} onOpen={onOpenPurchase} />
      ) : isMonth ? (
        <MonthList
          monthOffset={monthOffset}
          stamps={stamps}
          onOpen={onOpen}
          onPickDay={(key) => {
            setWeekOffset(weekOffsetFor(key));
            setView('week');
          }}
        />
      ) : (
      <View style={styles.body} onLayout={(e) => setBody(e.nativeEvent.layout)}>
      <ScrollView
        scrollEnabled={sc > 1}
        contentContainerStyle={{ height: contentH }}
        showsVerticalScrollIndicator={sc > 1}
      >
      {days.map((d) => {
        const key = dayKey(d);
        const wd = d.getDay();
        const color = wd === 0 ? SAKURA.sun : wd === 6 ? SAKURA.sat : SAKURA.text;
        const isToday = key === todayKey;
        return (
          <View key={key} style={[styles.row, { height: rowH }, isToday && styles.today]}>
            <View style={[styles.label, { width: labelW }]}>
              <Text style={[styles.date, { color, fontSize: 12 * sc }]}>
                {d.getMonth() + 1}/{d.getDate()}
              </Text>
              <Text style={[styles.wd, { color, fontSize: 11 * sc }]}>{WEEKDAYS[wd]}</Text>
            </View>
            <View style={styles.area}>
              {/* 9時・20時の目安線 */}
              <View pointerEvents="none" style={[styles.guide, { left: '20%' }]} />
              <View pointerEvents="none" style={[styles.guide, { left: '80%' }]} />
              <Pressable
                style={StyleSheet.absoluteFill}
                onLayout={(e) => (sizes.current[key] = e.nativeEvent.layout)}
                onPress={(e) => {
                  const s = sizes.current[key];
                  if (!s || !s.width) return;
                  const x = e.nativeEvent.locationX ?? e.nativeEvent.offsetX;
                  const y = e.nativeEvent.locationY ?? e.nativeEvent.offsetY;
                  // 単語が日付の枠からはみ出さないよう、上下の端だけ少し内側に寄せる
                  const cy = Math.min(Math.max(y, 12), Math.max(12, s.height - 28));
                  onAdd({ area: 'cal', day: key, fx: x / s.width, fy: cy / s.height });
                }}
              />
              {stamps
                .filter((st) => st.area === 'cal' && iconDay(st) === key)
                .map((st) => (
                  <Stamp key={st.id} stamp={st} selected={st.id === selectedId} onPress={onOpen} onMove={moveStamp} areaWidth={body.width - labelW} iconSize={13} />
                ))}
            </View>
          </View>
        );
      })}
      <DayArrows stamps={stamps} weekStart={weekStart} body={{ width: body.width, height: contentH }} labelW={labelW} sc={sc} />
      </ScrollView>
      </View>
      )}
    </View>
  );
}

function monthTitle(offset) {
  const d = getMonthDays(offset)[0];
  return `${d.getFullYear()}年${d.getMonth() + 1}月`;
}

// 日付を指定した記録から、その日の行まで縦の矢印線を引く（タップは下に通す）
function DayArrows({ stamps, weekStart, body, labelW = LABEL_W, sc = 1 }) {
  const gap = 6.5 * sc + 3; // アイコンの半分＋すき間
  const { width, height } = body;
  if (!width || !height) return null;
  const rowH = height / 7;
  const areaW = width - labelW;
  const lines = [];
  stamps.forEach((st) => {
    if (st.area !== 'cal' || !st.endDay || !st.showDayArrow || st.endDay === st.day) return;
    const s = diffDays(weekStart, st.day); // 0〜6 なら表示中の週
    const e = diffDays(weekStart, st.endDay);
    const down = e > s;
    // 表示中の週と重ならなければ描かない
    if (Math.max(s, e) < 0 || Math.min(s, e) > 6) return;
    const x = labelW + stampFx(st) * areaW;
    const startIn = s >= 0 && s <= 6;
    const endIn = e >= 0 && e <= 6;
    // ⏰締切はアイコンが終了日にあるので、開始日（●）からアイコンへ向かって矢印を引く
    const atEnd = st.shape === 'deadline';
    const y1 = startIn
      ? (s + st.fy) * rowH + (atEnd ? 0 : down ? gap : -gap)
      : down
        ? 0
        : height;
    const y2 = endIn
      ? atEnd
        ? (e + st.fy) * rowH + (down ? -gap - (st.time && st.showTimeArrow ? 10 + 10 * sc : 0) : gap)
        : (e + 0.5) * rowH
      : down
        ? height
        : 0;
    lines.push({ id: st.id, x, y1, y2, down, head: endIn, dot: atEnd && startIn, color: st.color });
  });
  if (!lines.length) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height}>
        {lines.map((l) => (
          <Line key={l.id} x1={l.x} y1={l.y1} x2={l.x} y2={l.y2} stroke={l.color} strokeWidth={2} strokeDasharray="5,3" />
        ))}
        {lines
          .filter((l) => l.dot)
          .map((l) => (
            <Circle key={`d${l.id}`} cx={l.x} cy={l.y1} r={4} fill={l.color} />
          ))}
        {lines
          .filter((l) => l.head)
          .map((l) => {
            const t = l.down ? -8 : 8; // 矢印の根元側
            return (
              <Polygon
                key={`h${l.id}`}
                points={`${l.x},${l.y2} ${l.x - 5},${l.y2 + t} ${l.x + 5},${l.y2 + t}`}
                fill={l.color}
              />
            );
          })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  guide: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderLeftWidth: 1,
    borderLeftColor: '#F8E1E8',
    borderStyle: 'dashed',
  },
  seg: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: SAKURA.main,
    borderRadius: 6,
    overflow: 'hidden',
    marginLeft: 6,
  },
  segBtn: { paddingHorizontal: 7, paddingVertical: 2, backgroundColor: '#fff' },
  segOn: { backgroundColor: SAKURA.main },
  sep: { width: 1, justifyContent: 'space-evenly', alignItems: 'center', backgroundColor: '#fff' },
  dot: { width: 1, height: 2, backgroundColor: SAKURA.main },
  segText: { fontSize: 12, color: SAKURA.main, fontWeight: 'bold' },
  pane: { flex: 1, backgroundColor: '#fff' },
  header: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    backgroundColor: SAKURA.light,
  },
  arrow: { fontSize: 24, color: SAKURA.main, fontWeight: 'bold', paddingHorizontal: 4 },
  title: { fontSize: 13, color: SAKURA.text, fontWeight: 'bold' },
  row: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: SAKURA.line,
  },
  today: { backgroundColor: '#FFF0F4' },
  label: {
    width: LABEL_W,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: SAKURA.line,
  },
  date: { fontSize: 12, fontWeight: 'bold' },
  wd: { fontSize: 11 },
  area: { flex: 1, overflow: 'hidden' },
});
