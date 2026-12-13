import { useCallback, useState } from 'react';
import { applyDarkMode, getStoredDarkMode } from '../utils/appExperience';

/**
 * Manages persisted dark-mode preference and syncs the document root class.
 */
export function useDarkMode(): {
  darkMode: boolean;
  toggleDarkMode: () => void;
} {
  const [darkMode, setDarkMode] = useState<boolean>(() => getStoredDarkMode());

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      applyDarkMode(next);
      return next;
    });
  }, []);

  return { darkMode, toggleDarkMode };
}
