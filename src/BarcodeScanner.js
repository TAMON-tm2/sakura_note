// カメラでバーコードを読み取る画面（expo-camera）
import { useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import ImageSearch from './ImageSearch';
import { SAKURA } from './theme';

export default function BarcodeScanner({ visible, onScanned, onSaveUrl, onClose }) {
  const [photo, setPhoto] = useState(null); // 撮った写真（base64）。あれば画像検索を表示
  const [perm, requestPerm] = useCameraPermissions();
  const done = useRef(false);
  const cam = useRef(null);
  const [shooting, setShooting] = useState(false);
  const [picSize, setPicSize] = useState(undefined);
  // 写真が大きすぎると検索ページに渡せないので、短い辺が720以上の一番小さいサイズで撮る
  const pickSize = async () => {
    try {
      const sizes = (await cam.current.getAvailablePictureSizesAsync()) || [];
      const dims = sizes
        .map((s) => ({ s, wh: s.split('x').map(Number) }))
        .filter((x) => x.wh.length === 2 && x.wh.every(Number.isFinite))
        .sort((a, b) => a.wh[0] * a.wh[1] - b.wh[0] * b.wh[1]);
      const ok = dims.find((x) => Math.min(...x.wh) >= 720) || dims[dims.length - 1];
      if (ok) setPicSize(ok.s);
    } catch (e) {
      // 選べなければそのまま
    }
  };
  // バーコードがない物は、写真を撮って画像検索へ
  const shoot = async () => {
    if (!cam.current || shooting) return;
    setShooting(true);
    try {
      const pic = await cam.current.takePictureAsync({ base64: true, quality: 0.3 });
      if (pic && pic.base64) {
        done.current = true;
        setPhoto(pic.base64);
      }
    } catch (e) {
      // 撮影に失敗したらそのまま
    }
    setShooting(false);
  };
  if (!visible) {
    done.current = false;
    if (photo) setPhoto(null);
    return null;
  }
  // 撮影後はカメラを止めて検索画面だけにする（Android ではカメラの映像がWebViewの上に重なって隠れるため）
  if (photo) {
    return (
      <Modal visible animationType="slide" onRequestClose={() => setPhoto(null)}>
        <ImageSearch
        base64={photo}
        onSave={(r) => {
        setPhoto(null);
        onSaveUrl(r);
        }}
        onClose={() => {
        setPhoto(null);
        done.current = false;
        }}
        />
      </Modal>
    );
  }
  return (
    <Modal visible animationType="slide" onRequestClose={() => (photo ? setPhoto(null) : onClose())}>
      <View style={styles.wrap}>
        {!perm ? null : !perm.granted ? (
          <View style={styles.center}>
            <Text style={styles.msg}>バーコードを読むにはカメラの許可が必要です</Text>
            <Pressable onPress={requestPerm} style={styles.btn}>
              <Text style={styles.btnText}>カメラを許可</Text>
            </Pressable>
          </View>
        ) : (
          <CameraView
            ref={cam}
            pictureSize={picSize}
            onCameraReady={pickSize}
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
            onBarcodeScanned={({ data }) => {
              if (done.current || !data) return;
              done.current = true;
              onScanned(data);
            }}
          />
        )}
        <View style={styles.frame} pointerEvents="none" />
        <Text style={styles.hint}>枠の中にバーコードを写してください{'\n'}バーコードがない物は「撮って画像検索」</Text>
        <View style={styles.bottom}>
          <Pressable onPress={onClose} style={styles.btn}>
            <Text style={styles.btnText}>閉じる</Text>
          </Pressable>
          {perm && perm.granted ? (
            <Pressable onPress={shoot} style={[styles.btn, { opacity: shooting ? 0.5 : 1 }]}>
              <Text style={styles.btnText}>📸 撮って画像検索</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  msg: { color: '#fff', fontSize: 15, textAlign: 'center' },
  frame: {
    position: 'absolute',
    left: '10%',
    right: '10%',
    top: '38%',
    height: '18%',
    borderWidth: 3,
    borderColor: SAKURA.main,
    borderRadius: 12,
  },
  hint: { position: 'absolute', top: '30%', left: 0, right: 0, textAlign: 'center', color: '#fff', fontSize: 14 },
  bottom: { position: 'absolute', bottom: 40, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-evenly' },
  close: { position: 'absolute', bottom: 40, alignSelf: 'center', backgroundColor: SAKURA.main, paddingHorizontal: 30, paddingVertical: 12, borderRadius: 24 },
  btn: { backgroundColor: SAKURA.main, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
});
