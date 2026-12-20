import { useSyncExternalStore } from 'react';
import { getI18nState, subscribeI18n, setLanguagePreference, t } from './translator';

/** Estado del idioma para componentes React (se actualiza al cambiar de idioma). */
export function useLanguage() {
  const state = useSyncExternalStore(subscribeI18n, getI18nState, getI18nState);
  return { ...state, setLanguage: setLanguagePreference, t };
}
