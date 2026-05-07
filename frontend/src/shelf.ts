import { BOOKS_URL } from './api.js';
import { getCurrentRendition, saveCurrentProgress } from './reader.js';

let currentPath = "/"; // Global state for current folder navigation

// --- UPLOAD BOOK ---
let currentFolderId: number | null = null; 

export async function uploadBook() {
    const token = localStorage.getItem('jwt_token');
    const fileInput = document.getElementById('fileInput') as HTMLInputElement;
    const file = fileInput.files?.[0];

    if (!file || currentFolderId === null) {
        alert("Please select a file and ensure you are in a valid folder!");
        return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('folderId', currentFolderId.toString()); // Send the ID

    try {
        const response = await fetch(`${BOOKS_URL}/upload`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData
        });

        if (response.ok) {
            fileInput.value = "";
            fetchBooks(currentPath); // Refresh
        }
    } catch (err) {
        console.error("Upload failed", err);
    }
}

// --- FETCH BOOKS ---
export async function fetchBooks(path: string = "/") {
    const token = localStorage.getItem('jwt_token');
    const bookList = document.getElementById('book-list') as HTMLDivElement;
    const pathIndicator = document.querySelector('.path-indicator') as HTMLDivElement;
    
    currentPath = path;
    if (pathIndicator) pathIndicator.innerText = `📁 ${path}`;

    try {
        // We use your new /contents?path= endpoint
        const response = await fetch(`http://localhost:8080/api/folders/contents?path=${encodeURIComponent(path)}`, {
            method: 'GET',
            headers: { 
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json' 
            }
        });

        if (response.ok) {
            const data = await response.json(); 
            
            // --- SORTING LOGIC START ---
            // Sort folders by their last path component (the folder name)
            const sortedFolders = data.subfolders.sort((a: any, b: any) => {
                const nameA = a.path.split('/').pop().toLowerCase();
                const nameB = b.path.split('/').pop().toLowerCase();
                return nameA.localeCompare(nameB);
            });

            // Sort books by title
            const sortedBooks = data.books.sort((a: any, b: any) => {
                const titleA = (a.title || 'Untitled').toLowerCase();
                const titleB = (b.title || 'Untitled').toLowerCase();
                return titleA.localeCompare(titleB);
            });
            // --- SORTING LOGIC END ---

            currentFolderId = data.currentFolderId;
            renderShelf(sortedFolders, sortedBooks, bookList, data.currentFolderId, data.bookCount);
        } else {
            console.error("Failed to fetch folder contents");
        }
    } catch (err) {
        console.error("Error fetching shelf:", err);
    }
}

export function showShelf() {
    const authView = document.getElementById('auth-view') as HTMLDivElement;
    const shelfView = document.getElementById('shelf-view') as HTMLDivElement;
    const readerView = document.getElementById('reader-view') as HTMLDivElement;
    
    authView.classList.add('hidden');
    shelfView.classList.remove('hidden');
    readerView.classList.add('hidden');
    fetchBooks("/"); // Always start at root
}

export function closeReader() {
    const readerView = document.getElementById('reader-view') as HTMLDivElement;
    const shelfView = document.getElementById('shelf-view') as HTMLDivElement;
    const rendition = getCurrentRendition();
    
    readerView.classList.add('hidden');
    shelfView.classList.remove('hidden');
    if (rendition) {
        rendition.destroy();
    }
    saveCurrentProgress()
    fetchBooks(currentPath);
}


