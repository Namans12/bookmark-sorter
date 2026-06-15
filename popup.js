// State
let duplicateGroups = [];
let filteredGroups = [];
let selectedBookmarks = new Set();
let keepToPreview = null;
let allBookmarks = [];
let allFolders = [];
let deletedStack = []; // For undo functionality

// Settings
let groupBy = 'url';
let sortBy = 'count';
let normalizeUrls = true;
let exactMatch = false;
let searchQuery = '';
let isDarkTheme = true;

// DOM Elements
const scanBtn = document.getElementById('scanBtn');
const statsBar = document.getElementById('statsBar');
const bulkActions = document.getElementById('bulkActions');
const results = document.getElementById('results');
const loading = document.getElementById('loading');
const deleteSelectedBtn = document.getElementById('deleteSelectedBtn');
const keepOneAllBtn = document.getElementById('keepOneAllBtn');
const exportCsvBtn = document.getElementById('exportCsvBtn');
const selectedCountEl = document.getElementById('selectedCount');
const totalDuplicatesEl = document.getElementById('totalDuplicates');
const totalGroupsEl = document.getElementById('totalGroups');
const totalBookmarksEl = document.getElementById('totalBookmarks');
const groupByUrlBtn = document.getElementById('groupByUrl');
const groupByTitleBtn = document.getElementById('groupByTitle');
const normalizeUrlsCheckbox = document.getElementById('normalizeUrls');
const searchInput = document.getElementById('searchInput');
const clearSearchBtn = document.getElementById('clearSearch');
const sortSelect = document.getElementById('sortSelect');
const themeToggle = document.getElementById('themeToggle');
const selectAllGlobal = document.getElementById('selectAllGlobal');
const undoBtn = document.getElementById('undoBtn');
const mergeBtn = document.getElementById('mergeBtn');
const folderAnalysisBtn = document.getElementById('folderAnalysisBtn');
const folderModal = document.getElementById('folderModal');
const closeFolderModal = document.getElementById('closeFolderModal');
const folderAnalysisContent = document.getElementById('folderAnalysisContent');
const mergeModal = document.getElementById('mergeModal');
const closeMergeModal = document.getElementById('closeMergeModal');
const folderSelect = document.getElementById('folderSelect');
const mergeCountEl = document.getElementById('mergeCount');
const cancelMerge = document.getElementById('cancelMerge');
const confirmMerge = document.getElementById('confirmMerge');
const toastContainer = document.getElementById('toastContainer');

// Event Listeners
scanBtn.addEventListener('click', scanBookmarks);
deleteSelectedBtn.addEventListener('click', deleteSelected);
keepOneAllBtn.addEventListener('click', showKeepOnePreview);
exportCsvBtn.addEventListener('click', exportToCsv);
themeToggle.addEventListener('click', toggleTheme);
undoBtn.addEventListener('click', undoDelete);
mergeBtn.addEventListener('click', showMergeModal);
folderAnalysisBtn.addEventListener('click', showFolderAnalysis);
closeFolderModal.addEventListener('click', () => folderModal.classList.add('hidden'));
closeMergeModal.addEventListener('click', () => mergeModal.classList.add('hidden'));
cancelMerge.addEventListener('click', () => mergeModal.classList.add('hidden'));
confirmMerge.addEventListener('click', executeMerge);
selectAllGlobal.addEventListener('change', toggleSelectAll);

// Filter controls
groupByUrlBtn.addEventListener('click', () => setGroupBy('url'));
groupByTitleBtn.addEventListener('click', () => setGroupBy('title'));
sortSelect.addEventListener('change', (e) => {
  sortBy = e.target.value;
  sortGroups();
  renderResults();
});
normalizeUrlsCheckbox.addEventListener('change', (e) => {
  normalizeUrls = e.target.checked;
  if (allBookmarks.length > 0) {
    findDuplicates();
    renderResults();
  }
});

// Exact match checkbox
const exactMatchCheckbox = document.getElementById('exactMatch');
exactMatchCheckbox.addEventListener('change', (e) => {
  exactMatch = e.target.checked;
  // When exact match is on, disable normalize (they conflict)
  if (exactMatch) {
    normalizeUrls = false;
    normalizeUrlsCheckbox.checked = false;
    normalizeUrlsCheckbox.disabled = true;
  } else {
    normalizeUrlsCheckbox.disabled = false;
  }
  if (allBookmarks.length > 0) {
    findDuplicates();
    renderResults();
  }
});

