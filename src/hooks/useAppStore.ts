import { useContext } from 'react';
import { AppStoreContext } from '../store/AppStoreProvider';
import type { AppStoreContextValue } from '../store/AppStoreProvider';

export function useAppStore(): AppStoreContextValue {
  const context = useContext(AppStoreContext);
  if (!context) {
    throw new Error('useAppStore 必须在 AppStoreProvider 内使用');
  }
  return context;
}