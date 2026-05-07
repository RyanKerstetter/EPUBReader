import { register, login, initGoogleSignIn } from './auth.js';
import { uploadBook } from './shelf.js';
import { loadBook, getCurrentRendition, saveCurrentProgress, getCurrentBookId } from './reader.js';
import { showShelf, closeReader } from './shelf.js';
import './settings.js';

// --- NAVIGATION ---
export function showAuth() {
    const authView = document.getElementById('auth-view') as HTMLDivElement;
    const readerView = document.getElementById('reader-view') as HTMLDivElement;
    const shelfView = document.getElementById('shelf-view') as HTMLDivElement;
    
    localStorage.removeItem('jwt_token');
    authView.classList.remove('hidden');
    readerView.classList.add('hidden');
    shelfView.classList.add('hidden');
    initGoogleSignIn();
}

export function showReader(bookId: number) {
    const shelfView = document.getElementById('shelf-view') as HTMLDivElement;
    const readerView = document.getElementById('reader-view') as HTMLDivElement;
    const epubViewer = document.getElementById('epub-viewer') as HTMLDivElement;
    
    shelfView.classList.add('hidden');
    readerView.classList.remove('hidden');
    
    epubViewer.innerHTML = ""; 
    
    setTimeout(() => {
        loadBook(bookId);
    }, 100);
}

// Global hook for onclick handlers
(window as any).openBook = (id: number) => showReader(id);

// --- EVENT LISTENERS ---
document.getElementById('auth-form')?.addEventListener('submit', (e) => e.preventDefault());
document.getElementById('btnRegister')?.addEventListener('click', register);
document.getElementById('btnLogin')?.addEventListener('click', login);
document.getElementById('btnLogout')?.addEventListener('click', showAuth);
document.getElementById('btnLogoutSettings')?.addEventListener('click', () => {
    document.getElementById('settings-modal')?.classList.add('hidden');
    showAuth();
});
document.getElementById('btnUpload')?.addEventListener('click', uploadBook);
document.getElementById('fileInput')?.addEventListener('change', uploadBook);
document.getElementById('btnBackToShelf')?.addEventListener('click', async () => {
    await saveCurrentProgress();
    closeReader();
});

document.getElementById('btnPrev')?.addEventListener('click', () => {
    const rendition = getCurrentRendition();
    if (rendition) rendition.prev();
});
document.getElementById('btnNext')?.addEventListener('click', () => {
    const rendition = getCurrentRendition();
    if (rendition) rendition.next();
});
document.getElementById('btnCloseReader')?.addEventListener('click', closeReader);

// Check if already logged in on page load
window.addEventListener('DOMContentLoaded', () => {
    if (localStorage.getItem('jwt_token')) {
        fetchCurrentUser();
    } else {
        showAuth();
    }
});

window.addEventListener('load', () => {
    console.log("Checking for libraries...");
    console.log("JSZip defined?", typeof (window as any).JSZip !== 'undefined');
    console.log("ePub defined?", typeof (window as any).ePub !== 'undefined');
});

async function fetchCurrentUser() {
    const token = localStorage.getItem('jwt_token');
    if (!token) return;
    console.log(token)
    try {
        const response = await fetch('http://localhost:8080/api/users/me', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });


        if (response.ok) {
            const user = await response.json();
            console.log(user)
            // Update the header span
            const nameDisplay = document.getElementById('display-username');
            if (nameDisplay) {
                nameDisplay.innerText = user.username; 
            }
            // Show the shelf now that we know the user is valid
            showShelf();
        } else {
            // Token is likely expired or invalid
            console.error("Session invalid");
            showAuth();
        }
    } catch (err) {
        console.error("Failed to fetch user:", err);
        showAuth();
    }
}