// Search functionality
searchInput.addEventListener('input', (e) => {
  searchQuery = e.target.value.toLowerCase();
  clearSearchBtn.classList.toggle('hidden', !searchQuery);
  filterAndRender();
});
clearSearchBtn.addEventListener('click', () => {
  searchInput.value = '';
  searchQuery = '';
  clearSearchBtn.classList.add('hidden');
  filterAndRender();
});

// Use event delegation for dynamic content
results.addEventListener('click', handleResultsClick);
results.addEventListener('change', handleCheckboxChange);

// Keyboard shortcuts
document.addEventListener('keydown', handleKeyboard);

function handleKeyboard(e) {
  // Ctrl+A - Select all
  if (e.ctrlKey && e.key === 'a' && document.activeElement !== searchInput) {
    e.preventDefault();
    selectAllGlobal.checked = true;
    toggleSelectAll();
  }
  // Delete - Delete selected
  if (e.key === 'Delete' && selectedBookmarks.size > 0) {
    e.preventDefault();
    deleteSelected();
  }
  // Ctrl+Z - Undo
  if (e.ctrlKey && e.key === 'z' && deletedStack.length > 0) {
    e.preventDefault();
    undoDelete();
  }
  // Escape - Close modals
  if (e.key === 'Escape') {
    folderModal.classList.add('hidden');
    mergeModal.classList.add('hidden');
    if (keepToPreview) {
      hideKeepOnePreview();
    }
  }
}

// Toggle theme
function toggleTheme() {
  isDarkTheme = !isDarkTheme;
  document.body.classList.toggle('dark-theme', isDarkTheme);
  document.body.classList.toggle('light-theme', !isDarkTheme);
  localStorage.setItem('theme', isDarkTheme ? 'dark' : 'light');
}

// Load saved theme
function loadTheme() {
  const saved = localStorage.getItem('theme');
  if (saved === 'light') {
    isDarkTheme = false;
    document.body.classList.remove('dark-theme');
    document.body.classList.add('light-theme');
  }
}
loadTheme();

// Set group by mode
function setGroupBy(mode) {
  groupBy = mode;
  groupByUrlBtn.classList.toggle('active', mode === 'url');
  groupByTitleBtn.classList.toggle('active', mode === 'title');

  if (allBookmarks.length > 0) {
    findDuplicates();
    renderResults();
  }
}

// Handle clicks on dynamic elements
function handleResultsClick(e) {
  // Handle clickable bookmark titles
  const titleLink = e.target.closest('.bookmark-title-link');
  if (titleLink) {
    e.preventDefault();
    const url = titleLink.dataset.url;
    if (url) {
      chrome.tabs.create({ url: url, active: false });
    }
    return;
  }

  const target = e.target.closest('button');
  if (!target) return;

  if (target.classList.contains('delete-btn')) {
    const id = target.dataset.id;
    if (id) deleteBookmark(id);
  }

  if (target.classList.contains('keep-one-btn')) {
    const groupIndex = parseInt(target.dataset.group, 10);
    if (!isNaN(groupIndex)) keepOneFromGroup(groupIndex);
  }

  if (target.classList.contains('cancel-preview-btn')) {
    hideKeepOnePreview();
  }

  if (target.classList.contains('confirm-keep-btn')) {
    executeKeepOneEach();
  }

  if (target.classList.contains('set-keep-btn')) {
    const groupIndex = parseInt(target.dataset.group, 10);
    const bmIndex = parseInt(target.dataset.bmindex, 10);
    if (!isNaN(groupIndex) && !isNaN(bmIndex)) {
      setKeepBookmark(groupIndex, bmIndex);
    }
  }
}

// Handle checkbox changes
function handleCheckboxChange(e) {
  if (e.target.type === 'checkbox') {
    if (e.target.dataset.id) {
      toggleSelection(e.target.dataset.id, e.target.checked);
    }
    if (e.target.classList.contains('group-select-all')) {
      const groupIndex = parseInt(e.target.dataset.group, 10);
      toggleGroupSelection(groupIndex, e.target.checked);
    }
  }
}

