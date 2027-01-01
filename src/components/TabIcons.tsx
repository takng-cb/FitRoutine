
import Svg, { Path, Rect } from 'react-native-svg';
import type { ColorValue } from 'react-native';

type Props = { color: ColorValue; size?: number };

/** 下のタブのアイコン（線画）。絵文字はやめた（2027-01-01 画面案 v2） */
export function TodayIcon({ color, size = 24 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22">
      <Rect x={3} y={4} width={16} height={15} rx={3} fill="none" stroke={color} strokeWidth={1.8} />
      <Path d="M3 9h16M8 2v4M14 2v4" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function TomorrowIcon({ color, size = 24 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22">
      <Rect x={3} y={4} width={16} height={15} rx={3} fill="none" stroke={color} strokeWidth={1.8} />
      <Path d="M9 11.5h6M12 8.5v6" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function CalendarIcon({ color, size = 24 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22">
      <Rect x={3} y={4} width={16} height={15} rx={3} fill="none" stroke={color} strokeWidth={1.8} />
      <Path d="M7 11h2M11 11h2M15 11h0.5M7 15h2M11 15h2" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function LogsIcon({ color, size = 24 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22">
      <Path d="M4 18V10M9 18V5M14 18v-6M19 18V8" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

/** 完了のチェック */
export function CheckIcon({ color, size = 14 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 14 14">
      <Path
        d="M3 7.5 6 10.5 11 4"
        fill="none"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
