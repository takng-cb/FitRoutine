import Svg, { Line, Path } from 'react-native-svg';

/** 通知のオン／オフを表すベル。react-native-svg で描く（アイコン用の部品は入れていない） */
export function BellIcon({ on, color, size = 20 }: { on: boolean; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16z" />
      <Path d="M10 20.5a2 2 0 0 0 4 0" />
      {!on && <Line x1={4} y1={4} x2={20} y2={20} />}
    </Svg>
  );
}
