import React, { useState, useEffect, useRef } from 'react';
import {
  fetchFolderContents,
  FolderContents,
  Book,
  Folder,
  uploadBook,
  renameBook,
  deleteBook,
  renameFolder,
  deleteFolder,
  moveBookToFolder,
  moveFolder,
  getFolderByPath,
  createFolder
} from '../lib/shelfService';

interface ShelfViewProps {
  onBookOpen: (bookId: number) => void;
  onSettingsOpen: () => void;
}

export const ShelfView: React.FC<ShelfViewProps> = ({ onBookOpen, onSettingsOpen }) => {
  const [path, setPath] = useState('/');
  const [contents, setContents] = useState<FolderContents | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentFolderId, setCurrentFolderId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderTitleRefs = useRef<{ [key: number]: HTMLDivElement | null }>({});
  const bookTitleRefs = useRef<{ [key: number]: HTMLDivElement | null }>({});

  useEffect(() => {
    loadFolder(path);
  }, [path]);

  const loadFolder = async (folderPath: string) => {
    setLoading(true);
    try {
      const data = await fetchFolderContents(folderPath);
      setContents(data);
      setCurrentFolderId(data.currentFolderId);
    } catch (err) {
      console.error('Failed to load folder:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleGoBack = () => {
    const parts = path.split('/').filter((p) => p);
    parts.pop();
    setPath('/' + parts.join('/'));
  };

  const handleFolderClick = (folder: Folder) => {
    setPath(folder.path);
  };

  const handleBookClick = (bookId: number) => {
    onBookOpen(bookId);
  };

  const handleUploadBook = async () => {
    const file = fileInputRef.current?.files?.[0];
    if (!file || currentFolderId === null) {
      alert('Please select a file and ensure you are in a valid folder!');
      return;
    }

    try {
      const success = await uploadBook(file, currentFolderId);
      if (success) {
        if (fileInputRef.current) fileInputRef.current.value = '';
        loadFolder(path);
      }
    } catch (err) {
      console.error('Upload failed:', err);
    }
  };

  const handleRenameBook = async (bookId: number, titleRef: HTMLDivElement | null) => {
    if (!titleRef) return;
    const newTitle = titleRef.innerText.trim();
    const originalBook = contents?.books.find((b) => b.id === bookId);
    if (!newTitle || newTitle === originalBook?.title) {
      if (originalBook) titleRef.innerText = originalBook.title;
      return;
    }
    try {
      await renameBook(bookId, newTitle);
      loadFolder(path);
    } catch (err) {
      console.error('Rename failed:', err);
      if (originalBook) titleRef.innerText = originalBook.title;
    }
  };

  const handleRenameFolder = async (folderId: number, titleRef: HTMLDivElement | null) => {
    if (!titleRef) return;
    const newName = titleRef.innerText.trim();
    const originalFolder = contents?.subfolders.find((f) => f.id === folderId);
    if (!newName || newName === originalFolder?.path.split('/').pop()) {
      if (originalFolder) titleRef.innerText = originalFolder.path.split('/').pop() || '';
      return;
    }
    try {
      await renameFolder(folderId, newName);
      loadFolder(path);
    } catch (err) {
      console.error('Rename failed:', err);
      if (originalFolder) titleRef.innerText = originalFolder.path.split('/').pop() || '';
    }
  };

  const handleDeleteFolder = async (folderId: number) => {
    try {
      await deleteFolder(folderId);
      const parts = path.split('/').filter((p) => p);
      parts.pop();
      setPath('/' + parts.join('/'));
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  const handleCreateFolder = async () => {
    const folderName = prompt('Enter folder name:');
    if (folderName) {
      try {
        await createFolder(path, folderName);
        loadFolder(path);
      } catch (err) {
        console.error('Create folder failed:', err);
      }
    }
  };

  // Setup trash zone drag handlers using React event handlers
  const handleTrashDragOver = (e: React.DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.classList.add('drag-over');
  };

  const handleTrashDragLeave = (e: React.DragEvent<HTMLButtonElement>) => {
    e.currentTarget.classList.remove('drag-over');
  };

  const handleTrashDrop = async (e: React.DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.classList.remove('drag-over');

    const id = e.dataTransfer.getData('id');
    const type = e.dataTransfer.getData('type');

    if (!id || !type) return;

    const numericId = parseInt(id);

    if (type === 'book') {
      try {
        await deleteBook(numericId);
        loadFolder(path);
      } catch (err) {
        console.error('Delete failed:', err);
      }
    } else if (type === 'folder') {
      try {
        await deleteFolder(numericId);
        loadFolder(path);
      } catch (err) {
        console.error('Delete failed:', err);
      }
    }
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  const sortedFolders = (contents?.subfolders || [])
    .slice()
    .sort((a, b) => {
      const nameA = a.path.split('/').pop()?.toLowerCase() || '';
      const nameB = b.path.split('/').pop()?.toLowerCase() || '';
      return nameA.localeCompare(nameB);
    });

  const sortedBooks = (contents?.books || [])
    .slice()
    .sort((a, b) => {
      const titleA = (a.title || 'Untitled').toLowerCase();
      const titleB = (b.title || 'Untitled').toLowerCase();
      return titleA.localeCompare(titleB);
    });

  return (
    <div>
      <div className="shelf-header">
        <div className="path-indicator">📁 {path}</div>
        <button
          className="trash-zone"
          type="button"
          onDragOver={handleTrashDragOver}
          onDragLeave={handleTrashDragLeave}
          onDrop={handleTrashDrop}
        >
          🗑️ Drop to Delete
        </button>
      </div>

      <div className="book-grid" id="book-list">
        {/* Back button */}
        {path !== '/' && (
          <div className="book-card folder-card back-card" onClick={handleGoBack}>
            <div>Go Back ↩</div>
          </div>
        )}

        {/* Folders */}
        {sortedFolders.map((folder) => (
          <div
            key={folder.id}
            className="book-card folder-card"
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('type', 'folder');
              e.dataTransfer.setData('id', folder.id.toString());
              (e.currentTarget as HTMLDivElement).classList.add('dragging');
            }}
            onDragEnd={(e) => {
              (e.currentTarget as HTMLDivElement).classList.remove('dragging');
            }}
            onClick={() => handleFolderClick(folder)}
          >
            <div className="folder-icon">📂</div>
            <div
              ref={(el) => {
                if (el) folderTitleRefs.current[folder.id] = el;
              }}
              className="book-title"
              contentEditable
              suppressContentEditableWarning
              onBlur={(e) => {
                handleRenameFolder(folder.id, e.currentTarget);
              }}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  (e.currentTarget as HTMLDivElement).blur();
                }
              }}
            >
              {folder.path.split('/').pop()}
            </div>
          </div>
        ))}

        {/* Books */}
        {sortedBooks.map((book) => {
          const displayPercent = Math.round((book.progress?.percent || 0) * 100);
          return (
            <div
              key={book.id}
              className="book-card"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('type', 'book');
                e.dataTransfer.setData('id', book.id.toString());
                (e.currentTarget as HTMLDivElement).classList.add('dragging');
              }}
              onDragEnd={(e) => {
                (e.currentTarget as HTMLDivElement).classList.remove('dragging');
              }}
              onClick={() => handleBookClick(book.id)}
            >
              <div className="book-info">
                <div
                  ref={(el) => {
                    if (el) bookTitleRefs.current[book.id] = el;
                  }}
                  className="book-title"
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    handleRenameBook(book.id, e.currentTarget);
                  }}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      (e.currentTarget as HTMLDivElement).blur();
                    }
                  }}
                >
                  {book.title}
                </div>
                <div className="book-author">{book.author}</div>

                <div
                  style={{
                    background: '#eee',
                    height: '10px',
                    borderRadius: '5px',
                    marginTop: '10px',
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      width: `${displayPercent}%`,
                      height: '100%',
                      background: '#4CAF50',
                      transition: 'width 0.3s'
                    }}
                  ></div>
                </div>
                <div style={{ fontSize: '11px', textAlign: 'right', color: '#666' }}>
                  {displayPercent}%
                </div>
              </div>
              <div className="book-actions">
                <button
                  className="read-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleBookClick(book.id);
                  }}
                >
                  Read
                </button>
              </div>
            </div>
          );
        })}

        {/* Add Folder card */}
        <div className="book-card add-folder-card" onClick={handleCreateFolder}>
          <div className="add-book-content">
            <div className="add-icon">📁+</div>
            <div className="add-text">New Folder</div>
          </div>
        </div>

        {/* Add Book card */}
        <label htmlFor="file-input" className="book-card add-book-card">
          <div className="add-book-content">
            <div className="add-icon">+</div>
            <div className="add-text">Add Book</div>
          </div>
        </label>

        <input
          ref={fileInputRef}
          id="file-input"
          type="file"
          accept=".epub"
          style={{ display: 'none' }}
          onChange={handleUploadBook}
        />
      </div>
    </div>
  );
};
