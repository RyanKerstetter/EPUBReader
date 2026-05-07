import { getCurrentRendition} from './reader.js';

export let isDraggingSlider = false;
export let lockedScrollPercent = 0;

const SETTINGS_KEY = 'reader_preferences';
const settingsModal = document.getElementById('settings-modal') as HTMLDivElement;
const btnSettings = document.getElementById('btnSettings');
const btnCloseSettings = document.getElementById('close-settings');

// 1. Define Hard Defaults (Fallbacks if CSS variables are empty)
const defaultBg = '#ffffff';
const defaultText = '#000000';
const defaultReaderBg = '#0a0a0a';
const defaultWidth = '800px';
const defaultFontSize = '16';
const defaultLineHeight = '1.5';
const defaultParaSpacing = '1.0';

// 2. Helper to get all current input values at once
function getCurrentInputValues() {
    return {
        bg: (document.getElementById('bg-picker') as HTMLInputElement)?.value || defaultBg,
        text: (document.getElementById('text-picker') as HTMLInputElement)?.value || defaultText,
        readerBg: (document.getElementById('reader-bg-picker') as HTMLInputElement)?.value || defaultReaderBg,
        width: (document.getElementById('width-slider') as HTMLInputElement)?.value + 'px' || defaultWidth,
        fontSize: (document.getElementById('font-size-slider') as HTMLInputElement)?.value || defaultFontSize,
        lineHeight: (document.getElementById('line-height-slider') as HTMLInputElement)?.value || defaultLineHeight,
        paraSpacing: (document.getElementById('para-spacing-slider') as HTMLInputElement)?.value || defaultParaSpacing
    };
}

function getSavedSettings() {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved) return JSON.parse(saved);
    return {
        bg: defaultBg,
        text: defaultText,
        readerBg: defaultReaderBg,
        width: defaultWidth,
        fontSize: defaultFontSize,
        lineHeight: defaultLineHeight,
        paraSpacing: defaultParaSpacing
    };
}



export function refreshThemeFromInputs() {
    const container = document.getElementById("epub-container");
    
    // Only capture the percentage at the VERY START of the move
    // if we haven't locked it yet.
    if (!isDraggingSlider && container && container.scrollHeight > 0) {
        
        lockedScrollPercent = container.scrollTop / container.scrollHeight;
        console.log("scroll:",lockedScrollPercent)
        isDraggingSlider = true;
    }

    const vals = getCurrentInputValues();
    applyTheme(vals.bg, vals.text, vals.readerBg, vals.width, vals.fontSize, vals.lineHeight, vals.paraSpacing, lockedScrollPercent);
}

export function applyTheme(bg: string, text: string, readerBg?: string, width?: string, fontSize?: string, lineHeight?: string, paraSpacing?: string,manualPercent?: number) {
    // Update CSS Variables for the main UI
    document.documentElement.style.setProperty('--reader-bg', bg);
    document.documentElement.style.setProperty('--reader-text', text);
    
    if (readerBg) {
        const readerView = document.getElementById('reader-view');
        if (readerView) readerView.style.backgroundColor = readerBg;
    }
    
    if (width) {
        document.documentElement.style.setProperty('--reader-width', width);
    }

    // Update UI Labels/Displays
    if (width) document.getElementById('width-val')!.innerText = width;
    if (fontSize) document.getElementById('font-size-val')!.innerText = fontSize + 'px';
    if (lineHeight) document.getElementById('line-height-val')!.innerText = lineHeight;
    if (paraSpacing) document.getElementById('para-spacing-val')!.innerText = paraSpacing + 'em';

    // Save to LocalStorage
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ 
        bg, text, readerBg, width, fontSize, lineHeight, paraSpacing 
    }));

    // Apply to current ePub iframe
    const rendition = getCurrentRendition();
    const container = document.getElementById("epub-container"); // Use your viewer's ID
    
    if (rendition) {
        // Resize first if width changed
        if (width) rendition.resize("100%", "100%");

        rendition.getContents().forEach((content: any) => {
            content.addStylesheetRules({
                "body": { 
                    "background-color": `${bg} !important`, 
                    "color": `${text} !important`,
                    "font-size": `${fontSize}px !important`,
                    "line-height": `${lineHeight} !important`
                },
                "p, span, div, h1, h2, h3": { 
                    "color": `${text} !important`,
                    "margin-bottom": `${paraSpacing}em !important`
                },
                "::-webkit-scrollbar": { "width": "10px !important" },
                "::-webkit-scrollbar-track": { "background": `${bg} !important` },
                "::-webkit-scrollbar-thumb": { 
                    "background": `${text} !important`, 
                    "border": `2px solid ${bg} !important`,
                    "border-radius": "10px !important",
                    "opacity": "0.5"
                }
            });
        });

        // Restore scroll AFTER resize and styles are applied
        if (manualPercent && manualPercent > 0 && container) {
            // Use nested requestAnimationFrame to wait for layout to settle
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    const newScrollPos = container.scrollHeight * manualPercent;
                    container.scrollTop = newScrollPos;
                    console.log("SettingScrollPos:",newScrollPos, "from percent:", manualPercent);
                });
            });
        }
    }
}

// 3. Initialization Logic
const initial = getSavedSettings();

// Sync Input Elements with Saved State
(document.getElementById('bg-picker') as HTMLInputElement).value = initial.bg;
(document.getElementById('text-picker') as HTMLInputElement).value = initial.text;
(document.getElementById('reader-bg-picker') as HTMLInputElement).value = initial.readerBg;
(document.getElementById('width-slider') as HTMLInputElement).value = initial.width.replace('px', '');
(document.getElementById('font-size-slider') as HTMLInputElement).value = initial.fontSize;
(document.getElementById('line-height-slider') as HTMLInputElement).value = initial.lineHeight;
(document.getElementById('para-spacing-slider') as HTMLInputElement).value = initial.paraSpacing;

// 4. Unified Event Listeners
const inputs = [
    'bg-picker', 'text-picker', 'reader-bg-picker', 
    'width-slider', 'font-size-slider', 'line-height-slider', 'para-spacing-slider'
];

inputs.forEach(id => {
    const el = document.getElementById(id);
    el?.addEventListener('input', refreshThemeFromInputs);
    
    // When they stop moving the slider, reset the drag state
    // but keep lockedScrollPercent for the final restoration
    el?.addEventListener('change', () => {
        isDraggingSlider = false;
        // Wait a moment then reset lockedScrollPercent for next adjustment
        setTimeout(() => {
            lockedScrollPercent = 0;
        }, 500);
    });
});

// Modal Logic
btnSettings?.addEventListener('click', () => settingsModal.classList.remove('hidden'));
btnCloseSettings?.addEventListener('click', () => settingsModal.classList.add('hidden'));
window.addEventListener('click', (e) => { if (e.target === settingsModal) settingsModal.classList.add('hidden'); });

// Prevent form submission
document.getElementById('settings-form')?.addEventListener('submit', (e) => e.preventDefault());

// Global access for presets
(window as any).applyTheme = applyTheme;