import type { ReactNode } from 'react';
import { Pressable, Text } from 'react-native';
export const colors = {
  paper: '#FBF8F1',
  ink: '#201F1C',
  muted: '#6A675F',
  line: '#E5DFD4',
  red: '#CA3B22',
  green: '#245743',
  sage: '#E1EBDB',
  white: '#FFFFFF',
};
export const fonts = {
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  bold: 'DMSans_700Bold',
  black: 'DMSans_900Black',
  serif: 'Fraunces_700Bold',
  logo: 'Fraunces_900Black_Italic',
};
export function Button({
  label,
  onPress,
  disabled,
  tone = 'ink',
  icon,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'ink' | 'red' | 'soft' | 'green';
  icon?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: tone === 'soft' ? colors.sage : colors[tone],
        minHeight: 52,
        paddingVertical: 13,
        paddingHorizontal: 18,
        justifyContent: 'center',
        alignItems: 'center',
        flexDirection: 'row',
        gap: 8,
        borderRadius: 18,
        opacity: disabled ? 0.5 : pressed ? 0.82 : 1,
      })}
    >
      {icon}
      <Text
        style={{
          fontFamily: fonts.bold,
          color: tone === 'soft' ? colors.green : colors.white,
          fontSize: 16,
          flexShrink: 1,
          textAlign: 'center',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
