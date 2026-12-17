import { Host, Switch } from '@expo/ui';
import { Switch as WebSwitch } from 'react-native';
import { colors } from './theme';

type Props = {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  accessibilityLabel: string;
};

export function Toggle({ accessibilityLabel, ...props }: Props) {
  if (process.env.EXPO_OS === 'web') {
    return (
      <WebSwitch
        style={{ width: 48, height: 30 }}
        thumbColor={colors.white}
        {...props}
        accessibilityLabel={accessibilityLabel}
        trackColor={{ true: colors.green, false: colors.line }}
      />
    );
  }
  return (
    <Host
      matchContents
      colorScheme="light"
      seedColor={colors.green}
      accessibilityLabel={accessibilityLabel}
    >
      <Switch {...props} testID={accessibilityLabel} />
    </Host>
  );
}
