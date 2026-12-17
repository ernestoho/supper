import type { ReactNode } from 'react';
import {
  Modal,
  ScrollView,
  Pressable,
  Text,
  View,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { BottomSheet, RNHostView } from '@expo/ui';
import { X } from 'lucide-react-native';
import { colors, fonts, hit } from './theme';

type Props = { title: string; close: () => void; children: ReactNode };

export function Sheet({ title, close, children }: Props) {
  const { height } = useWindowDimensions();
  const content = (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      showsVerticalScrollIndicator={false}
      style={{ flexGrow: 0, maxHeight: height * 0.86 }}
      contentContainerStyle={styles.body}
    >
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Pressable
          accessibilityLabel="Close"
          accessibilityRole="button"
          onPress={close}
          style={hit}
        >
          <View style={styles.close}>
            <X size={18} color={colors.ink} strokeWidth={2.5} />
          </View>
        </Pressable>
      </View>
      {children}
    </ScrollView>
  );
  if (process.env.EXPO_OS !== 'web') {
    return (
      <BottomSheet isPresented onDismiss={close} contentPadding={0} containerColor={colors.surface}>
        <RNHostView matchContents={{ vertical: true }}>
          <View collapsable={false}>{content}</View>
        </RNHostView>
      </BottomSheet>
    );
  }
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <Pressable accessibilityLabel="Dismiss" onPress={close} style={StyleSheet.absoluteFill} />
        <View style={styles.panel}>
          <View style={styles.handle} />
          {content}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    backgroundColor: colors.shade,
  },
  panel: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingBottom: 8,
  },
  handle: {
    width: 38,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.line,
    alignSelf: 'center',
    marginTop: 8,
  },
  body: { paddingHorizontal: 22, paddingTop: 18, paddingBottom: 22, gap: 16 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12, marginRight: -6 },
  title: { flex: 1, color: colors.ink, fontFamily: fonts.black, fontSize: 26, letterSpacing: -1 },
  close: {
    backgroundColor: colors.soft,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
