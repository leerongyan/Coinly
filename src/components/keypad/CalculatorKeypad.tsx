import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { hasPendingOperator } from '@/src/utils/calculator';

export function CalculatorKeypad({
  expression,
  onPressKey,
  onEqualOrDone,
  onSaveAndContinue,
  showContinueButton = true,
}: {
  expression: string;
  onPressKey: (key: string) => void;
  onEqualOrDone: () => void;
  onSaveAndContinue?: () => void;
  showContinueButton?: boolean;
}) {
  const { colors } = useAppTheme();
  const showEquals = hasPendingOperator(expression);

  const handlePress = (key: string) => {
    Haptics.selectionAsync().catch(() => {});
    onPressKey(key);
  };

  const renderKey = (label: string, keyVal: string, bg?: string, textColor?: string) => (
    <Pressable
      key={keyVal}
      onPress={() => handlePress(keyVal)}
      style={({ pressed }) => [
        styles.keyBtn,
        {
          backgroundColor: bg ?? colors.surface,
          borderColor: colors.cardBorder,
          opacity: pressed ? 0.72 : 1,
        },
      ]}
    >
      {keyVal === 'DEL' ? (
        <Ionicons name="backspace-outline" size={20} color={textColor ?? colors.text} />
      ) : (
        <Text style={[styles.keyText, { color: textColor ?? colors.text }]}>{label}</Text>
      )}
    </Pressable>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.surfaceAlt, borderTopColor: colors.divider }]}>
      <View style={styles.row}>
        {renderKey('7', '7')}
        {renderKey('8', '8')}
        {renderKey('9', '9')}
        {renderKey('退格', 'DEL', colors.surface)}
      </View>
      <View style={styles.row}>
        {renderKey('4', '4')}
        {renderKey('5', '5')}
        {renderKey('6', '6')}
        {renderKey('+', '+', colors.surface, colors.primary)}
      </View>
      <View style={styles.row}>
        {renderKey('1', '1')}
        {renderKey('2', '2')}
        {renderKey('3', '3')}
        {renderKey('-', '-', colors.surface, colors.primary)}
      </View>
      <View style={styles.row}>
        {renderKey('.', '.')}
        {renderKey('0', '0')}
        {showContinueButton && onSaveAndContinue ? (
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              onSaveAndContinue();
            }}
            style={({ pressed }) => [
              styles.keyBtn,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.cardBorder,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Text style={[styles.actionSmallText, { color: colors.primary }]}>再记</Text>
          </Pressable>
        ) : (
          renderKey('清零', 'AC', colors.surface)
        )}
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            onEqualOrDone();
          }}
          style={({ pressed }) => [
            styles.keyBtn,
            {
              backgroundColor: colors.primary,
              borderColor: colors.primary,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text style={[styles.doneText, { color: colors.primaryText }]}>
            {showEquals ? '=' : '完成'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  keyBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: {
    fontSize: 20,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  actionSmallText: {
    fontSize: 15,
    fontWeight: '700',
  },
  doneText: {
    fontSize: 17,
    fontWeight: '700',
  },
});
