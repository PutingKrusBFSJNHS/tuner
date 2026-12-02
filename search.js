const searchInput = document.querySelector('.searchbar input');
const searchButton = document.querySelector('.searchbar .searchbtn');
const currentSearch = new URLSearchParams(window.location.search).get('q') || '';

if (searchInput) {
    searchInput.value = currentSearch;
}

function openSearchResults() {
    if (!searchInput) return;

    const query = searchInput.value.trim();
    const resultsUrl = new URL('aproject(4).html', window.location.href);
    if (query) {
        resultsUrl.searchParams.set('q', query);
    } else {
        resultsUrl.searchParams.delete('q');
    }
    window.location.href = resultsUrl.href;
}

if (searchInput && searchButton) {
    searchButton.addEventListener('click', openSearchResults);
    searchInput.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
            event.preventDefault();
            openSearchResults();
        }
    });
}

const resultsGrid = document.querySelector('.header-only-page .maincontent');
if (resultsGrid) {
    const searchTerms = currentSearch
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean);
    const cards = [...resultsGrid.querySelectorAll('.video-card')];
    let matchCount = 0;

    cards.forEach(card => {
        const videoTitle = card.dataset.searchTitle || '';
        const matches = searchTerms.every(term => videoTitle.includes(term));
        card.hidden = !matches;
        if (matches) matchCount++;
    });

    const emptyState = document.createElement('p');
    emptyState.className = 'search-empty-state';
    emptyState.setAttribute('role', 'status');
    emptyState.textContent = 'No videos match your search.';
    emptyState.hidden = matchCount > 0;
    resultsGrid.append(emptyState);
}
