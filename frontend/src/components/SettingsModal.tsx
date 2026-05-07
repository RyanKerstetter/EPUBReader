import React, { useState, useEffect } from 'react';
import { ReaderPreferences, getSavedPreferences, savePreferences, getDefaultPreferences } from '../lib/readerService';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLogout: () => void;
  onThemeChange?: (prefs: ReaderPreferences) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onLogout,
  onThemeChange
}) => {
  const [prefs, setPrefs] = useState<ReaderPreferences>(getSavedPreferences());

  useEffect(() => {
    if (isOpen) {
      setPrefs(getSavedPreferences());
      // Apply CSS variables immediately
      document.documentElement.style.setProperty('--reader-width', getSavedPreferences().width);
    }
  }, [isOpen]);

  const handlePreferencesChange = (newPrefs: Partial<ReaderPreferences>) => {
    const updated = { ...prefs, ...newPrefs };
    setPrefs(updated);
    savePreferences(updated);
    
    // Apply CSS variables immediately
    if (updated.width) {
      document.documentElement.style.setProperty('--reader-width', updated.width);
    }
    if (updated.readerBg) {
      const readerView = document.getElementById('reader-view');
      if (readerView) {
        readerView.style.backgroundColor = updated.readerBg;
      }
    }
    
    // Dispatch custom event for ReaderView to listen to
    window.dispatchEvent(new CustomEvent('theme-update', { detail: updated }));
    
    // Apply theme to EPUB content
    onThemeChange?.(updated);
  };

  if (!isOpen) return null;

  return (
    <div className="modal" style={{ backgroundColor: 'rgba(0, 0, 0, 0.8)' }}>
      <div className="modal-content" style={{ backgroundColor: '#1e1e1e', opacity: 1 }}>
        <div className="modal-header">
          <h3>Reader Settings</h3>
          <button className="close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <form>
          <div className="settings-group">
            <div className="color-settings">
              <div className="color-setting">
                <label>Text Color:</label>
                <input
                  type="color"
                  value={prefs.text}
                  onChange={(e) => handlePreferencesChange({ text: e.target.value })}
                />
              </div>
              <div className="color-setting">
                <label>Background:</label>
                <input
                  type="color"
                  value={prefs.bg}
                  onChange={(e) => handlePreferencesChange({ bg: e.target.value })}
                />
              </div>
              <div className="color-setting">
                <label>Reader BG:</label>
                <input
                  type="color"
                  value={prefs.readerBg}
                  onChange={(e) => handlePreferencesChange({ readerBg: e.target.value })}
                />
              </div>
            </div>

            <div className="settings-group">
              <label>
                Panel Width: <span id="width-val">{prefs.width}</span>
              </label>
              <input
                type="range"
                min="300"
                max="1000"
                value={parseInt(prefs.width)}
                onChange={(e) =>
                  handlePreferencesChange({ width: `${e.target.value}px` })
                }
              />
            </div>

            <div className="settings-group">
              <label>
                Font Size: <span id="font-size-val">{prefs.fontSize}px</span>
              </label>
              <input
                type="range"
                min="12"
                max="24"
                value={prefs.fontSize}
                onChange={(e) =>
                  handlePreferencesChange({ fontSize: e.target.value })
                }
              />
            </div>

            <div className="settings-group">
              <label>
                Line Height: <span id="line-height-val">{prefs.lineHeight}</span>
              </label>
              <input
                type="range"
                min="1.2"
                max="2.0"
                step="0.1"
                value={prefs.lineHeight}
                onChange={(e) =>
                  handlePreferencesChange({ lineHeight: e.target.value })
                }
              />
            </div>

            <div className="settings-group">
              <label>
                Paragraph Spacing: <span id="para-spacing-val">{prefs.paraSpacing}em</span>
              </label>
              <input
                type="range"
                min="0.5"
                max="3.0"
                step="0.1"
                value={prefs.paraSpacing}
                onChange={(e) =>
                  handlePreferencesChange({ paraSpacing: e.target.value })
                }
              />
            </div>
          </div>
        </form>

        <div className="settings-footer">
          <button className="logout-btn" onClick={onLogout}>
            Logout
          </button>
        </div>
      </div>
    </div>
  );
};
