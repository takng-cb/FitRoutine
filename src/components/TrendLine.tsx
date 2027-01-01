import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { colors } from '../constants/theme';
import { movingAverage } from '../lib/date';

type Props = {
  dates: string[];
  values: (number | null)[];
  unit: string;
  /** 線の色 */
  color?: string;
};

const HEIGHT = 180;
const PAD = { top: 12, right: 12, bottom: 22, left: 40 };

/**
 * Trend `line`：日ごとの記録を点で、7日移動平均を線で描く。
 * 記録が無い日が7日以上続くと、移動平均の線もそこで途切れる。
 */
export function TrendLine({ dates, values, unit, color = colors.accent }: Props) {
  const [width, setWidth] = useState(0);
  const points = values.filter((v): v is number => v != null);

  if (points.length < 2) {
    return (
      <Text style={styles.empty}>
        記録が2日分以上になるとグラフが出ます（いま {points.length} 日分）
      </Text>
    );
  }

  const avg = movingAverage(values, 7);
  const all = [...points, ...avg.filter((v): v is number => v != null)];
  let min = Math.min(...all);
  let max = Math.max(...all);
  const span = Math.max(max - min, 0.5);
  min -= span * 0.15;
  max += span * 0.15;

  const plotW = Math.max(width - PAD.left - PAD.right, 1);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const n = dates.length;
  const x = (i: number) => PAD.left + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) => PAD.top + (1 - (v - min) / (max - min)) * plotH;

  // 移動平均の線。null の所で線を切る
  let d = '';
  let pen = false;
  avg.forEach((v, i) => {
    if (v == null) {
      pen = false;
      return;
    }
    d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    pen = true;
  });

  const ticks = [min + (max - min) * 0.15, (min + max) / 2, max - (max - min) * 0.15];
  const label = (key: string) => `${Number(key.slice(5, 7))}/${Number(key.slice(8, 10))}`;
  const digits = max - min < 5 ? 1 : 0;

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: HEIGHT }}>
      {width > 0 && (
        <Svg width={width} height={HEIGHT} accessibilityLabel={`${unit}の推移のグラフ`}>
          {ticks.map((t) => (
            <Line
              key={`g${t}`}
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(t)}
              y2={y(t)}
              stroke={colors.border}
              strokeWidth={1}
            />
          ))}
          {ticks.map((t) => (
            <SvgText key={`l${t}`} x={PAD.left - 6} y={y(t) + 4} fontSize={10} fill={colors.textDim} textAnchor="end">
              {t.toFixed(digits)}
            </SvgText>
          ))}
          {values.map((v, i) =>
            v == null ? null : <Circle key={dates[i]} cx={x(i)} cy={y(v)} r={2.5} fill={colors.textDim} />
          )}
          <Path d={d} stroke={color} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <SvgText x={PAD.left} y={HEIGHT - 6} fontSize={10} fill={colors.textDim} textAnchor="start">
            {label(dates[0])}
          </SvgText>
          <SvgText x={width - PAD.right} y={HEIGHT - 6} fontSize={10} fill={colors.textDim} textAnchor="end">
            {label(dates[n - 1])}
          </SvgText>
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { color: colors.textDim, fontSize: 12, paddingVertical: 24, textAlign: 'center' },
});
