import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { formatCents } from '@/src/utils/currency';

export interface DonutSlice {
  id: string;
  label: string;
  valueCents: number;
  color: string;
}

export function DonutChart({
  slices,
  centerLabel,
  totalCents,
  size = 180,
  strokeWidth = 26,
  hidden = false,
}: {
  slices: DonutSlice[];
  centerLabel: string;
  totalCents: number;
  size?: number;
  strokeWidth?: number;
  hidden?: boolean;
}) {
  const { colors } = useAppTheme();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  const positiveSlices = slices.filter((s) => s.valueCents > 0);
  const sum = positiveSlices.reduce((acc, s) => acc + s.valueCents, 0);

  let cumulativeOffset = 0;

  return (
    <View style={styles.wrap}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size}>
          <G rotation="-90" origin={`${center}, ${center}`}>
            <Circle
              cx={center}
              cy={center}
              r={radius}
              stroke={colors.surfaceAlt}
              strokeWidth={strokeWidth}
              fill="none"
            />
            {sum > 0 &&
              positiveSlices.map((slice) => {
                const frac = slice.valueCents / sum;
                const dashLen = Math.max(2, frac * circumference - (positiveSlices.length > 1 ? 2 : 0));
                const dashOffset = -cumulativeOffset;
                cumulativeOffset += frac * circumference;

                return (
                  <Circle
                    key={slice.id}
                    cx={center}
                    cy={center}
                    r={radius}
                    stroke={slice.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${dashLen} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="butt"
                    fill="none"
                  />
                );
              })}
          </G>
        </Svg>
        <View style={styles.centerOverlay}>
          <Text style={[styles.centerSub, { color: colors.textSecondary }]}>{centerLabel}</Text>
          <Text
            style={[styles.centerAmount, { color: colors.text }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatCents(totalCents, { hidden })}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  centerOverlay: {
    position: 'absolute',
    width: '62%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerSub: {
    fontSize: 12,
    fontWeight: '500',
  },
  centerAmount: {
    fontSize: 17,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
});
