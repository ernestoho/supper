import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors as c } from '../../ui/theme';
import { s } from './common';

// keep the decision and price in reach. short panes need a single scroll surface.
export function Checkout({
  page,
  children,
  actions,
}: {
  page: boolean;
  children: ReactNode;
  actions: ReactNode;
}) {
  const { bottom } = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const fixed = height > 560 && fontScale < 1.4;
  const footer = (
    <View style={styles.footer}>
      {actions}
      <Text style={[s.hint, styles.note]}>Test order · No payment collected</Text>
    </View>
  );
  if (!page)
    return (
      <>
        {children}
        {footer}
      </>
    );
  return (
    <>
      <ScrollView
        contentContainerStyle={{ paddingBottom: fixed ? 6 : bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.block}>
          {children}
          {!fixed ? footer : null}
        </View>
      </ScrollView>
      {fixed ? (
        <View style={[styles.dock, { paddingBottom: Math.max(bottom, 12) }]}>
          <View style={styles.inner}>{footer}</View>
        </View>
      ) : null}
    </>
  );
}
const styles = StyleSheet.create({
  footer: { gap: 9 },
  note: { fontSize: 13, lineHeight: 16, textAlign: 'center' },
  dock: {
    backgroundColor: c.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: c.line,
    paddingTop: 13,
    paddingHorizontal: 18,
  },
  inner: { width: '100%', alignSelf: 'center', maxWidth: 588 },
});