function renderShelf(folders: any[], books: any[], bookList: HTMLDivElement,currentFolderId: number, bookCount: number) {
    bookList.innerHTML = ""; 
    setupTrashZone();

    // 1. Back Button (Drop target to move books "up" a level)
    if (currentPath !== "/") {
        const backBtn = document.createElement('div');
        backBtn.className = "book-card folder-card back-card";
        backBtn.innerHTML = `<div>Go Back ↩</div>`;
        
        // Make back button a drop target
        setupFolderDropTarget(backBtn, "back"); 

        backBtn.onclick = () => {
            const parts = currentPath.split('/').filter(p => p);
            parts.pop();
            fetchBooks("/" + parts.join('/'));
        };
        bookList.appendChild(backBtn);
    }

    // 2. Render Subfolders (Drop targets)
    folders.forEach(folder => {
        const folderEl = document.createElement('div');
        folderEl.className = "book-card folder-card";
        
        // --- ADD THIS LINE ---
        folderEl.setAttribute('draggable', 'true'); 

        folderEl.innerHTML = `
            <div class="folder-icon">📂</div>
            <div class="book-title">${folder.path.split('/').pop()}</div>
        `;

        // --- ADD THIS DRAG START EVENT ---
        folderEl.ondragstart = (e) => {
            if (!folder.id) {
                console.error("Folder ID is missing!");
                return;
            }
            e.dataTransfer?.setData("type", "folder");
            e.dataTransfer?.setData("id", folder.id.toString());
            folderEl.classList.add('dragging');
        };

        folderEl.ondragend = () => folderEl.classList.remove('dragging');

        const titleEl = folderEl.querySelector('.book-title') as HTMLDivElement;
        titleEl.setAttribute('contenteditable', 'true');

        // Prevent the folder from opening when clicking the text to edit
        titleEl.onclick = (e) => e.stopPropagation();

        // Handle the rename when the user finishes typing (loses focus)
        titleEl.onblur = async () => {
            const newName = titleEl.innerText.trim();
            if (!newName || newName === folder.path.split('/').pop()) return;

            await renameFolder(folder.id, newName);
        };

        // Handle Enter key to save
        titleEl.onkeydown = (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                titleEl.blur(); 
            }
        };
        
        // Keep your existing drop target and click logic
        setupFolderDropTarget(folderEl, folder.id);
        folderEl.onclick = () => fetchBooks(folder.path);
        bookList.appendChild(folderEl);
    });

    // 3. Render Books (Draggable items)
    books.forEach(book => {
        const bookEl = document.createElement('div');
        bookEl.className = "book-card";

        
        bookEl.setAttribute('draggable', 'true'); // Enable dragging
        console.log(book.progress.percent)
        const rawPercent = book.progress?.percent || 0;
        const displayPercent = Math.round(rawPercent * 100);

        bookEl.innerHTML = `
            <div class="book-info">
                <div class="book-title">${book.title}</div>
                <div class="book-author">${book.author}</div>
                
                <div class="progress-container" style="background: #eee; height: 10px; border-radius: 5px; margin-top: 10px; overflow: hidden;">
                    <div class="progress-bar" style="width: ${displayPercent}%; height: 100%; background: #4CAF50; transition: width 0.3s;"></div>
                </div>
                <div style="font-size: 11px; text-align: right; color: #666;">${displayPercent}%</div>
            </div>
            <div class="book-actions">
                <button class="read-btn">Read</button>
            </div>
        `;

        const titleEl = bookEl.querySelector('.book-title') as HTMLDivElement;
        titleEl.setAttribute('contenteditable', 'true');

        // Prevent dragging or opening the book when clicking to edit the text
        titleEl.onclick = (e) => e.stopPropagation();

        // Handle the rename on blur (losing focus)
        titleEl.onblur = async () => {
            const newTitle = titleEl.innerText.trim();
            if (!newTitle || newTitle === book.title) return;

            await renameBook(book.id, newTitle);
        };

        // Save on Enter key
        titleEl.onkeydown = (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                titleEl.blur();
            }
        };

        // Drag Start Event
        bookEl.ondragstart = (e) => {
            e.dataTransfer?.setData("text/plain", book.id.toString());

            if (book.id === undefined || book.id === null) {
                console.error("Book ID is missing for:", book.title);
                return;
            }
            
            e.dataTransfer?.setData("type", "book");
            e.dataTransfer?.setData("id", book.id.toString());
            bookEl.classList.add('dragging');
        };

        bookEl.ondragend = () => bookEl.classList.remove('dragging');
        bookEl.onclick = () => (window as any).openBook(book.id);
        bookList.appendChild(bookEl);
    });

    const addFolderCard = document.createElement('div');
    addFolderCard.className = "book-card add-folder-card"; // Add custom style in CSS
    addFolderCard.innerHTML = `
        <div class="add-book-content">
            <div class="add-icon">📁+</div>
            <div class="add-text">New Folder</div>
        </div>
    `;
    addFolderCard.onclick = () => promptCreateFolder();
    bookList.appendChild(addFolderCard);

    // 4. Render "Add Book" card
    const addCard = document.createElement('label');
    addCard.setAttribute('for', 'fileInput');
    addCard.className = "book-card add-book-card";
    addCard.innerHTML = `
        <div class="add-book-content">
            <div class="add-icon">+</div>
            <div class="add-text">Add Book</div>
        </div>
    `;
    bookList.appendChild(addCard);
}

function setupFolderDropTarget(el: HTMLElement, targetFolderId: number | "back") {
    el.ondragover = (e) => {
        e.preventDefault();
        el.classList.add('drag-over');
    };

    el.ondragleave = () => el.classList.remove('drag-over');

    el.ondrop = async (e) => {
        e.preventDefault();
        el.classList.remove('drag-over');
        
        const id = e.dataTransfer?.getData("id");
        const type = e.dataTransfer?.getData("type"); // "book" or "folder"
        
        if (!id || !type) return;

        const numericId = parseInt(id);

        if (type === "book") {
            if (targetFolderId === "back") {
                moveBookToParent(numericId);
            } else {
                moveBookToFolder(numericId, targetFolderId);
            }
        } else if (type === "folder") {
            // Prevent dropping a folder into itself
            if (targetFolderId !== "back" && numericId === targetFolderId) {
                alert("You cannot move a folder into itself.");
                return;
            }

            if (targetFolderId === "back") {
                moveFolderToParent(numericId);
            } else {
                moveFolder(numericId, targetFolderId);
            }
        }
    };
}

