import { BOOKS_URL } from './api.js';
import { lockedScrollPercent, refreshThemeFromInputs } from './settings.js';



declare var ePub: any;

let currentRendition: any = null;
let currentBookId: number | null = null;
let isApplyingSettings = false; // Flag to prevent saving during settings changes


function log(message: string, data: any) {
    const output = document.getElementById('output') as HTMLPreElement;
    const timestamp = new Date().toLocaleTimeString();
    output.innerText = `[${timestamp}] ${message}\n${JSON.stringify(data, null, 2)}\n\n` + output.innerText;
}

// --- EPUB LOGIC ---
export async function loadBook(id: number) {
    currentBookId = id;
    const token = localStorage.getItem('jwt_token');
    const url = `${BOOKS_URL}/${id}/download`;
    const container = document.getElementById("epub-container");
    console.log("Loading book " + id)

    refreshThemeFromInputs();

    try {
        log("Fetching book data...", id);

        const response = await fetch(url, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) {
            throw new Error(`Server responded with ${response.status}`);
        }

        const progressRes = await fetch(`http://localhost:8080/api/progress/${id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const progress = await progressRes.json();
        console.log("Progress:",progress);
        console.log("Progress:CFI:",progress.cfi);

        const arrayBuffer = await response.arrayBuffer();
        log("Data received, initializing reader...", "");

        let book;
        if (typeof ePub === 'function') {
            book = ePub(arrayBuffer);
        } else if ((window as any).ePub) {
            book = (window as any).ePub(arrayBuffer);
        } else {
            throw new Error("Epub.js library not found on the page.");
        }
        book.ready.then(() => {
            // 1024 is the characters per "location". 
            // Higher number = faster generation, lower = more precision.
            return book.locations.generate(1024); 
        }).then((locations: any) => {
            console.log("Locations generated!");
            // Now percentageFromCfi will work
        });
        await book.ready;

        currentRendition = book.renderTo("epub-viewer", {
            width: "100%",
            height: "100%",
            flow: "scrolled",
            manager: "default"
        });

        currentRendition.hooks.content.register((contents: any) => {
    // 1. Get the latest saved settings so the book loads with the user's preferences
            const saved = localStorage.getItem('reader_preferences');
            const prefs = saved ? JSON.parse(saved) : null;

            // 2. Use saved prefs or fall back to CSS variables
            const styles = getComputedStyle(document.documentElement);
            const bg = prefs?.bg || styles.getPropertyValue('--reader-bg');
            const text = prefs?.text || styles.getPropertyValue('--reader-text');
            const fSize = prefs?.fontSize || '16';
            const lHeight = prefs?.lineHeight || '1.5';
            const pSpacing = prefs?.paraSpacing || '1.0';

        // 3. Apply EVERYTHING in the initial hook
            contents.addStylesheetRules({
                "body": {
                    "background-color": `${bg} !important`,
                    "color": `${text} !important`,
                    "font-size": `${fSize}px !important`,
                    "line-height": `${lHeight} !important`,
                    "padding": "0 20px !important"
                },
                "p, span, div, h1, h2, h3": {
                    "color": `${text} !important`,
                    "margin-bottom": `${pSpacing}em !important`
                },
                // Include scrollbar here too so it's ready on load
                "::-webkit-scrollbar": { "width": "10px !important" },
                "::-webkit-scrollbar-track": { "background": `${bg} !important` },
                "::-webkit-scrollbar-thumb": { 
                    "background": `${text} !important`, 
                    "border": `2px solid ${bg} !important`,
                    "border-radius": "10px !important" 
                }
            });
        });

        (window as any).currentRendition = currentRendition; // Add this line

        await currentRendition.display(progress.cfi || undefined);
        log("Book displayed!", "");

        // Now restore scroll position after the book is fully displayed
        if (progress.scrollPos > 0) {
            const viewer = document.getElementById("epub-container");
            if (viewer) {
                // Use requestAnimationFrame multiple times to ensure rendering is complete
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                        viewer.scrollTop = progress.scrollPos;
                        console.log("Restored scrollPos:", progress.scrollPos);
                    });
                });
            }
        }

        if (lockedScrollPercent && lockedScrollPercent > 0 && container) {
            // Use requestAnimationFrame to wait for the browser to be ready
            const newScrollPos = container.scrollHeight * lockedScrollPercent;
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    container.scrollTop = newScrollPos;
                    console.log("SettingScrollPos:",newScrollPos);
                });
            });
        }

        startAutoSaveInterval(id);

    } catch (err) {
        log("Reader Error:", err);
        console.error(err);
    }
}

export function getCurrentRendition() {
    return currentRendition;
}

export function setCurrentRendition(rendition: any) {
    currentRendition = rendition;
}

export function getCurrentBookId() {
    return currentBookId;
}

let autoSaveTimer: any = null;

export async function saveCurrentProgress(bookId?: number) {
    const id = bookId || currentBookId;
    if (!id || !currentRendition) return;

    const book = currentRendition.book;
    const location = currentRendition.currentLocation();
    const container = document.getElementById("epub-container");
    const scrollPos = container ? container.scrollTop : 0;

    if (location && location.start) {
        const cfi = location.start.cfi;
        
        // Calculate progress via Epub.js Locations
        // This is the "Official" way to handle CFI -> Percent
        let percent = 0;
        if (book.locations && book.locations.length() > 0) {
            percent = book.locations.percentageFromCfi(cfi);
        }
        console.log("Save percent:",percent);

        const payload = {
            cfi: cfi,
            scrollPos: scrollPos,
            percent: percent // Values are 0.0 to 1.0
        };

        const token = localStorage.getItem('jwt_token');
        await fetch(`http://localhost:8080/api/progress/${id}`, {
            method: 'POST',
            headers: { 
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });
    }
}

function startAutoSaveInterval(bookId: number) {
    // Clear any existing timer if switching books
    if (autoSaveTimer) clearInterval(autoSaveTimer);

    // Save every 10 seconds
    autoSaveTimer = setInterval(() => {
        saveCurrentProgress(bookId);
    }, 10000);

    // Also save whenever the user changes chapters (relocated)
    currentRendition.on("relocated", (location: any) => {
        console.log("Chapter changed, saving...");
        saveCurrentProgress(bookId);
    });
}