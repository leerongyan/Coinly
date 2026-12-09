import { Alert, Platform } from 'react-native';

export function showAlert(title: string, message?: string, onOk?: () => void): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const text = message ? `${title}\n\n${message}` : title;
    window.alert(text);
    onOk?.();
    return;
  }
  Alert.alert(title, message, onOk ? [{ text: '确定', onPress: onOk }] : undefined);
}

export function showConfirm(
  title: string,
  message: string,
  onConfirm: () => void | Promise<void>,
  confirmLabel = '确定',
): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    if (window.confirm(`${title}\n\n${message}`)) {
      Promise.resolve(onConfirm()).catch(() => {});
    }
    return;
  }
  Alert.alert(title, message, [
    { text: '取消', style: 'cancel' },
    {
      text: confirmLabel,
      style: 'destructive',
      onPress: () => {
        Promise.resolve(onConfirm()).catch(() => {});
      },
    },
  ]);
}