// Add the moveFolder function
async function moveFolder(folderId: number, targetFolderId: number) {
    const token = localStorage.getItem('jwt_token');
    try {
        const response = await fetch(`http://localhost:8080/api/folders/${folderId}/move-to/${targetFolderId}`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) fetchBooks(currentPath);
    } catch (err) {
        console.error("Folder move failed", err);
    }
}

// Add logic for moving folder "up" a level
async function moveFolderToParent(folderId: number) {
    const parts = currentPath.split('/').filter(p => p);
    parts.pop(); // Go up one level
    const parentPath = "/" + parts.join('/');
    
    const token = localStorage.getItem('jwt_token');
    const folderRes = await fetch(`http://localhost:8080/api/folders/by-path?path=${encodeURIComponent(parentPath)}`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    const parentFolder = await folderRes.json();
    if (parentFolder.id) moveFolder(folderId, parentFolder.id);
}

async function moveBookToFolder(bookId: number, folderId: number) {
    const token = localStorage.getItem('jwt_token');
    try {
        const response = await fetch(`http://localhost:8080/api/folders/${folderId}/add-book/${bookId}`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) fetchBooks(currentPath);
    } catch (err) { console.error("Move failed", err); }
}

async function deleteBook(id: number) {
    const token = localStorage.getItem('jwt_token');
    try {
        const response = await fetch(`http://localhost:8080/api/books/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) fetchBooks(currentPath);
    } catch (err) {
        console.error("Failed to delete book", err);
    }
}

async function deleteFolder(id: number) {
    const token = localStorage.getItem('jwt_token');
    try {
        const response = await fetch(`http://localhost:8080/api/folders/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
            // If we deleted the current folder we were inside, go back
            const parts = currentPath.split('/').filter(p => p);
            parts.pop();
            fetchBooks("/" + parts.join('/'));
        }
    } catch (err) {
        console.error("Failed to delete folder", err);
    }
}

async function moveBookToParent(bookId: number) {
    // Logic to find parent path folder ID and move there
    const parts = currentPath.split('/').filter(p => p);
    parts.pop();
    const parentPath = "/" + parts.join('/');
    
    const token = localStorage.getItem('jwt_token');
    // First find the folder ID by the path
    const folderRes = await fetch(`http://localhost:8080/api/folders/by-path?path=${encodeURIComponent(parentPath)}`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    const folder = await folderRes.json();
    if (folder.id) moveBookToFolder(bookId, folder.id);
}

async function promptCreateFolder() {
    const folderName = prompt("Enter folder name:");
    if (!folderName) return;

    // Sanitize: ensure no slashes in the name itself
    const cleanName = folderName.replace(/\//g, '');
    
    // Construct the new path based on where we currently are
    // If currentPath is "/", result is "/NewFolder"
    // If currentPath is "/Fiction", result is "/Fiction/NewFolder"
    const newPath = currentPath === "/" 
        ? `/${cleanName}` 
        : `${currentPath}/${cleanName}`;

    const token = localStorage.getItem('jwt_token');

    try {
        const response = await fetch(`http://localhost:8080/api/folders/create`, {
            method: 'POST',
            headers: { 
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ path: newPath })
        });

        if (response.ok) {
            fetchBooks(currentPath); // Refresh the current view
        } else {
            const err = await response.text();
            alert("Error creating folder: " + err);
        }
    } catch (err) {
        console.error("Folder creation failed", err);
    }
}

function setupTrashZone() {
    const trash = document.getElementById('trash-zone');
    if (!trash) return;

    trash.ondragover = (e) => {
        e.preventDefault();
        trash.classList.add('drag-over');
    };

    trash.ondragleave = () => trash.classList.remove('drag-over');

    trash.ondrop = async (e) => {
        e.preventDefault();
        trash.classList.remove('drag-over');
        
        const type = e.dataTransfer?.getData("type");
        const id = e.dataTransfer?.getData("id");

        if (type === "folder") {
            if (confirm("Permanently delete this folder and all its contents?")) {
                await deleteFolder(parseInt(id!));
            }
        } else {
            // Logic for deleting books if you want that too
            if (confirm("Delete this book?")) {
                await deleteBook(parseInt(id!)); 
            }
        }
    };
}


async function renameFolder(folderId: number, newName: string) {
    const token = localStorage.getItem('jwt_token');
    try {
        const response = await fetch(`http://localhost:8080/api/folders/${folderId}/rename`, {
            method: 'POST',
            headers: { 
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ newName: newName })
        });

        if (response.ok) {
            // We refresh the view to ensure paths are updated globally
            fetchBooks(currentPath);
        } else {
            alert("Could not rename folder. It might already exist.");
            fetchBooks(currentPath); // Reset text
        }
    } catch (err) {
        console.error("Rename failed", err);
    }
}

async function renameBook(bookId: number, newTitle: string) {
    const token = localStorage.getItem('jwt_token');
    try {
        const response = await fetch(`http://localhost:8080/api/books/${bookId}/rename`, {
            method: 'POST',
            headers: { 
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ newTitle: newTitle })
        });

        if (!response.ok) {
            alert("Failed to rename book.");
            fetchBooks(currentPath); // Revert UI
        }
    } catch (err) {
        console.error("Rename failed", err);
    }
}