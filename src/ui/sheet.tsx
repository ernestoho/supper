import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Modal,
  Pressable,
  Text,
  View,
  StyleSheet,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from './theme';

export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          justifyContent: 'flex-end',
          alignItems: 'center',
          backgroundColor: '#211C1666',
        }}
      >
        <Pressable accessibilityLabel="Dismiss" onPress={close} style={StyleSheet.absoluteFill} />
        <View
          style={{
            width: '100%',
            maxWidth: 530,
            backgroundColor: colors.paper,
            padding: 24,
            paddingBottom: 28 + bottom,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            gap: 12,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 6,
            }}
          >
            <Text style={{ flex: 1, color: colors.ink, fontFamily: fonts.serif, fontSize: 26 }}>
              {title}
            </Text>
            <Pressable
              accessibilityLabel="Close"
              accessibilityRole="button"
              hitSlop={10}
              onPress={close}
            >
              <X color={colors.ink} />
            </Pressable>
          </View>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
