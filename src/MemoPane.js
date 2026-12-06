// 右側：自由に記録できるメモ
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Stamp from './Stamp';
import { SAKURA } from './theme';

export default function MemoPane({ stamps, selectedId, onAdd, onOpen }) {
  const size = useRef(null);
  const [areaWidth, setAreaWidth] = useState(0);
  const memo = stamps.filter((st) => st.area === 'memo');

  return (
    <View style={styles.pane}>
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>
          フリーメモ（{memo.length}）
        </Text>
      </View>
      <View style={styles.area}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onLayout={(e) => {
            size.current = e.nativeEvent.layout;
            setAreaWidth(e.nativeEvent.layout.width);
          }}
          onPress={(e) => {
            const s = size.current;
            if (!s || !s.width) return;
            onAdd({
              area: 'memo',
              fx: (e.nativeEvent.locationX ?? e.nativeEvent.offsetX) / s.width,
              fy: (e.nativeEvent.locationY ?? e.nativeEvent.offsetY) / s.height,
            });
          }}
        />
        {memo.map((st) => (
          <Stamp key={st.id} stamp={st} selected={st.id === selectedId} onPress={onOpen} areaWidth={areaWidth} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pane: { flex: 1, backgroundColor: SAKURA.bg },
  header: {
    height: 36,
    justifyContent: 'center',
    paddingHorizontal: 10,
    backgroundColor: SAKURA.light,
  },
  title: { fontSize: 14, color: SAKURA.text, fontWeight: 'bold' },
  area: { flex: 1, overflow: 'hidden' },
});
