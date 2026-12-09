import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { useAppTheme } from '@/src/components/common/ThemeProvider';

export interface BarDatum {
  label: string;
  valueCents: number;
}

export function TrendBarChart({
  data,
  barColor,
  width = 320,
  height = 140,
}: {
  data: BarDatum[];
  barColor: string;
  width?: number;
  height?: number;
}) {
  const { colors } = useAppTheme();
  if (data.length === 0) return null;

  const maxVal = Math.max(100, ...data.map((d) => d.valueCents));
  const chartHeight = height - 28;
  const barSlot = width / data.length;
  const barWidth = Math.min(20, Math.max(6, barSlot * 0.56));

  return (
    <View style={styles.wrap}>
      <Svg width={width} height={height}>
        {data.map((item, idx) => {
          const ratio = item.valueCents / maxVal;
          const barH = item.valueCents > 0 ? Math.max(4, ratio * (chartHeight - 10)) : 2;
          const x = idx * barSlot + (barSlot - barWidth) / 2;
          const y = chartHeight - barH;
          const showLabel = data.length <= 12 || idx % Math.ceil(data.length / 6) === 0;

          return (
            <React.Fragment key={`${item.label}_${idx}`}>
              <Rect
                x={x}
                y={y}
                width={barWidth}
                height={barH}
                rx={barWidth / 2}
                fill={item.valueCents > 0 ? barColor : colors.surfaceAlt}
              />
              {showLabel ? (
                <SvgText
                  x={idx * barSlot + barSlot / 2}
                  y={height - 6}
                  fontSize="10"
                  fill={colors.textMuted}
                  textAnchor="middle"
                >
                  {item.label}
                </SvgText>
              ) : null}
            </React.Fragment>
          );
        })}
      </Svg>
      <Text style={[styles.hint, { color: colors.textMuted }]}>趋势柱状图（单位：元）</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
  },
  hint: {
    fontSize: 11,
    marginTop: 2,
  },
});