// Toggle group selection
function toggleGroupSelection(groupIndex, isChecked) {
  const group = filteredGroups[groupIndex];
  if (!group) return;

  group.bookmarks.forEach(bm => {
    if (isChecked) {
      selectedBookmarks.add(bm.id);
    } else {
      selectedBookmarks.delete(bm.id);
    }
  });

  updateSelectedCount();
  updateCheckboxStates();
}

// Toggle select all
function toggleSelectAll() {
  const isChecked = selectAllGlobal.checked;

  filteredGroups.forEach(group => {
    group.bookmarks.forEach(bm => {
      if (isChecked) {
        selectedBookmarks.add(bm.id);
      } else {
        selectedBookmarks.delete(bm.id);
      }
    });
  });

  updateSelectedCount();
  renderResults();
}

// Update checkbox states in UI
function updateCheckboxStates() {
  document.querySelectorAll('.bookmark-item input[type="checkbox"]').forEach(cb => {
    cb.checked = selectedBookmarks.has(cb.dataset.id);
  });
}

// Scan all bookmarks for duplicates
async function scanBookmarks() {
  showLoading(true);
  selectedBookmarks.clear();
  keepToPreview = null;
  deletedStack = [];
  undoBtn.classList.add('hidden');

  try {
    const tree = await chrome.bookmarks.getTree();
    allBookmarks = [];
    allFolders = [];

    // Flatten bookmark tree
    function traverse(nodes, path = [], parentId = null) {
      for (const node of nodes) {
        if (node.children) {
          allFolders.push({
            id: node.id,
            title: node.title || 'Bookmarks',
            path: path.join(' > ') || 'Root'
          });
        }
        if (node.url) {
          allBookmarks.push({
            id: node.id,
            title: node.title || 'Untitled',
            url: node.url,
            path: path.join(' > ') || 'Bookmarks',
            parentId: parentId,
            dateAdded: node.dateAdded
          });
        }
        if (node.children) {
          traverse(node.children, [...path, node.title || 'Bookmarks'], node.id);
        }
      }
    }

    traverse(tree);
    findDuplicates();
    renderResults();
    showToast('success', `Scanned ${allBookmarks.length} bookmarks`);
  } catch (error) {
    console.error('Error scanning bookmarks:', error);
    showToast('error', 'Error scanning bookmarks');
    results.innerHTML = `
      <div class="empty-state">
        <p style="color: var(--danger);">Error scanning bookmarks. Please try again.</p>
      </div>
    `;
  }

  showLoading(false);
}

// Find duplicates based on current settings
function findDuplicates() {
  const groupMap = new Map();

  for (const bookmark of allBookmarks) {
    let key;

    if (groupBy === 'url') {
      if (exactMatch) {
        // Exact character-by-character match
        key = bookmark.url;
      } else {
        key = normalizeUrls ? normalizeUrl(bookmark.url) : bookmark.url;
      }
    } else {
      key = bookmark.title.toLowerCase().trim();
    }

    if (!groupMap.has(key)) {
      groupMap.set(key, []);
    }
    groupMap.get(key).push(bookmark);
  }

  duplicateGroups = [];
  for (const [key, bookmarks] of groupMap) {
    if (bookmarks.length > 1) {
      duplicateGroups.push({
        key: key,
        url: bookmarks[0].url,
        title: bookmarks[0].title,
        bookmarks: bookmarks,
        keepIndex: 0
      });
    }
  }

  sortGroups();
  filterAndRender();
}

// Sort groups
function sortGroups() {
  duplicateGroups.sort((a, b) => {
    switch (sortBy) {
      case 'count':
        return b.bookmarks.length - a.bookmarks.length;
      case 'title':
        return a.title.localeCompare(b.title);
      case 'url':
        return a.url.localeCompare(b.url);
      case 'folder':
        return a.bookmarks[0].path.localeCompare(b.bookmarks[0].path);
      case 'date':
        return (b.bookmarks[0].dateAdded || 0) - (a.bookmarks[0].dateAdded || 0);
      default:
        return 0;
    }
  });
}

