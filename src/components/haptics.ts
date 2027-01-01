import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { useStore } from '../store';

export const tick = (kind: 'light' | 'done' = 'light') => {
  if (Platform.OS === 'web' || !useStore.getState().settings.haptics) return;
  if (kind === 'done') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  else void Haptics.selectionAsync();
};
