import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { LlmConfig } from '../utils/llmApi';
import {
  clearLlmConfig,
  createDefaultLlmConfig,
  isLlmConfigured,
  loadLlmConfig,
  saveLlmConfig,
} from '../utils/llmApi';

interface ApiSettingsContextValue {
  config: LlmConfig;
  isConfigured: boolean;
  saveConfig: (config: LlmConfig) => boolean;
  clearConfig: () => void;
}

const ApiSettingsContext = createContext<ApiSettingsContextValue | null>(null);

export function ApiSettingsProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<LlmConfig>(() => loadLlmConfig());

  const saveConfig = useCallback((next: LlmConfig) => {
    const persisted = saveLlmConfig(next);
    setConfig(next);
    return persisted;
  }, []);

  const clearConfig = useCallback(() => {
    clearLlmConfig();
    setConfig(createDefaultLlmConfig());
  }, []);

  const value = useMemo<ApiSettingsContextValue>(
    () => ({
      config,
      isConfigured: isLlmConfigured(config),
      saveConfig,
      clearConfig,
    }),
    [clearConfig, config, saveConfig],
  );

  return (
    <ApiSettingsContext.Provider value={value}>{children}</ApiSettingsContext.Provider>
  );
}

export function useApiSettings(): ApiSettingsContextValue {
  const context = useContext(ApiSettingsContext);
  if (context === null) {
    throw new Error('useApiSettings 必须在 ApiSettingsProvider 内使用');
  }
  return context;
}