// Filter and render
function filterAndRender() {
  if (!searchQuery) {
    filteredGroups = [...duplicateGroups];
  } else {
    filteredGroups = duplicateGroups.filter(group => {
      return group.bookmarks.some(bm =>
        bm.title.toLowerCase().includes(searchQuery) ||
        bm.url.toLowerCase().includes(searchQuery) ||
        bm.path.toLowerCase().includes(searchQuery)
      );
    });
  }
  renderResults();
}

// Normalize URL for comparison
function normalizeUrl(url) {
  try {
    const parsed = new URL(url);
    let normalized = parsed.hostname.replace(/^www\./, '') +
      parsed.pathname.replace(/\/$/, '') +
      parsed.search;
    return normalized.toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

// Format date
function formatDate(timestamp) {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// Get favicon URL
function getFaviconUrl(url) {
  try {
    const parsed = new URL(url);
    return `https://www.google.com/s2/favicons?domain=${parsed.hostname}&sz=32`;
  } catch {
    return '';
  }
}

// Highlight search matches
function highlightText(text, query) {
  if (!query) return escapeHtml(text);
  const escaped = escapeHtml(text);
  const regex = new RegExp(`(${escapeRegex(query)})`, 'gi');
  return escaped.replace(regex, '<span class="highlight">$1</span>');
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Render duplicate groups
function renderResults() {
  if (duplicateGroups.length === 0) {
    statsBar.classList.add('hidden');
    bulkActions.classList.add('hidden');
    results.innerHTML = `
      <div class="success-state">
        <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 11.08V12a10 10 0 11-5.93-9.14"/>
          <path d="M22 4L12 14.01l-3-3"/>
        </svg>
        <p>No duplicate bookmarks found!</p>
      </div>
    `;
    return;
  }

  // Update stats
  const totalDuplicates = duplicateGroups.reduce((sum, g) => sum + g.bookmarks.length - 1, 0);
  totalDuplicatesEl.textContent = totalDuplicates;
  totalGroupsEl.textContent = duplicateGroups.length;
  totalBookmarksEl.textContent = allBookmarks.length;

  statsBar.classList.remove('hidden');
  bulkActions.classList.remove('hidden');

  // Update merge button state
  mergeBtn.disabled = selectedBookmarks.size === 0;

  if (keepToPreview !== null) {
    renderPreviewMode();
    return;
  }

  if (filteredGroups.length === 0) {
    results.innerHTML = `
      <div class="empty-state">
        <p>No matches for "${escapeHtml(searchQuery)}"</p>
      </div>
    `;
    return;
  }

  results.innerHTML = filteredGroups.map((group, groupIndex) => {
    const allSelected = group.bookmarks.every(bm => selectedBookmarks.has(bm.id));
    const someSelected = group.bookmarks.some(bm => selectedBookmarks.has(bm.id));

    return `
    <div class="duplicate-group" data-group="${groupIndex}">
      <div class="group-header">
        <div class="group-header-left">
          <input type="checkbox" class="group-select-all" data-group="${groupIndex}" 
                 ${allSelected ? 'checked' : ''} ${someSelected && !allSelected ? 'indeterminate' : ''}>
          <span class="group-url" title="${escapeHtml(groupBy === 'url' ? group.url : group.title)}">
            ${groupBy === 'url' ? highlightText(truncateUrl(group.url), searchQuery) : highlightText(truncateText(group.title, 50), searchQuery)}
          </span>
        </div>
        <span class="group-count">${group.bookmarks.length} copies</span>
      </div>
      <div class="group-items">
        ${group.bookmarks.map((bm, bmIndex) => `
          <div class="bookmark-item">
            <input type="checkbox" data-id="${escapeAttr(bm.id)}" ${selectedBookmarks.has(bm.id) ? 'checked' : ''}>
            <img class="bookmark-favicon" src="${getFaviconUrl(bm.url)}" alt="" onerror="this.style.display='none'">
            <div class="bookmark-info">
              <a class="bookmark-title bookmark-title-link" href="#" data-url="${escapeAttr(bm.url)}" title="${escapeHtml(bm.title)} - Click to open">${highlightText(bm.title, searchQuery)}</a>
              <div class="bookmark-meta">
                <span class="bookmark-path">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/>
                  </svg>
                  ${highlightText(bm.path, searchQuery)}
                </span>
                ${bm.dateAdded ? `<span class="bookmark-date">${formatDate(bm.dateAdded)}</span>` : ''}
              </div>
            </div>
            <div class="bookmark-actions">
              <button class="btn-icon-small delete delete-btn" data-id="${escapeAttr(bm.id)}" title="Delete">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
                </svg>
              </button>
            </div>
          </div>
        `).join('')}
      </div>
      <div class="group-actions">
        <button class="btn-secondary btn-small keep-one-btn" data-group="${groupIndex}">
          Keep First, Delete Rest
        </button>
      </div>
    </div>
  `;
  }).join('');

  updateSelectedCount();
}

// Render preview mode
function renderPreviewMode() {
  const willDelete = filteredGroups.reduce((sum, g) => sum + g.bookmarks.length - 1, 0);

  results.innerHTML = `
    <div class="preview-header">
      <div class="preview-info">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"/>
          <path d="M12 16v-4M12 8h.01"/>
        </svg>
        <div>
          <strong>Preview Mode</strong>
          <p>Click "Keep This" to change which bookmark to keep from each group.</p>
        </div>
      </div>
      <div class="preview-stats">
        <span class="keep-count">${filteredGroups.length} to keep</span>
        <span class="delete-count">${willDelete} to delete</span>
      </div>
    </div>
    
    ${filteredGroups.map((group, groupIndex) => `
      <div class="duplicate-group preview-group" data-group="${groupIndex}">
        <div class="group-header">
          <span class="group-url">${groupBy === 'url' ? escapeHtml(truncateUrl(group.url)) : escapeHtml(truncateText(group.title, 50))}</span>
        </div>
        <div class="group-items">
          ${group.bookmarks.map((bm, bmIndex) => `
            <div class="bookmark-item ${bmIndex === group.keepIndex ? 'keep-selected' : 'will-delete'}">
              <div class="keep-indicator">
                ${bmIndex === group.keepIndex ? '<span class="keep-badge">KEEP</span>' : '<span class="delete-badge">DELETE</span>'}
              </div>
              <img class="bookmark-favicon" src="${getFaviconUrl(bm.url)}" alt="" onerror="this.style.display='none'">
              <div class="bookmark-info">
                <div class="bookmark-title">${escapeHtml(bm.title)}</div>
                <div class="bookmark-meta">
                  <span class="bookmark-path">${escapeHtml(bm.path)}</span>
                  ${bm.dateAdded ? `<span class="bookmark-date">${formatDate(bm.dateAdded)}</span>` : ''}
                </div>
              </div>
              ${bmIndex !== group.keepIndex ? `
                <button class="btn-small btn-secondary set-keep-btn" data-group="${groupIndex}" data-bmindex="${bmIndex}">Keep This</button>
              ` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    `).join('')}
    
    <div class="preview-actions">
      <button class="btn-secondary cancel-preview-btn">Cancel</button>
      <button class="btn-danger confirm-keep-btn">Delete ${willDelete} Duplicates</button>
    </div>
  `;
}

// Show folder analysis
function showFolderAnalysis() {
  const folderCounts = {};

  duplicateGroups.forEach(group => {
    group.bookmarks.forEach(bm => {
      const folder = bm.path || 'Unknown';
      folderCounts[folder] = (folderCounts[folder] || 0) + 1;
    });
  });

  const sorted = Object.entries(folderCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15);

  folderAnalysisContent.innerHTML = sorted.length ? sorted.map(([folder, count]) => `
    <div class="folder-item">
      <div class="folder-info">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/>
        </svg>
        <span class="folder-name">${escapeHtml(folder)}</span>
      </div>
      <span class="folder-count">${count} duplicates</span>
    </div>
  `).join('') : '<p>No folder data available. Scan bookmarks first.</p>';

  folderModal.classList.remove('hidden');
}

// Show merge modal
function showMergeModal() {
  if (selectedBookmarks.size === 0) return;

  mergeCountEl.textContent = selectedBookmarks.size;

  folderSelect.innerHTML = allFolders.map(f =>
    `<option value="${f.id}">${escapeHtml(f.path ? f.path + ' > ' + f.title : f.title)}</option>`
  ).join('');

  mergeModal.classList.remove('hidden');
}

// Execute merge (move bookmarks to same folder)
async function executeMerge() {
  const targetFolderId = folderSelect.value;
  if (!targetFolderId) return;

  showLoading(true);
  mergeModal.classList.add('hidden');

  try {
    const ids = Array.from(selectedBookmarks);
    for (const id of ids) {
      await chrome.bookmarks.move(id, { parentId: targetFolderId });
    }

    showToast('success', `Moved ${ids.length} bookmarks`);
    selectedBookmarks.clear();
    await scanBookmarks();
  } catch (error) {
    console.error('Error moving bookmarks:', error);
    showToast('error', 'Failed to move bookmarks');
  }

  showLoading(false);
}

// Export to CSV
function exportToCsv() {
  if (duplicateGroups.length === 0) {
    showToast('error', 'No duplicates to export');
    return;
  }

  const headers = ['Group', 'Title', 'URL', 'Folder', 'Date Added', 'Status'];
  const rows = [headers.join(',')];

  duplicateGroups.forEach((group, groupIndex) => {
    group.bookmarks.forEach((bm, bmIndex) => {
      const status = bmIndex === 0 ? 'Keep (First)' : 'Duplicate';
      const date = bm.dateAdded ? formatDate(bm.dateAdded) : '';
      const row = [
        groupIndex + 1,
        `"${bm.title.replace(/"/g, '""')}"`,
        `"${bm.url.replace(/"/g, '""')}"`,
        `"${bm.path.replace(/"/g, '""')}"`,
        date,
        status
      ];
      rows.push(row.join(','));
    });
  });

  const csvContent = rows.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `duplicate-bookmarks-${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  showToast('success', 'CSV exported successfully');
}

// Show preview mode
function showKeepOnePreview() {
  if (duplicateGroups.length === 0) return;
  duplicateGroups.forEach(g => g.keepIndex = 0);
  keepToPreview = true;
  renderResults();
}

function hideKeepOnePreview() {
  keepToPreview = null;
  renderResults();
}

function setKeepBookmark(groupIndex, bmIndex) {
  if (filteredGroups[groupIndex]) {
    filteredGroups[groupIndex].keepIndex = bmIndex;
    renderResults();
  }
}

// Execute keep one each
async function executeKeepOneEach() {
  showLoading(true);

  try {
    const deleted = [];

    for (const group of filteredGroups) {
      const keepIndex = group.keepIndex || 0;
      for (let i = 0; i < group.bookmarks.length; i++) {
        if (i !== keepIndex) {
          const bm = group.bookmarks[i];
          await chrome.bookmarks.remove(bm.id);
          deleted.push(bm);
        }
      }
    }

    // Add to undo stack
    if (deleted.length > 0) {
      deletedStack.push(deleted);
      undoBtn.classList.remove('hidden');
    }

    allBookmarks = allBookmarks.filter(bm => !deleted.some(d => d.id === bm.id));
    duplicateGroups = [];
    filteredGroups = [];
    selectedBookmarks.clear();
    keepToPreview = null;

    showToast('success', `Deleted ${deleted.length} duplicates`);
    findDuplicates();
    renderResults();
  } catch (error) {
    console.error('Error:', error);
    showToast('error', 'Failed to delete duplicates');
  }

  showLoading(false);
}

// Toggle selection
function toggleSelection(id, isChecked) {
  if (isChecked) {
    selectedBookmarks.add(id);
  } else {
    selectedBookmarks.delete(id);
  }
  updateSelectedCount();
  mergeBtn.disabled = selectedBookmarks.size === 0;
}

// Update selected count
function updateSelectedCount() {
  const count = selectedBookmarks.size;
  selectedCountEl.textContent = count;
  deleteSelectedBtn.disabled = count === 0;
  mergeBtn.disabled = count === 0;
}

// Delete single bookmark
async function deleteBookmark(id) {
  try {
    const bookmark = allBookmarks.find(bm => bm.id === id);
    await chrome.bookmarks.remove(id);

    if (bookmark) {
      deletedStack.push([bookmark]);
      undoBtn.classList.remove('hidden');
    }

    allBookmarks = allBookmarks.filter(bm => bm.id !== id);

    for (const group of duplicateGroups) {
      group.bookmarks = group.bookmarks.filter(bm => bm.id !== id);
    }
    duplicateGroups = duplicateGroups.filter(g => g.bookmarks.length > 1);
    selectedBookmarks.delete(id);

    showToast('success', 'Bookmark deleted');
    filterAndRender();
  } catch (error) {
    console.error('Error:', error);
    showToast('error', 'Failed to delete bookmark');
  }
}

// Delete selected
async function deleteSelected() {
  if (selectedBookmarks.size === 0) return;

  showLoading(true);

  try {
    const ids = Array.from(selectedBookmarks);
    const deleted = [];

    for (const id of ids) {
      const bookmark = allBookmarks.find(bm => bm.id === id);
      await chrome.bookmarks.remove(id);
      if (bookmark) deleted.push(bookmark);
    }

    if (deleted.length > 0) {
      deletedStack.push(deleted);
      undoBtn.classList.remove('hidden');
    }

    allBookmarks = allBookmarks.filter(bm => !selectedBookmarks.has(bm.id));

    for (const group of duplicateGroups) {
      group.bookmarks = group.bookmarks.filter(bm => !selectedBookmarks.has(bm.id));
    }
    duplicateGroups = duplicateGroups.filter(g => g.bookmarks.length > 1);

    showToast('success', `Deleted ${deleted.length} bookmarks`);
    selectedBookmarks.clear();
    filterAndRender();
  } catch (error) {
    console.error('Error:', error);
    showToast('error', 'Failed to delete bookmarks');
  }

  showLoading(false);
}

// Keep one from group
async function keepOneFromGroup(groupIndex) {
  const group = filteredGroups[groupIndex];
  if (!group) return;

  showLoading(true);

  try {
    const toDelete = group.bookmarks.slice(1);
    const deleted = [];

    for (const bm of toDelete) {
      await chrome.bookmarks.remove(bm.id);
      deleted.push(bm);
      selectedBookmarks.delete(bm.id);
    }

    if (deleted.length > 0) {
      deletedStack.push(deleted);
      undoBtn.classList.remove('hidden');
    }

    allBookmarks = allBookmarks.filter(bm => !deleted.some(d => d.id === bm.id));
    duplicateGroups.splice(duplicateGroups.indexOf(group), 1);

    showToast('success', `Deleted ${deleted.length} duplicates`);
    filterAndRender();
  } catch (error) {
    console.error('Error:', error);
    showToast('error', 'Failed to delete duplicates');
  }

  showLoading(false);
}

// Undo delete
async function undoDelete() {
  if (deletedStack.length === 0) return;

  showLoading(true);

  try {
    const lastDeleted = deletedStack.pop();

    for (const bm of lastDeleted) {
      await chrome.bookmarks.create({
        parentId: bm.parentId,
        title: bm.title,
        url: bm.url
      });
    }

    showToast('success', `Restored ${lastDeleted.length} bookmarks`);

    if (deletedStack.length === 0) {
      undoBtn.classList.add('hidden');
    }

    await scanBookmarks();
  } catch (error) {
    console.error('Error:', error);
    showToast('error', 'Failed to restore bookmarks');
  }

  showLoading(false);
}

// Show/hide loading
function showLoading(show) {
  loading.classList.toggle('hidden', !show);
}

// Show toast notification
function showToast(type, message) {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;

  const icons = {
    success: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg>',
    error: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M15 9l-6 6M9 9l6 6"/></svg>',
    info: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>'
  };

  // Create elements properly to avoid inline handlers
  const iconSpan = document.createElement('span');
  iconSpan.className = 'toast-icon';
  iconSpan.innerHTML = icons[type] || icons.info;

  const messageSpan = document.createElement('span');
  messageSpan.className = 'toast-message';
  messageSpan.textContent = message;

  const closeBtn = document.createElement('button');
  closeBtn.className = 'toast-close';
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', () => toast.remove());

  toast.appendChild(iconSpan);
  toast.appendChild(messageSpan);
  toast.appendChild(closeBtn);

  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'slideOut 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}


// Utility functions
function truncateUrl(url) {
  try {
    const parsed = new URL(url);
    let display = parsed.hostname + parsed.pathname;
    return display.length > 50 ? display.substring(0, 47) + '...' : display;
  } catch {
    return url.length > 50 ? url.substring(0, 47) + '...' : url;
  }
}

function truncateText(text, maxLen) {
  return text.length > maxLen ? text.substring(0, maxLen - 3) + '...' : text;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function escapeAttr(text) {
  return text.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
