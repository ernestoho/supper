import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';

export const colors = {
  paper: '#F5F5F3',
  surface: '#FFFFFF',
  soft: '#F2F2EF',
  ink: '#191917',
  muted: '#686863',
  line: '#E7E7E3',
  red: '#D6341D',
  tint: '#FFEEE9',
  green: '#146847',
  sage: '#E5F4EC',
  white: '#FFFFFF',
  cream: '#FFF4D9',
  shade: '#19191766',
  glass: '#FFFFFFF5',
  avatars: ['#FFD5BD', '#D4EDE2', '#FFE7A3', '#D8E6FC', '#E5DBFA', '#FFD5DF'],
};

export const fonts = {
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  bold: 'DMSans_700Bold',
  black: 'DMSans_900Black',
  serif: 'Fraunces_700Bold',
  logo: 'Fraunces_900Black_Italic',
};
export const shadows = {
  control: '0 1px 3px #211F1912, 0 4px 12px #211F191A',
  paper: '0 1px 3px #211F1908, 0 2px 10px #211F1904',
  action: '0 6px 18px #1A0B0826',
};
export const hit: ViewStyle = {
  minHeight: 44,
  minWidth: 44,
  alignItems: 'center',
  justifyContent: 'center',
};

export function feedback(kind: 'select' | 'add' = 'select') {
  if (process.env.EXPO_OS === 'web') return;
  void (
    kind === 'add'
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      : Haptics.selectionAsync()
  ).catch(() => {});
}

export function Button({
  label,
  onPress,
  disabled,
  tone = 'ink',
  icon,
  detail,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'ink' | 'red' | 'soft' | 'green';
  icon?: ReactNode;
  detail?: string;
}) {
  const soft = tone === 'soft';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityValue={detail ? { text: detail } : undefined}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        feedback();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: soft ? colors.soft : colors[tone] },
        detail && { justifyContent: 'space-between' },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {icon}
      <Text
        style={[
          styles.label,
          (soft || disabled) && { color: disabled ? colors.muted : colors.ink },
        ]}
      >
        {label}
      </Text>
      {detail ? (
        <Text style={[styles.label, styles.number, disabled && { color: colors.muted }]}>
          {detail}
        </Text>
      ) : null}
    </Pressable>
  );
}
const styles = StyleSheet.create({
  button: {
    minHeight: 54,
    paddingVertical: 14,
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    borderRadius: 32,
  },
  disabled: { backgroundColor: colors.line },
  pressed: { opacity: 0.84, transform: [{ scale: 0.985 }] },
  label: {
    fontFamily: fonts.bold,
    color: colors.white,
    fontSize: 17,
    letterSpacing: -0.35,
    flexShrink: 1,
    textAlign: 'center',
  },
  number: { fontVariant: ['tabular-nums'], flexShrink: 0 },
});
