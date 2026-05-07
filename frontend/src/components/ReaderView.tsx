import React, { useState, useEffect, useRef } from 'react';
import {
  downloadBook,
  getBookProgress,
  saveBookProgress,
  getSavedPreferences,
  ReaderPreferences
} from '../lib/readerService';

interface ReaderViewProps {
  bookId: number;
  onBackClick: () => void;
  onSettingsOpen: () => void;
  onThemeChange?: (prefs: ReaderPreferences) => void;
}

declare var ePub: any;

export const ReaderView: React.FC<ReaderViewProps> = ({ bookId, onBackClick, onSettingsOpen, onThemeChange }) => {
  const [loading, setLoading] = useState(true);
  const viewerRef = useRef<HTMLDivElement>(null);
  const currentRenditionRef = useRef<any>(null);
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadBook(bookId);
    
    // Create a custom event listener for theme changes
    const handleThemeUpdate = (event: any) => {
      const prefs = event.detail;
      applyThemeToCurrentEpub(prefs);
    };
    
    window.addEventListener('theme-update', handleThemeUpdate);
    
    return () => {
      window.removeEventListener('theme-update', handleThemeUpdate);
      if (autoSaveTimerRef.current) {
        clearInterval(autoSaveTimerRef.current);
      }
    };
  }, [bookId]);

  const loadBook = async () => {
    if (!viewerRef.current) return;
    setLoading(true);

    try {
      // Download the book
      const arrayBuffer = await downloadBook(bookId);

      // Get the saved progress
      const progress = await getBookProgress(bookId);

      // Initialize epub.js
      let book;
      if (typeof ePub === 'function') {
        book = ePub(arrayBuffer);
      } else if ((window as any).ePub) {
        book = (window as any).ePub(arrayBuffer);
      } else {
        throw new Error('Epub.js library not found');
      }

      // Generate locations
      await book.ready;
      book.locations.generate(1024);

      // Get preferences
      const prefs = getSavedPreferences();

      // Render the book
      const rendition = book.renderTo('epub-viewer', {
        width: '100%',
        height: '100%',
        flow: 'scrolled',
        manager: 'default'
      });

      // Apply theme on content load
      rendition.hooks.content.register((contents: any) => {
        applyThemeToContents(contents, prefs);
      });

      currentRenditionRef.current = rendition;

      // Display the book at saved position
      await rendition.display(progress.cfi || undefined);

      // Restore scroll position
      if (progress.scrollPos > 0 && viewerRef.current) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const container = viewerRef.current;
            if (container) container.scrollTop = progress.scrollPos;
          });
        });
      }

      // Setup auto-save
      startAutoSave(bookId, rendition);

      setLoading(false);
    } catch (err) {
      console.error('Failed to load book:', err);
      setLoading(false);
    }
  };

  const applyThemeToContents = (contents: any, prefs: ReaderPreferences) => {
    contents.addStylesheetRules({
      body: {
        'background-color': `${prefs.bg} !important`,
        color: `${prefs.text} !important`,
        'font-size': `${prefs.fontSize}px !important`,
        'line-height': `${prefs.lineHeight} !important`,
        padding: '0 20px !important'
      },
      'p, span, div, h1, h2, h3': {
        color: `${prefs.text} !important`,
        'margin-bottom': `${prefs.paraSpacing}em !important`
      },
      '::-webkit-scrollbar': { width: '10px !important' },
      '::-webkit-scrollbar-track': { background: `${prefs.bg} !important` },
      '::-webkit-scrollbar-thumb': {
        background: `${prefs.text} !important`,
        border: `2px solid ${prefs.bg} !important`,
        'border-radius': '10px !important'
      }
    });
  };

  const applyThemeToCurrentEpub = (prefs: ReaderPreferences) => {
    if (!currentRenditionRef.current) return;
    
    try {
      const rendition = currentRenditionRef.current;
      const contents = rendition.getContents();
      
      // Apply to all currently displayed content
      if (contents && contents.length > 0) {
        contents.forEach((content: any) => {
          applyThemeToContents(content, prefs);
        });
      }
    } catch (err) {
      console.warn('Could not apply theme to current EPUB:', err);
    }
  };

  // Update CSS variables when theme is requested
  useEffect(() => {
    if (onThemeChange) {
      // Override the default onThemeChange to apply to current EPUB
      const wrappedCallback = (prefs: ReaderPreferences) => {
        applyThemeToCurrentEpub(prefs);
      };
      // This doesn't actually override, just making sure we call our local version
      // The real callback is set up in App.tsx
    }
  }, [onThemeChange]);

  const startAutoSave = (id: number, rendition: any) => {
    if (autoSaveTimerRef.current) {
      clearInterval(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setInterval(() => {
      saveProgress(id, rendition);
    }, 10000);

    rendition.on('relocated', () => {
      console.log('Chapter changed, saving...');
      saveProgress(id, rendition);
    });
  };

  const saveProgress = async (id: number, rendition: any) => {
    const location = rendition.currentLocation();
    const container = viewerRef.current;
    const scrollPos = container ? container.scrollTop : 0;

    if (location?.start) {
      const cfi = location.start.cfi;
      const book = rendition.book;
      let percent = 0;
      if (book.locations && book.locations.length() > 0) {
        percent = book.locations.percentageFromCfi(cfi);
      }

      try {
        await saveBookProgress(id, { cfi, scrollPos, percent });
      } catch (err) {
        console.error('Failed to save progress:', err);
      }
    }
  };

  const handleNext = () => {
    if (currentRenditionRef.current) {
      currentRenditionRef.current.next();
    }
  };

  const handlePrev = () => {
    if (currentRenditionRef.current) {
      currentRenditionRef.current.prev();
    }
  };

  const handleBack = async () => {
    if (currentRenditionRef.current) {
      await saveProgress(bookId, currentRenditionRef.current);
      currentRenditionRef.current.destroy();
    }
    if (autoSaveTimerRef.current) {
      clearInterval(autoSaveTimerRef.current);
    }
    onBackClick();
  };

  if (loading) {
    return (
      <div id="reader-view" style={{ position: 'relative' }}>
        <button
          id="btnBackToShelf"
          className="floating-back-btn"
          onClick={handleBack}
        >
          ← Back to Shelf
        </button>
        <div
          id="epub-container"
          ref={viewerRef}
          style={{ position: 'relative', width: 'var(--reader-width)', height: '100%' }}
        >
          <div
            id="epub-viewer"
            style={{ width: '100%', height: '100%' }}
          ></div>
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              zIndex: 10
            }}
          >
            Loading...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="reader-view">
      <button
        id="btnBackToShelf"
        className="floating-back-btn"
        onClick={handleBack}
      >
        ← Back to Shelf
      </button>
      <div
        id="epub-container"
        ref={viewerRef}
        style={{ position: 'relative', width: 'var(--reader-width)', height: '100%' }}
      >
        <div id="epub-viewer"></div>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', margin: '10px' }}>
          <button onClick={handlePrev}>← Previous</button>
          <button onClick={handleNext}>Next →</button>
        </div>
      </div>
    </div>
  );
};
