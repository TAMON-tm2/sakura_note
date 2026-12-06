// 記録の文字・アイコンの表示倍率（2本指のピンチで変える）
import { createContext } from 'react';

export const ScaleContext = createContext(1);
export const MIN_SCALE = 0.6;
export const MAX_SCALE = 2.5;
