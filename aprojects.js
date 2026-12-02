// Shared application logic for aproject(1-7).

const watchedVideoStorageKey = 'toob:watched-videos';
const savedVideoStorageKey = 'toob:saved-videos';

function getWatchedVideoIds() {
    const storedIds = sessionStorage.getItem(watchedVideoStorageKey);
    if (storedIds === null) return new Set();

    const parsedIds = JSON.parse(storedIds);
    if (!Array.isArray(parsedIds) || !parsedIds.every(id => typeof id === 'string')) {
        throw new TypeError('Saved watched-video data must be an array of video IDs.');
    }

    return new Set(parsedIds);
}

function markVideoWatched(videoId) {
    const watchedVideoIds = getWatchedVideoIds();
    if (watchedVideoIds.has(videoId)) return;

    watchedVideoIds.add(videoId);
    sessionStorage.setItem(watchedVideoStorageKey, JSON.stringify([...watchedVideoIds]));
}

function getSavedVideoIds() {
    const storedIds = localStorage.getItem(savedVideoStorageKey);
    if (storedIds === null) return new Set();

    const parsedIds = JSON.parse(storedIds);
    if (!Array.isArray(parsedIds) || !parsedIds.every(id => typeof id === 'string')) {
        throw new TypeError('Saved video data must be an array of video IDs.');
    }

    return new Set(parsedIds);
}

function toggleSavedVideo(videoId) {
    const savedVideoIds = getSavedVideoIds();
    if (savedVideoIds.has(videoId)) {
        savedVideoIds.delete(videoId);
    } else {
        savedVideoIds.add(videoId);
    }

    localStorage.setItem(savedVideoStorageKey, JSON.stringify([...savedVideoIds]));
    return savedVideoIds.has(videoId);
}

const subscribedVideoStorageKey = 'toob:subscribed-videos';

function getSubscribedVideoIds() {
    const storedIds = localStorage.getItem(subscribedVideoStorageKey);
    if (storedIds === null) return new Set();

    const parsedIds = JSON.parse(storedIds);
    if (!Array.isArray(parsedIds) || !parsedIds.every(id => typeof id === 'string')) {
        throw new TypeError('Saved subscription data must be an array of video IDs.');
    }

    return new Set(parsedIds);
}

function toggleSubscribedVideo(videoId) {
    const subscribedVideoIds = getSubscribedVideoIds();
    if (subscribedVideoIds.has(videoId)) {
        subscribedVideoIds.delete(videoId);
    } else {
        subscribedVideoIds.add(videoId);
    }

    localStorage.setItem(subscribedVideoStorageKey, JSON.stringify([...subscribedVideoIds]));
    return subscribedVideoIds.has(videoId);
}

function loadVideoReactions(videoSrc) {
    const storageKey = `toob:video-reactions:${videoSrc}`;

    try {
        const storedReactions = localStorage.getItem(storageKey);
        if (storedReactions === null) {
            return { liked: false, heartbroken: false };
        }

        const reactions = JSON.parse(storedReactions);
        if (
            !reactions ||
            typeof reactions.liked !== 'boolean' ||
            typeof reactions.heartbroken !== 'boolean' ||
            (reactions.liked && reactions.heartbroken)
        ) {
            throw new TypeError('Saved reactions have an invalid format.');
        }
        return reactions;
    } catch (error) {
        console.error('Could not load reactions for this video:', error);
        return { liked: false, heartbroken: false };
    }
}

const lightModeStorageKey = 'toob:light-mode';
const dynamicThumbnailsStorageKey = 'toob:dynamic-thumbnails';
const theaterModeDisabledStorageKey = 'toob:theater-mode-disabled';
const lightModeButton = document.querySelector('[data-setting="light-mode"]');
const dynamicThumbnailsButton = document.querySelector('[data-setting="dynamic-thumbnails"]');
const theaterModeButton = document.querySelector('[data-setting="theater-mode"]');

function updateLightMode(enabled) {
    document.documentElement.classList.toggle('light-mode', enabled);
    document.body.classList.toggle('light-mode', enabled);
    if (lightModeButton) {
        lightModeButton.setAttribute('aria-pressed', String(enabled));
    }
}

function updateDynamicThumbnails(enabled) {
    document.body.classList.toggle('dynamic-thumbnails-disabled', !enabled);
    if (dynamicThumbnailsButton) {
        dynamicThumbnailsButton.setAttribute('aria-pressed', String(enabled));
    }
}

function updateTheaterMode(disabled) {
    document.body.classList.toggle('theater-mode-disabled', disabled);
    if (theaterModeButton) {
        theaterModeButton.setAttribute('aria-pressed', String(disabled));
    }

    const ambientVideo = document.querySelector('.ambient-video');
    const mainVideo = document.getElementById('main-video');
    if (!ambientVideo) return;

    if (disabled) {
        ambientVideo.pause();
    } else if (mainVideo && !mainVideo.paused) {
        ambientVideo.play().catch(error => {
            console.error('Could not resume theater background:', error);
        });
    }
}

updateLightMode(localStorage.getItem(lightModeStorageKey) === 'true');
const storedDynamicThumbnails = localStorage.getItem(dynamicThumbnailsStorageKey);
updateDynamicThumbnails(
    storedDynamicThumbnails === null || storedDynamicThumbnails === 'true'
);
updateTheaterMode(localStorage.getItem(theaterModeDisabledStorageKey) === 'true');

if (lightModeButton) {
    lightModeButton.addEventListener('click', () => {
        const enabled = lightModeButton.getAttribute('aria-pressed') !== 'true';
        localStorage.setItem(lightModeStorageKey, String(enabled));
        updateLightMode(enabled);
    });
}

if (dynamicThumbnailsButton) {
    dynamicThumbnailsButton.addEventListener('click', () => {
        const enabled = dynamicThumbnailsButton.getAttribute('aria-pressed') !== 'true';
        localStorage.setItem(dynamicThumbnailsStorageKey, String(enabled));
        updateDynamicThumbnails(enabled);
    });
}

if (theaterModeButton) {
    theaterModeButton.addEventListener('click', () => {
        const disabled = theaterModeButton.getAttribute('aria-pressed') !== 'true';
        localStorage.setItem(theaterModeDisabledStorageKey, String(disabled));
        updateTheaterMode(disabled);
    });
}

const videosPerBatch = 16;
let activeVideoTagFilter = 'all';

function appendItemsInBatches(container, items, onAppend = () => {}) {
    let nextIndex = 0;
    const sentinel = document.createElement('div');
    sentinel.className = 'video-load-sentinel';
    sentinel.setAttribute('aria-hidden', 'true');

    function appendNextBatch() {
        const batch = items.slice(nextIndex, nextIndex + videosPerBatch);
        const fragment = document.createDocumentFragment();
        batch.forEach(item => {
            onAppend(item);
            fragment.append(item);
        });
        container.insertBefore(fragment, sentinel);
        nextIndex += batch.length;

        if (nextIndex >= items.length) {
            observer.disconnect();
            sentinel.remove();
        }
    }

    if (items.length <= videosPerBatch) {
        const fragment = document.createDocumentFragment();
        items.forEach(item => {
            onAppend(item);
            fragment.append(item);
        });
        container.replaceChildren(fragment);
        return;
    }

    const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
            appendNextBatch();
        }
    }, { rootMargin: '0px 0px 120px' });

    container.replaceChildren(sentinel);
    appendNextBatch();
    observer.observe(sentinel);
}

if (document.getElementById('home-sideheader')) {
    (() => {

const homeSideheader = document.getElementById('home-sideheader');

function openHomeSideheader() {
    homeSideheader.classList.add('active');
}

function closeHomeSideheader() {
    homeSideheader.classList.remove('active');
}

document.querySelector('.home-sideheader-close').addEventListener('click', closeHomeSideheader);

const tagScroller = document.querySelector('.tag');
const tagWrap = document.querySelector('.tag-wrap');
const leftButton = document.querySelector('.leftbtn');
const rightButton = document.querySelector('.rightbtn');
const tagButtons = [...document.querySelectorAll('.tags button[value]')];
const videoTagValues = new Set(
    tagButtons.map(button => button.value).filter(value => value !== 'all')
);

if (tagScroller && tagWrap && leftButton && rightButton) {
    let isDragging = false;
    let startX = 0;
    let startScrollLeft = 0;

    tagScroller.addEventListener('pointerdown', event => {
        if (event.target instanceof Element && event.target.closest('.tags button[value]')) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;

        isDragging = true;
        startX = event.clientX;
        startScrollLeft = tagScroller.scrollLeft;
        tagScroller.setPointerCapture(event.pointerId);
    });

    tagScroller.addEventListener('pointermove', event => {
        if (isDragging) {
            tagScroller.scrollLeft = startScrollLeft - (event.clientX - startX);
        }
    });

    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(eventName => {
        tagScroller.addEventListener(eventName, () => {
            isDragging = false;
        });
    });

    function updateArrowVisibility() {
        const maxScroll = tagScroller.scrollWidth - tagScroller.clientWidth;

        leftButton.classList.toggle('is-hidden', tagScroller.scrollLeft <= 1);
        rightButton.classList.toggle(
            'is-hidden',
            maxScroll <= 1 || tagScroller.scrollLeft >= maxScroll - 1
        );
        tagWrap.classList.toggle('has-left-overflow', tagScroller.scrollLeft > 1);
        tagWrap.classList.toggle(
            'has-right-overflow',
            maxScroll > 1 && tagScroller.scrollLeft < maxScroll - 1
        );
    }

    tagScroller.addEventListener('scroll', updateArrowVisibility);
    leftButton.addEventListener('click', () => {
        tagScroller.scrollBy({ left: -150, behavior: 'smooth' });
    });
    rightButton.addEventListener('click', () => {
        tagScroller.scrollBy({ left: 150, behavior: 'smooth' });
    });

    new ResizeObserver(updateArrowVisibility).observe(tagScroller);
    updateArrowVisibility();
}

const videoGrid = document.querySelector('.maincontent');

if (videoGrid) {
    const watchedOnly = document.body.classList.contains('watched-videos-page');
    const likedOnly = document.body.classList.contains('liked-videos-page');
    const savedOnly = document.body.classList.contains('saved-videos-page');
    const watchedVideoIds = watchedOnly ? getWatchedVideoIds() : null;
    const savedVideoIds = savedOnly ? getSavedVideoIds() : null;

    if (!Array.isArray(window.videoCatalog)) {
        throw new Error('Video catalog is missing. Check videos.js.');
    }

    function createVideoCard(video, isMixRecommendation = false) {
        const card = document.createElement('a');
        const playerPage = isMixRecommendation ? 'aproject(2).html' : 'aproject(3).html';
        const playerUrl = new URL(playerPage, window.location.href);
        playerUrl.searchParams.set('video', video.src);
        if (isMixRecommendation) {
            playerUrl.searchParams.set('shuffle', '1');
            card.setAttribute('aria-label', `Mix recommendation: ${video.title} by ${video.channel}`);
        }
        card.className = isMixRecommendation ? 'video-card video-card-mix' : 'video-card';
        card.href = playerUrl.href;
        card.dataset.videoId = video.id;
        card.dataset.tag = video.tag;
        card.dataset.searchTitle = video.title.toLowerCase();
        card.dataset.searchTags = Array.isArray(video.tags)
            ? video.tags.join(' ').toLowerCase()
            : '';

        const thumbnail = document.createElement('img');
        thumbnail.src = video.thumbnail;
        thumbnail.alt = `Thumbnail for ${video.title}`;
        thumbnail.loading = 'lazy';

        const thumbnailGlow = thumbnail.cloneNode();
        thumbnailGlow.className = 'thumbnail-glow';
        thumbnailGlow.alt = '';
        thumbnailGlow.setAttribute('aria-hidden', 'true');
        thumbnailGlow.draggable = false;

        const title = document.createElement('h2');
        title.className = 'video-card-title';
        title.textContent = video.title;

        const channel = document.createElement('p');
        channel.className = 'video-card-channel';
        channel.textContent = video.channel;

        card.append(thumbnailGlow, thumbnail, title, channel);
        return card;
    }

    const videoCards = [];
    let selectedHomeTag = 'all';

    window.videoCatalog.forEach(video => {
        if (
            !video ||
            typeof video.id !== 'string' ||
            typeof video.tag !== 'string' ||
            (tagButtons.length > 0 && !videoTagValues.has(video.tag)) ||
            typeof video.src !== 'string' ||
            typeof video.title !== 'string' ||
            typeof video.channel !== 'string' ||
            typeof video.thumbnail !== 'string'
        ) {
            throw new TypeError('Video catalog entries must include an id, source, title, channel, and thumbnail.');
        }

        if (
            (!watchedOnly || watchedVideoIds.has(video.id)) &&
            (!likedOnly || loadVideoReactions(video.src).liked) &&
            (!savedOnly || savedVideoIds.has(video.id))
        ) {
            videoCards.push(createVideoCard(video));
        }
    });

    const isHomePage = !document.body.classList.contains('header-only-page');
    if (isHomePage) {
        const mixCandidates = window.videoCatalog.filter(
            video => video.recommended && video.inPlaylist && Math.random() < 0.15
        );
        for (let index = mixCandidates.length - 1; index > 0; index--) {
            const randomIndex = Math.floor(Math.random() * (index + 1));
            [mixCandidates[index], mixCandidates[randomIndex]] = [
                mixCandidates[randomIndex],
                mixCandidates[index]
            ];
        }

        mixCandidates.slice(0, 3).forEach(video => {
            const mixCard = createVideoCard(video, true);
            const insertionIndex = Math.floor(Math.random() * (videoCards.length + 1));
            videoCards.splice(insertionIndex, 0, mixCard);
        });

        appendItemsInBatches(videoGrid, videoCards, card => {
            card.hidden = selectedHomeTag !== 'all' && card.dataset.tag !== selectedHomeTag;
        });
    } else {
        const fragment = document.createDocumentFragment();
        videoCards.forEach(card => fragment.append(card));
        videoGrid.replaceChildren(fragment);
    }

    if ((watchedOnly || likedOnly || savedOnly) && !videoGrid.querySelector('.video-card')) {
        const emptyState = document.createElement('p');
        emptyState.className = 'search-empty-state';
        emptyState.setAttribute('role', 'status');
        emptyState.textContent = watchedOnly
            ? 'No videos watched this session yet.'
            : likedOnly
                ? 'No liked videos yet.'
                : 'No saved videos yet.';
        videoGrid.append(emptyState);
    }

    function applyTagFilter(value) {
        selectedHomeTag = value;
        videoGrid.querySelectorAll('.video-card').forEach(card => {
            card.hidden = value !== 'all' && card.dataset.tag !== value;
        });
        tagButtons.forEach(button => {
            button.setAttribute('aria-pressed', String(button.value === value));
        });
        localStorage.setItem('toob:selected-tag', value);
    }

    tagButtons.forEach(button => {
        button.addEventListener('click', () => applyTagFilter(button.value));
    });

    if (tagButtons.length > 0) {
        const savedTag = localStorage.getItem('toob:selected-tag');
        if (savedTag && (savedTag === 'all' || videoTagValues.has(savedTag))) {
            applyTagFilter(savedTag);
        }
    }
}

        window.openHomeSideheader = openHomeSideheader;
        window.closeHomeSideheader = closeHomeSideheader;
    })();
} else if (document.getElementById('main-video')) {
    (() => {
const mainVideo = document.getElementById('main-video');
const ambientVideo = document.querySelector('.ambient-video');
const videoTitle = document.getElementById('video-title');
const channelName = document.getElementById('channel-name');
const videoPlayer = document.querySelector('.video-player');
const playlistContainer = document.getElementById('video-feed');
const playlistToggle = document.getElementById('playlist-toggle');
const viewElement = document.querySelector('.viewercount h5');
const dateElement = document.querySelector('.date h5');
const videoDescriptionElement = document.getElementById('video-description-text');
const videoTagsElement = document.getElementById('video-tags');
const channelAvatarElement = document.getElementById('channel-avatar');
const channelSubscribersElement = document.getElementById('channel-subscribers');
const description = document.querySelector('.desc');
const descriptionToggle = document.querySelector('.desc-toggle');
const theaterMenuToggle = document.querySelector('.channelmenu');
const theaterMenu = document.getElementById('theater-options-menu');
const urlParams = new URLSearchParams(window.location.search);
const selectedSrc = urlParams.get('video');
const videoCatalog = window.videoCatalog;

if (theaterMenuToggle && theaterMenu) {
    function closeTheaterMenu() {
        theaterMenu.hidden = true;
        theaterMenuToggle.setAttribute('aria-expanded', 'false');
    }

    theaterMenuToggle.addEventListener('click', () => {
        const isOpen = theaterMenuToggle.getAttribute('aria-expanded') === 'true';
        theaterMenu.hidden = isOpen;
        theaterMenuToggle.setAttribute('aria-expanded', String(!isOpen));
    });

    document.addEventListener('click', event => {
        if (
            event.target instanceof Element &&
            !theaterMenuToggle.contains(event.target) &&
            !theaterMenu.contains(event.target)
        ) {
            closeTheaterMenu();
        }
    });

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && theaterMenuToggle.getAttribute('aria-expanded') === 'true') {
            closeTheaterMenu();
            theaterMenuToggle.focus();
        }
    });
}

if (!Array.isArray(videoCatalog) || videoCatalog.length === 0) {
    throw new Error('Video catalog is missing or empty. Check videos.js.');
}

const videoIds = new Set();
const videoSources = new Set();
videoCatalog.forEach(video => {
    if (
        !video ||
        typeof video.id !== 'string' ||
        typeof video.src !== 'string' ||
        typeof video.title !== 'string' ||
        typeof video.channel !== 'string' ||
        typeof video.thumbnail !== 'string' ||
        videoIds.has(video.id) ||
        videoSources.has(video.src)
    ) {
        throw new TypeError('Video catalog entries must have unique ids and sources, plus title, channel, and thumbnail.');
    }
    if (
        !Number.isSafeInteger(video.likeCount) ||
        video.likeCount < 0 ||
        !Number.isSafeInteger(video.subscribers) ||
        video.subscribers < 0 ||
        !Number.isSafeInteger(video.views) ||
        video.views < 0 ||
        typeof video.published !== 'string' ||
        Number.isNaN(Date.parse(video.published)) ||
        !Array.isArray(video.tags) ||
        !video.tags.every(tag => typeof tag === 'string')
    ) {
        throw new TypeError('Video catalog entries must include valid stats, a publish date, and hashtags.');
    }
    videoIds.add(video.id);
    videoSources.add(video.src);
});

mainVideo.addEventListener('play', () => {
    const currentSource = mainVideo.currentSrc || mainVideo.src;
    const watchedVideo = videoCatalog.find(video =>
        new URL(video.src, document.baseURI).href === currentSource
    );
    if (!watchedVideo) {
        console.error('Cannot record watched video: the current source is missing from the video catalog.', currentSource);
        return;
    }

    markVideoWatched(watchedVideo.id);
});

function createVideoCard(video, cardClass) {
    const card = document.createElement('div');
    card.className = cardClass;
    card.dataset.src = video.src;
    card.dataset.title = video.title;
    card.dataset.tag = video.tag;

    if (cardClass === 'rec-item') {
        card.id = `rec-item-${video.id}`;
    }

    const thumbnail = document.createElement('span');
    thumbnail.className = 'video-index';
    const image = document.createElement('img');
    image.src = video.thumbnail;
    image.alt = '';
    thumbnail.append(image);

    const name = document.createElement('p');
    name.className = 'video-name';
    if (cardClass === 'playlist-item') {
        const channel = document.createElement('b');
        channel.textContent = video.channel;
        name.append(
            document.createTextNode(video.title),
            document.createElement('br'),
            channel
        );
    } else {
        const title = document.createElement('span');
        title.className = 'rec-title';
        title.textContent = video.title;
        const channel = document.createElement('b');
        channel.className = 'rec-artist';
        channel.textContent = video.channel;
        name.append(title, channel);
    }

    card.append(thumbnail, name);
    return card;
}

function shuffleItems(items) {
    for (let i = items.length - 1; i > 0; i--) {
        const randomIndex = Math.floor(Math.random() * (i + 1));
        [items[i], items[randomIndex]] = [items[randomIndex], items[i]];
    }
    return items;
}

function addRecThumbnailGlow(item) {
    if (item.querySelector('.thumbnail-glow')) return;

    const thumbnail = item.querySelector('.video-index img');
    if (!thumbnail) {
        console.warn('Thumbnail glow skipped: row has no thumbnail.', item);
        return;
    }

    const glow = thumbnail.cloneNode();
    glow.className = 'thumbnail-glow';
    glow.alt = '';
    glow.setAttribute('aria-hidden', 'true');
    glow.draggable = false;
    item.prepend(glow);
}

function renderVideoCatalog() {
    const playlistItemsContainer = document.getElementById('playlist-items');
    if (playlistItemsContainer) {
        const playlistVideos = videoCatalog.filter(video => video.inPlaylist);
        const selectedVideo = videoCatalog.find(video => video.src === selectedSrc);
        if (
            selectedVideo &&
            !playlistVideos.some(video => video.src === selectedVideo.src)
        ) {
            playlistVideos.push(selectedVideo);
        }

        shuffleItems(playlistVideos);
        const playlistLimit = Math.min(
            playlistVideos.length,
            Math.floor(Math.random() * 4) + 12
        );
        const selectedIndex = playlistVideos.findIndex(
            video => video.src === selectedSrc
        );
        if (selectedIndex >= playlistLimit && playlistLimit > 0) {
            [playlistVideos[playlistLimit - 1], playlistVideos[selectedIndex]] = [
                playlistVideos[selectedIndex],
                playlistVideos[playlistLimit - 1]
            ];
        }

        playlistVideos.slice(0, playlistLimit).forEach(video => {
            playlistItemsContainer.append(
                createVideoCard(video, 'playlist-item')
            );
        });
    }

    const recommendationsContainer = document.querySelector('.rec');
    if (!recommendationsContainer) {
        console.error('Cannot render video recommendations: recommendation container was not found.');
        return;
    }

    const recommendedVideos = videoCatalog.filter(video => video.recommended);
    const mixVideos = shuffleItems(recommendedVideos.slice()).slice(0, 2);
    if (mixVideos.length < 2) {
        console.error('Cannot render two Mix cards: fewer than two recommended videos are available.');
    }

    const recommendationItems = [];
    mixVideos.forEach((mixVideo, index) => {
        const mixLink = document.createElement('a');
        mixLink.className = 'playlist-thumbnail';
        mixLink.id = `mix-0${index + 1}`;
        mixLink.href = 'aproject(2).html';
        mixLink.dataset.src = mixVideo.src;
        mixLink.dataset.title = mixVideo.title;
        mixLink.dataset.tag = mixVideo.tag;

        const thumbnail = document.createElement('span');
        thumbnail.className = 'video-index';
        const image = document.createElement('img');
        image.src = mixVideo.thumbnail;
        image.alt = '';
        thumbnail.append(image);

        const name = document.createElement('p');
        name.className = 'video-name';
        const title = document.createElement('span');
        title.className = 'rec-title';
        title.textContent = mixVideo.title;
        const channel = document.createElement('b');
        channel.className = 'rec-artist';
        channel.textContent = mixVideo.channel;
        name.append(title, channel);
        mixLink.append(thumbnail, name);
        recommendationItems.push(mixLink);
    });

    const shuffledRecommendations = shuffleItems(recommendedVideos.slice());
    const selectedRecommendationIndex = shuffledRecommendations.findIndex(
        video => video.src === selectedSrc
    );
    if (selectedRecommendationIndex > 0) {
        shuffledRecommendations.unshift(
            shuffledRecommendations.splice(selectedRecommendationIndex, 1)[0]
        );
    }

    shuffledRecommendations.forEach(video => {
        recommendationItems.push(createVideoCard(video, 'rec-item'));
    });

    appendItemsInBatches(recommendationsContainer, recommendationItems, item => {
        if (item.classList.contains('rec-item')) {
            addRecThumbnailGlow(item);
        }
        item.hidden = activeVideoTagFilter !== 'all' && item.dataset.tag !== activeVideoTagFilter;
    });
}

renderVideoCatalog();

document.querySelectorAll('.playlist-thumbnail[id][data-src]').forEach(mix => {
    const target = new URL(mix.getAttribute('href'), window.location.href);
    target.searchParams.set('video', mix.dataset.src);
    target.searchParams.set('shuffle', '1');
    mix.href = target.href;
});

if (urlParams.get('shuffle') === '1') {
    const itemsContainer = playlistContainer && playlistContainer.querySelector('.playlist-items');

    if (!itemsContainer) {
        console.error('Cannot shuffle Mix: playlist items container was not found.');
    } else {
        const items = Array.from(itemsContainer.querySelectorAll('.playlist-item'));

        if (!items.length) {
            console.error('Cannot shuffle Mix: playlist contains no videos.');
        } else {
            shuffleItems(items);

            const selectedIndex = items.findIndex(item => item.dataset.src === selectedSrc);
            if (selectedIndex > 0) {
                items.unshift(items.splice(selectedIndex, 1)[0]);
            }

            items.forEach(item => itemsContainer.appendChild(item));
        }
    }
}

const playlistItems = document.querySelectorAll('.playlist-container .playlist-item');
let fullViewsText = '';
let compactViewsText = '';
let fullDateText = '';
let relativeDateText = '';

document.querySelectorAll('.playlist-item, .rec-item').forEach(addRecThumbnailGlow);

if (ambientVideo) {
    ambientVideo.muted = true;
    ambientVideo.loop = true;
    ambientVideo.playsInline = true;

    ambientVideo.addEventListener('loadeddata', () => {
        ambientVideo.classList.add('is-ready');
    });

    mainVideo.addEventListener('play', () => {
        if (document.body.classList.contains('theater-mode-disabled')) return;
        ambientVideo.play().catch(error => {
            console.error('Could not play ambient video:', error);
        });
    });

    mainVideo.addEventListener('pause', () => {
        ambientVideo.pause();
    });

    const syncAmbientTime = () => {
        if (
            ambientVideo.readyState >= 2 &&
            Math.abs(ambientVideo.currentTime - mainVideo.currentTime) > 0.25
        ) {
            ambientVideo.currentTime = mainVideo.currentTime;
        }
    };

    mainVideo.addEventListener('timeupdate', syncAmbientTime);
    mainVideo.addEventListener('seeked', syncAmbientTime);
}


function changeVideo(item) {
    playlistItems.forEach(video => video.classList.remove('active'));
    item.classList.add('active');

    const videoSrc = item.getAttribute('data-src');
    const videoData = videoCatalog.find(video => video.src === videoSrc);
    if (!videoData) {
        console.error('Cannot load selected video: its source is missing from the video catalog.', item);
        return;
    }

    updateVideoInfo(videoData);
    mainVideo.src = videoSrc;
    const fadeMs = 800; // Increase this for a longer fade
mainVideo.style.transition = '${fadems}ms ease  ';
mainVideo.style.opacity = '0';
mainVideo.src = videoSrc;
mainVideo.load();
mainVideo.dispatchEvent(new CustomEvent('videochange', { detail: { src: videoSrc } }));

if (ambientVideo) {
    ambientVideo.classList.remove('is-ready');
    ambientVideo.src = videoSrc;
    ambientVideo.load();
}

mainVideo.addEventListener('loadeddata', () => {
    mainVideo.style.opacity = '1';
    mainVideo.play().catch(error => console.error('Could not play video:', error));
}, { once: true });
}

function updateVideoInfo(video) {
    if (videoTitle) {
        videoTitle.textContent = video.title;
        document.title = `${video.title} | Toob`;
    } else {
        console.error('Cannot update video title: title element was not found.');
    }

    if (channelName) {
        channelName.textContent = video.channel;
    } else {
        console.error('Cannot update video channel: channel heading was not found.');
    }

    if (channelAvatarElement && typeof video.channelAvatar === 'string') {
        channelAvatarElement.src = video.channelAvatar;
    }
    if (viewElement && dateElement) {
        fullViewsText = Number.isFinite(video.views)
            ? `${video.views.toLocaleString()} views`
            : '';
        fullDateText = video.published || '';

        const count = Number(fullViewsText.replace(/[^\d]/g, ''));
        compactViewsText = Number.isFinite(count)
            ? shortViews(count)
            : fullViewsText;

        const published = new Date(fullDateText);
        if (!Number.isNaN(published.getTime())) {
            const days = Math.max(
                0,
                Math.floor((Date.now() - published.getTime()) / 86400000)
            );
            relativeDateText = days >= 365 ? `${Math.floor(days / 365)}yr`
                : days >= 30 ? `${Math.floor(days / 30)}months`
                : days >= 7 ? `${Math.floor(days / 7)}weeks`
                : `${days}days`;
        } else {
            relativeDateText = fullDateText;
        }

        const expanded = description && description.classList.contains('is-expanded');
        viewElement.textContent = expanded ? fullViewsText : compactViewsText;
        dateElement.textContent = expanded ? fullDateText : relativeDateText;
    }

    if (videoTagsElement) {
        videoTagsElement.replaceChildren();
        (Array.isArray(video.tags) ? video.tags : []).forEach((tag, index) => {
            if (index > 0) videoTagsElement.append(document.createTextNode(' '));
            const link = document.createElement('a');
            const searchUrl = new URL('aproject(4).html', window.location.href);
            searchUrl.searchParams.set('q', tag);
            link.href = searchUrl.href;
            link.textContent = tag;
            videoTagsElement.append(link);
        });
    }

    if (videoDescriptionElement) {
        videoDescriptionElement.replaceChildren();
        String(video.description || '')
            .split(/\n\s*\n/)
            .forEach((paragraph, index) => {
                if (index > 0) {
                    videoDescriptionElement.append(
                        document.createElement('br'),
                        document.createElement('br')
                    );
                }
                videoDescriptionElement.append(document.createTextNode(paragraph));
            });
    }
}


playlistItems.forEach(item => {
    item.addEventListener('click', () => {
        const url = new URL(window.location.href);
        url.searchParams.set('video', item.dataset.src);
        window.location.href = url.href; // Reloads the page
    });
});

const recommendationList = document.querySelector('.rec');
if (recommendationList) {
    recommendationList.addEventListener('click', event => {
        const item = event.target instanceof Element
            ? event.target.closest('.rec-item[data-src]')
            : null;
        if (!item || !recommendationList.contains(item)) return;

        const url = new URL('aproject(3).html', window.location.href);
        url.searchParams.set('video', item.dataset.src);
        window.location.href = url.href;
    });
}

let selectedItem;

if (playlistItems.length) {
    selectedItem =
        Array.from(playlistItems).find(item => item.dataset.src === selectedSrc) ||
        playlistItems[0];
    changeVideo(selectedItem);
} else {
    const recommendationItems = Array.from(
        document.querySelectorAll('.rec-item[data-src]')
    );
    selectedItem =
        recommendationItems.find(item => item.dataset.src === selectedSrc) ||
        recommendationItems.find(item => item.dataset.src === mainVideo.getAttribute('src')) ||
        recommendationItems[0];

    if (!selectedItem) {
        console.error('Cannot load selected video: no recommendation matches the requested source.');
    } else {
        const videoData = videoCatalog.find(video => video.src === selectedItem.dataset.src);
        if (!videoData) {
            console.error('Cannot load selected video: its source is missing from the video catalog.', selectedItem);
        } else {
            mainVideo.src = videoData.src;
            updateVideoInfo(videoData);
        }
        mainVideo.load();

        if (ambientVideo) {
            ambientVideo.src = mainVideo.src;
            ambientVideo.load();
        }
    }
}

if (playlistItems.length) {
    mainVideo.addEventListener('ended', () => {
        const currentIndex = Array.from(playlistItems)
            .findIndex(item => item.classList.contains('active'));
        const nextIndex = currentIndex + 1;
        changeVideo(nextIndex < playlistItems.length
            ? playlistItems[nextIndex]
            : playlistItems[0]);
    });
}

const videoLikeButton = document.querySelector('.rightside .btnlike');
const videoHeartbreakButton = document.querySelector('.rightside .btnunlike');
const videoLikeCountElement = document.getElementById('video-like-count');
const saveVideoButton = document.querySelector('.rightside .save-video-button');
const subscribeButton = document.querySelector('.subscribe-button');
let reactionVideoSrc = '';
let currentSavedVideoId = '';
let currentSubscribedVideoId = '';
let currentVideoReactions = { liked: false, heartbroken: false };

function renderVideoReactions(reactions) {
    if (!videoLikeButton || !videoHeartbreakButton) {
        console.error('Cannot render video reactions: reaction buttons were not found.');
        return;
    }
    if (!videoLikeCountElement) {
        console.error('Cannot render video like count: the count element was not found.');
        return;
    }

    const video = videoCatalog.find(entry => entry.src === reactionVideoSrc);
    if (!video || !Number.isSafeInteger(video.likeCount) || video.likeCount < 0) {
        console.error('Cannot render video like count: a valid count is missing from the catalog.', reactionVideoSrc);
        return;
    }

    const likeCount = video.likeCount + Number(reactions.liked);
    videoLikeCountElement.textContent = shortViews(likeCount);
    videoLikeCountElement.setAttribute('aria-label', `${likeCount.toLocaleString()} likes`);
    videoLikeButton.setAttribute('aria-pressed', String(reactions.liked));
    videoLikeButton.setAttribute('aria-label', reactions.liked ? 'Unlike' : 'Like');
    videoHeartbreakButton.setAttribute('aria-pressed', String(reactions.heartbroken));
    videoHeartbreakButton.setAttribute(
        'aria-label',
        reactions.heartbroken ? 'Mend heart' : 'Break heart'
    );
}

function renderSaveVideoButton(videoSrc) {
    if (!saveVideoButton) {
        console.error('Cannot render saved-video control: the save button was not found.');
        return;
    }

    const video = videoCatalog.find(entry => entry.src === videoSrc);
    if (!video) {
        console.error('Cannot render saved-video control: the current video is missing from the catalog.', videoSrc);
        return;
    }

    currentSavedVideoId = video.id;
    const isSaved = getSavedVideoIds().has(video.id);
    saveVideoButton.setAttribute('aria-pressed', String(isSaved));
    saveVideoButton.setAttribute('aria-label', isSaved ? 'Remove from saved videos' : 'Save video');

    const label = saveVideoButton.querySelector('.save-label');
    if (!label) {
        console.error('Cannot render saved-video control: its label is missing.');
        return;
    }

    label.textContent = isSaved ? 'Saved' : 'Save';
}

function renderSubscribeButton(videoSrc) {
    if (!subscribeButton) {
        console.error('Cannot render subscription control: the subscribe button was not found.');
        return;
    }

    const video = videoCatalog.find(entry => entry.src === videoSrc);
    if (!video) {
        console.error('Cannot render subscription control: the current video is missing from the catalog.', videoSrc);
        return;
    }

    currentSubscribedVideoId = video.id;
    const isSubscribed = getSubscribedVideoIds().has(video.id);
    if (!Number.isSafeInteger(video.subscribers) || video.subscribers < 0) {
        console.error('Cannot render subscriber count: a valid count is missing from the catalog.', video);
        return;
    }
    if (channelSubscribersElement) {
        const subscriberCount = video.subscribers + Number(isSubscribed);
        channelSubscribersElement.textContent = shortViews(subscriberCount);
        channelSubscribersElement.setAttribute(
            'aria-label',
            `${subscriberCount.toLocaleString()} subscribers`
        );
    }
    subscribeButton.setAttribute('aria-pressed', String(isSubscribed));
    subscribeButton.setAttribute(
        'aria-label',
        isSubscribed ? 'Unsubscribe from this video' : 'Subscribe to this video'
    );
    subscribeButton.textContent = isSubscribed ? 'Subscribed' : 'Subscribe';
}

function saveVideoReactions() {
    try {
        localStorage.setItem(
            `toob:video-reactions:${reactionVideoSrc}`,
            JSON.stringify(currentVideoReactions)
        );
    } catch (error) {
        console.error('Could not save reactions for this video:', error);
    }
}

function showVideoReactions(videoSrc) {
    if (!videoSrc) {
        console.error('Cannot load video reactions: the selected video source is missing.');
        return;
    }

    reactionVideoSrc = videoSrc;
    currentVideoReactions = loadVideoReactions(videoSrc);
    renderVideoReactions(currentVideoReactions);
}

function toggleVideoReaction(reaction) {
    if (!reactionVideoSrc) {
        console.error('Cannot update video reaction: the selected video source is missing.');
        return;
    }

    const isPressed = reaction === 'like'
        ? currentVideoReactions.liked
        : currentVideoReactions.heartbroken;
    const shouldPress = !isPressed;

    currentVideoReactions = {
        liked: reaction === 'like' && shouldPress,
        heartbroken: reaction === 'heartbreak' && shouldPress
    };
    renderVideoReactions(currentVideoReactions);
    saveVideoReactions();
}

if (videoLikeButton && videoHeartbreakButton) {
    videoLikeButton.addEventListener('click', () => toggleVideoReaction('like'));
    videoHeartbreakButton.addEventListener('click', () => toggleVideoReaction('heartbreak'));
} else {
    console.error('Cannot initialize video reactions: reaction buttons were not found.');
}

if (saveVideoButton) {
    saveVideoButton.addEventListener('click', () => {
        if (!currentSavedVideoId) {
            console.error('Cannot toggle saved video: the selected video is missing.');
            return;
        }
        toggleSavedVideo(currentSavedVideoId);
        renderSaveVideoButton(reactionVideoSrc);
    });
} else {
    console.error('Cannot initialize saved-video control: the save button was not found.');
}

if (subscribeButton) {
    subscribeButton.addEventListener('click', () => {
        if (!currentSubscribedVideoId) {
            console.error('Cannot toggle subscription: the selected video is missing.');
            return;
        }

        toggleSubscribedVideo(currentSubscribedVideoId);
        renderSubscribeButton(reactionVideoSrc);
    });
} else {
    console.error('Cannot initialize subscription control: the subscribe button was not found.');
}

mainVideo.addEventListener('videochange', event => {
    if (!event.detail || !event.detail.src) {
        console.error('Cannot update video reactions: video change source was not provided.');
        return;
    }
    showVideoReactions(event.detail.src);
    renderSaveVideoButton(event.detail.src);
    renderSubscribeButton(event.detail.src);
});

const initialVideoSrc = selectedItem ? selectedItem.dataset.src : mainVideo.getAttribute('src');
showVideoReactions(initialVideoSrc);
renderSaveVideoButton(initialVideoSrc);
renderSubscribeButton(initialVideoSrc);

const offcanvas = document.getElementById("offcanvas");
const overlay = document.getElementById("overlay");
function openmenu(){
    offcanvas.classList.add("active");
    overlay.classList.add("active")
}function closemenu(){
    offcanvas.classList.remove("active");
    overlay.classList.remove("active")
}

const closeMenuButton = document.querySelector('.close');
if (closeMenuButton) {
    closeMenuButton.addEventListener('click', closemenu);
}

const playPauseButton = document.getElementById('play-pause');
const seekBar = document.getElementById('seek-bar');
const timeDisplay = document.getElementById('time-display');
const volumeToggleButton = document.getElementById('volume-toggle');
const volumeSlider = document.getElementById('volume-slider');
const fullscreenButton = document.getElementById('fullscreen-toggle');

function toggleVideoPlayback() {
    if (mainVideo.paused) {
        mainVideo.play().catch(error => console.error('Could not play video:', error));
    } else {
        mainVideo.pause();
    }
}

function toggleVideoFullscreen() {
    if (document.fullscreenElement === videoPlayer) {
        if (typeof document.exitFullscreen !== 'function') {
            console.error('Fullscreen cannot be exited by this browser.');
            return;
        }
        document.exitFullscreen().catch(error => {
            console.error('Could not exit fullscreen:', error);
        });
    } else if (typeof videoPlayer.requestFullscreen === 'function') {
        videoPlayer.requestFullscreen().catch(error => {
            console.error('Could not enter fullscreen:', error);
        });
    } else {
        console.error('Fullscreen is not supported by this browser.');
    }
}

if (volumeToggleButton && volumeSlider) {
    let lastVolume = mainVideo.volume || 1;

    function updateVolumeControls() {
        const isMuted = mainVideo.muted || mainVideo.volume === 0;
        const volumeLevel = isMuted
            ? 'muted'
            : mainVideo.volume <= 0.33
                ? 'low'
                : mainVideo.volume <= 0.66
                    ? 'medium'
                    : 'high';
        volumeSlider.value = mainVideo.volume;
        const label = isMuted ? 'Unmute' : 'Mute';
        volumeToggleButton.dataset.volumeLevel = volumeLevel;
        volumeToggleButton.setAttribute('aria-label', `${label} video`);
        volumeToggleButton.setAttribute('aria-pressed', String(isMuted));
    }

    function changeVolumeBy(delta) {
        const volume = Math.max(0, Math.min(1, mainVideo.volume + delta));
        mainVideo.volume = volume;
        if (volume > 0) {
            lastVolume = volume;
            mainVideo.muted = false;
        } else {
            mainVideo.muted = true;
        }
        updateVolumeControls();
    }

    volumeToggleButton.addEventListener('click', () => {
        if (mainVideo.muted || mainVideo.volume === 0) {
            if (mainVideo.volume === 0) {
                mainVideo.volume = lastVolume;
            }
            mainVideo.muted = false;
        } else {
            lastVolume = mainVideo.volume;
            mainVideo.muted = true;
        }
        updateVolumeControls();
    });

    volumeSlider.addEventListener('input', () => {
        const volume = Number(volumeSlider.value);
        mainVideo.volume = volume;
        if (volume > 0) {
            lastVolume = volume;
            mainVideo.muted = false;
        } else {
            mainVideo.muted = true;
        }
        updateVolumeControls();
    });

    document.addEventListener('keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;

        const target = event.target;
        if (
            target instanceof Element &&
            (target.isContentEditable || target.closest('input, textarea, select, button, a'))
        ) {
            return;
        }

        if (event.code === 'Space') {
            event.preventDefault();
            if (!event.repeat) toggleVideoPlayback();
        } else if (event.key.toLowerCase() === 'f') {
            event.preventDefault();
            if (!event.repeat) toggleVideoFullscreen();
        } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault();
            if (!Number.isFinite(mainVideo.duration) || mainVideo.duration <= 0) return;

            const direction = event.key === 'ArrowRight' ? 1 : -1;
            const currentTime = Number.isFinite(mainVideo.currentTime) ? mainVideo.currentTime : 0;
            mainVideo.currentTime = Math.max(
                0,
                Math.min(mainVideo.duration, currentTime + direction * 5)
            );
        } else if (
            event.key === '+' ||
            (event.key === '=' && event.shiftKey) ||
            event.code === 'NumpadAdd'
        ) {
            event.preventDefault();
            changeVolumeBy(0.05);
        } else if (event.key === '-' || event.code === 'NumpadSubtract') {
            event.preventDefault();
            changeVolumeBy(-0.05);
        }
    });

    mainVideo.addEventListener('volumechange', updateVolumeControls);
    updateVolumeControls();
}

if (playPauseButton && seekBar && timeDisplay) {
    function formatTime(seconds) {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = Math.floor(seconds % 60);
        return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`;
    }

    function updateControls() {
        const duration = Number.isFinite(mainVideo.duration) ? mainVideo.duration : 0;
        const currentTime = Number.isFinite(mainVideo.currentTime) ? mainVideo.currentTime : 0;

        seekBar.max = duration;
        seekBar.value = currentTime;
        timeDisplay.textContent = `${formatTime(currentTime)} / ${formatTime(duration)}`;
        const state = mainVideo.paused ? 'paused' : 'playing';
        playPauseButton.dataset.state = state;
        playPauseButton.setAttribute(
            'aria-label',
            mainVideo.paused ? 'Play video' : 'Pause video'
        );
    }

    playPauseButton.addEventListener('click', toggleVideoPlayback);

    seekBar.addEventListener('input', () => {
        mainVideo.currentTime = Number(seekBar.value);
    });

    ['play', 'pause', 'ended', 'timeupdate', 'loadedmetadata'].forEach(eventName => {
        mainVideo.addEventListener(eventName, updateControls);
    });
    updateControls();
}

if (fullscreenButton) {
    function updateFullscreenButton() {
        const isFullscreen = document.fullscreenElement === videoPlayer;
        fullscreenButton.setAttribute('aria-pressed', String(isFullscreen));
        fullscreenButton.setAttribute(
            'aria-label',
            isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'
        );
    }

    fullscreenButton.addEventListener('click', toggleVideoFullscreen);

    document.addEventListener('fullscreenchange', updateFullscreenButton);
    updateFullscreenButton();
}

let videoClickTimeout = null;

videoPlayer.addEventListener('click', event => {
    if (videoClickTimeout !== null) {
        clearTimeout(videoClickTimeout);
        videoClickTimeout = null;
    }
    if (
        event.button !== 0 ||
        (event.target instanceof Element && event.target.closest('.custom-controls'))
    ) {
        return;
    }

    if (event.detail > 1) return;

    videoClickTimeout = setTimeout(() => {
        videoClickTimeout = null;
        toggleVideoPlayback();
    }, 300);
});

videoPlayer.addEventListener('dblclick', event => {
    if (
        event.button !== 0 ||
        (event.target instanceof Element && event.target.closest('.custom-controls'))
    ) {
        return;
    }

    if (videoClickTimeout !== null) {
        clearTimeout(videoClickTimeout);
        videoClickTimeout = null;
    }
    event.preventDefault();
    toggleVideoFullscreen();
});

const playlist = document.querySelector('.playlist-container');

if (videoPlayer && playlist) {
    const syncPlaylistHeight = () => {
        if (!playlist.classList.contains('collapsed')) {
            playlist.style.height = `${videoPlayer.getBoundingClientRect().height}px`;
        }
    };

    new ResizeObserver(syncPlaylistHeight).observe(videoPlayer);
    syncPlaylistHeight();
}

mainVideo.addEventListener('loadedmetadata', () => {
    if (mainVideo.videoWidth && mainVideo.videoHeight) {
        videoPlayer.style.aspectRatio =
            `${mainVideo.videoWidth} / ${mainVideo.videoHeight}`;
    }
});

const tagScroller = document.querySelector('.tag');
const tagWrap = document.querySelector('.tag-wrap');
const tagButtons = [...document.querySelectorAll('.tags button[value]')];
const videoTagValues = new Set(
    tagButtons.map(button => button.value).filter(value => value !== 'all')
);

if (tagScroller) {
    let isDragging = false;
    let startX = 0;
    let startScrollLeft = 0;

    tagScroller.addEventListener('pointerdown', event => {
        if (event.target instanceof Element && event.target.closest('.tags button[value]')) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;

        isDragging = true;
        startX = event.clientX;
        startScrollLeft = tagScroller.scrollLeft;
        tagScroller.setPointerCapture(event.pointerId);
    });

    tagScroller.addEventListener('pointermove', event => {
        if (isDragging) {
            tagScroller.scrollLeft = startScrollLeft - (event.clientX - startX);
        }
    });

    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(eventName => {
        tagScroller.addEventListener(eventName, () => {
            isDragging = false;
        });
    });
}

const leftButton = document.querySelector('.leftbtn');
const rightButton = document.querySelector('.rightbtn');

if (tagScroller && tagWrap && leftButton && rightButton) {
    function updateArrowVisibility() {
        const maxScroll = tagScroller.scrollWidth - tagScroller.clientWidth;

        leftButton.classList.toggle('is-hidden', tagScroller.scrollLeft <= 1);
        rightButton.classList.toggle(
            'is-hidden',
            maxScroll <= 1 || tagScroller.scrollLeft >= maxScroll - 1
        );

        tagWrap.classList.toggle('has-left-overflow', tagScroller.scrollLeft > 1);
        tagWrap.classList.toggle(
            'has-right-overflow',
            maxScroll > 1 && tagScroller.scrollLeft < maxScroll - 1
        );
    }

    tagScroller.addEventListener('scroll', updateArrowVisibility);

    leftButton.addEventListener('click', () => {
        tagScroller.scrollBy({ left: -150, behavior: 'smooth' });
    });

    rightButton.addEventListener('click', () => {
        tagScroller.scrollBy({ left: 150, behavior: 'smooth' });
    });

    new ResizeObserver(updateArrowVisibility).observe(tagScroller);
    updateArrowVisibility();
}

function applyTagFilter(value) {
    activeVideoTagFilter = value;
    document.querySelectorAll(
        '.playlist-item, .rec-item, .playlist-thumbnail'
    ).forEach(item => {
        item.hidden = value !== 'all' && item.dataset.tag !== value;
    });
    tagButtons.forEach(button => {
        button.setAttribute('aria-pressed', String(button.value === value));
    });
    localStorage.setItem('toob:selected-tag', value);
}

tagButtons.forEach(button => {
    button.addEventListener('click', () => applyTagFilter(button.value));
});

const savedTag = localStorage.getItem('toob:selected-tag');
if (savedTag && (savedTag === 'all' || videoTagValues.has(savedTag))) {
    applyTagFilter(savedTag);
}

if (playlistContainer && playlistToggle) {
    playlistToggle.addEventListener('click', () => {
        const collapsed = playlistContainer.classList.toggle('collapsed');

        playlistToggle.setAttribute('aria-expanded', String(!collapsed));
        playlistToggle.setAttribute('aria-label', collapsed ? 'Open playlist' : 'Close playlist');
        playlistContainer.style.height = collapsed
            ? 'auto'
            : `${videoPlayer.getBoundingClientRect().height}px`;
    });
}

if (description && descriptionToggle) {
    descriptionToggle.addEventListener('click', () => {
        const expanded = description.classList.toggle('is-expanded');
        descriptionToggle.setAttribute('aria-expanded', String(expanded));
        descriptionToggle.textContent = expanded ? 'Show less' : 'Show more';

        if (viewElement && dateElement) {
            viewElement.textContent = expanded ? fullViewsText : compactViewsText;
            dateElement.textContent = expanded ? fullDateText : relativeDateText;
        }
    });
}

let commentVideoSrc = selectedItem
    ? selectedItem.dataset.src
    : mainVideo.getAttribute('src');
let commentStorageKey = `toob:video-comments:${commentVideoSrc}`;

function getVideoSeedComments(videoSrc) {
    const video = videoCatalog.find(entry => entry.src === videoSrc);
    return video && Array.isArray(video.comments)
        ? JSON.parse(JSON.stringify(video.comments))
        : [];
}

function hasValidCommentAvatar(avatar) {
    return avatar && typeof avatar === 'object' &&
        (typeof avatar.src === 'string' || typeof avatar.initials === 'string');
}

function getCurrentProfile() {
    const profile = window.toobProfile;
    return {
        name: profile && typeof profile.name === 'string' && profile.name.trim()
            ? profile.name.trim()
            : 'Your profile',
        avatar: profile && typeof profile.avatar === 'string' && profile.avatar
            ? profile.avatar
            : 'images/teto.png'
    };
}

function isValidCommentData(commentData) {
    return commentData &&
        typeof commentData.username === 'string' &&
        typeof commentData.text === 'string' &&
        hasValidCommentAvatar(commentData.avatar) &&
        (commentData.isOwn === undefined || typeof commentData.isOwn === 'boolean') &&
        Array.isArray(commentData.replies) &&
        commentData.replies.every(replyData =>
            replyData &&
            typeof replyData.text === 'string' &&
            (replyData.username === undefined || typeof replyData.username === 'string') &&
            hasValidCommentAvatar(replyData.avatar)
        );
}

function loadVideoComments() {
    try {
        const storedComments = localStorage.getItem(commentStorageKey);
        if (storedComments === null) {
            return getVideoSeedComments(commentVideoSrc);
        }

        const parsedComments = JSON.parse(storedComments);
        if (!Array.isArray(parsedComments) || !parsedComments.every(isValidCommentData)) {
            throw new TypeError('Saved comments have an invalid format.');
        }
        const profile = getCurrentProfile();
        let migrated = false;
        parsedComments.forEach(commentData => {
            if (commentData.isOwn === true || commentData.username === '@you') {
                if (
                    commentData.isOwn !== true ||
                    commentData.username !== profile.name ||
                    commentData.avatar.src !== 'profile' ||
                    commentData.avatar.alt !== profile.name
                ) {
                    commentData.isOwn = true;
                    commentData.username = profile.name;
                    commentData.avatar = { src: 'profile', alt: profile.name };
                    migrated = true;
                }
            }
        });
        if (migrated) {
            try {
                localStorage.setItem(commentStorageKey, JSON.stringify(parsedComments));
            } catch (error) {
                console.error('Could not save updated profile details for comments:', error);
            }
        }
        return parsedComments;
    } catch (error) {
        console.error('Could not load comments for this video:', error);
        return getVideoSeedComments(commentVideoSrc);
    }
}

let videoComments = loadVideoComments();

function saveVideoComments() {
    try {
        localStorage.setItem(commentStorageKey, JSON.stringify(videoComments));
    } catch (error) {
        console.error('Could not save comments for this video:', error);
    }
}

const commentsContainer = document.querySelector('.under');
const commentTemplate = document.getElementById('comment-template');
const commentForm = document.querySelector('.comment-form');

function createAvatar(avatar, imageClass, initialsClass) {
    if (avatar.src) {
        const image = document.createElement('img');
        image.className = imageClass;
        image.src = avatar.src === 'profile' ? getCurrentProfile().avatar : avatar.src;
        image.alt = avatar.alt || getCurrentProfile().name;
        return image;
    }

    const initials = document.createElement('span');
    initials.className = `${initialsClass} ${avatar.className}`;
    initials.setAttribute('role', 'img');
    initials.setAttribute('aria-label', avatar.label);
    initials.textContent = avatar.initials;
    return initials;
}

const commentDataByElement = new WeakMap();
let commentNumber = 0;

function renderVideoComments(videoSrc) {
    if (!commentsContainer || !commentTemplate) {
        console.error('Cannot render video comments: comment container or template was not found.');
        return;
    }

    if (videoSrc === commentVideoSrc) return;

    commentVideoSrc = videoSrc;
    commentStorageKey = `toob:video-comments:${commentVideoSrc}`;
    videoComments = loadVideoComments();

    Array.from(commentsContainer.children)
        .filter(element => element.classList.contains('comment'))
        .forEach(comment => comment.remove());

    commentNumber = 0;
    videoComments.forEach(commentData => {
        commentsContainer.append(createComment(commentData));
    });
}

function initializeCommentControls(comment) {
    const reactionGroup = comment.querySelector('.reaction-group');
    const likeButton = reactionGroup && reactionGroup.querySelector('.btnlike');
    const heartbreakButton = reactionGroup && reactionGroup.querySelector('.btnunlike');
    const replyToggle = comment.querySelector('.reply-toggle');
    const replies = comment.querySelector('.replies-section');
    const repliesClose = comment.querySelector('.replies-close');
    const replyButton = comment.querySelector('.replymini');
    const replyForm = comment.querySelector('.reply-form');
    const replyInput = replyForm && replyForm.querySelector('textarea');
    const replyAvatar = comment.querySelector('.reply-avatar');
    const replyCancel = comment.querySelector('.reply-cancel');
    const emojiToggle = comment.querySelector('.reply-emoji-toggle');
    const emojiPicker = comment.querySelector('.reply-emoji-picker');
    const repliesToggle = replyToggle;
    const repliesList = comment.querySelector('.replies-list');
    const noReplies = comment.querySelector('.no-replies');

    if (!likeButton || !heartbreakButton || !replies || !repliesClose || !replyButton || !replyForm || !replyInput || !replyAvatar || !replyCancel || !emojiToggle || !emojiPicker || !repliesToggle || !repliesList || !noReplies) {
        console.error('Comment controls are missing required elements.', comment);
        return;
    }

    const commentData = commentDataByElement.get(comment);
    if (!commentData) {
        console.error('Comment data is missing for its controls.', comment);
        return;
    }

    likeButton.addEventListener('click', () => {
        const isLiked = likeButton.getAttribute('aria-pressed') === 'true';
        if (!isLiked) {
            heartbreakButton.setAttribute('aria-pressed', 'false');
            heartbreakButton.setAttribute('aria-label', 'Break heart');
            commentData.heartbroken = false;
        }
        likeButton.setAttribute('aria-pressed', String(!isLiked));
        likeButton.setAttribute('aria-label', isLiked ? 'Like' : 'Unlike');
        commentData.liked = !isLiked;
        saveVideoComments();
    });

    heartbreakButton.addEventListener('click', () => {
        const isHeartbroken = heartbreakButton.getAttribute('aria-pressed') === 'true';
        if (!isHeartbroken) {
            likeButton.setAttribute('aria-pressed', 'false');
            likeButton.setAttribute('aria-label', 'Like');
            commentData.liked = false;
        }
        heartbreakButton.setAttribute('aria-pressed', String(!isHeartbroken));
        heartbreakButton.setAttribute('aria-label', isHeartbroken ? 'Break heart' : 'Mend heart');
        commentData.heartbroken = !isHeartbroken;
        saveVideoComments();
    });

    replyToggle.addEventListener('click', () => {
        const expanded = replyToggle.getAttribute('aria-expanded') === 'true';
        replyToggle.setAttribute('aria-expanded', String(!expanded));
        replies.hidden = expanded;
        comment.classList.toggle('replies-open', !expanded);
        if (!expanded) {
            repliesClose.focus();
        }
    });

    repliesClose.addEventListener('click', () => {
        replies.hidden = true;
        repliesToggle.setAttribute('aria-expanded', 'false');
        comment.classList.remove('replies-open');
        repliesToggle.focus();
    });

    const resizeReplyInput = () => {
        replyInput.style.height = 'auto';
        const bottomBorder = parseFloat(getComputedStyle(replyInput).borderBottomWidth) || 0;
        replyInput.style.height = `${replyInput.scrollHeight + bottomBorder}px`;
    };

    replyButton.addEventListener('click', () => {
        replyForm.hidden = false;
        replyButton.setAttribute('aria-expanded', 'true');
        replyInput.focus();
        resizeReplyInput();
    });

    replyCancel.addEventListener('click', () => {
        replyForm.reset();
        replyInput.setCustomValidity('');
        resizeReplyInput();
        replyForm.hidden = true;
        emojiPicker.hidden = true;
        emojiToggle.setAttribute('aria-expanded', 'false');
        replyButton.setAttribute('aria-expanded', 'false');
    });

    emojiToggle.addEventListener('click', () => {
        const expanded = emojiToggle.getAttribute('aria-expanded') === 'true';
        emojiToggle.setAttribute('aria-expanded', String(!expanded));
        emojiPicker.hidden = expanded;
    });

    emojiPicker.querySelectorAll('[data-emoji]').forEach(emojiButton => {
        emojiButton.addEventListener('click', () => {
            const start = replyInput.selectionStart;
            const end = replyInput.selectionEnd;
            replyInput.setRangeText(emojiButton.dataset.emoji, start, end, 'end');
            resizeReplyInput();
            replyInput.focus();
        });
    });

    replyInput.addEventListener('input', () => {
        replyInput.setCustomValidity('');
        resizeReplyInput();
    });

    replyForm.addEventListener('submit', event => {
        event.preventDefault();
        const replyText = replyInput.value.trim();

        if (!replyText) {
            replyInput.setCustomValidity('Please enter a reply.');
            replyInput.reportValidity();
            return;
        }

        const replyData = {
            text: replyText,
            avatar: {
                src: replyAvatar.src,
                alt: replyAvatar.alt
            }
        };
        commentData.replies.push(replyData);

        const reply = document.createElement('div');
        reply.className = 'reply-item';
        const avatar = document.createElement('img');
        avatar.className = 'reply-item-avatar';
        avatar.src = replyData.avatar.src;
        avatar.alt = replyData.avatar.alt;
        const text = document.createElement('p');
        text.textContent = replyText;
        reply.append(avatar, text);
        repliesList.append(reply);
        saveVideoComments();
        noReplies.hidden = true;
        replies.hidden = false;
        comment.classList.add('replies-open');
        repliesToggle.setAttribute('aria-expanded', 'true');
        repliesClose.focus();
        replyForm.reset();
        resizeReplyInput();
        replyForm.hidden = true;
        emojiPicker.hidden = true;
        emojiToggle.setAttribute('aria-expanded', 'false');
        replyButton.setAttribute('aria-expanded', 'false');
    });
}

function createComment(commentData) {
    const fragment = commentTemplate.content.cloneNode(true);
    const comment = fragment.querySelector('.comment');
    const number = ++commentNumber;
    const replyFormId = `reply-form-${number}`;
    const replyTextId = `reply-text-${number}`;
    const emojiPickerId = `reply-emoji-picker-${number}`;
    const repliesId = `comment-replies-${number}`;

    comment.classList.toggle('is-own-comment', commentData.isOwn === true);
    const avatarContainer = comment.querySelector('.coomment');
    const commentBody = comment.querySelector('.cumment');
    const nameElement = comment.querySelector('.name');
    if (commentData.isOwn) {
        commentBody.insertBefore(avatarContainer, nameElement);
    }
    avatarContainer.append(
        createAvatar(commentData.avatar, '', 'comment-avatar-initial')
    );
    nameElement.textContent = commentData.username;
    comment.querySelector('.comment-text').textContent = commentData.text;

    const replyButton = comment.querySelector('.replymini');
    replyButton.setAttribute('aria-controls', replyFormId);
    comment.querySelector('.reply-form').id = replyFormId;
    comment.querySelector('.reply-form textarea').id = replyTextId;

    const emojiPicker = comment.querySelector('.reply-emoji-picker');
    emojiPicker.id = emojiPickerId;
    comment.querySelector('.reply-emoji-toggle').setAttribute(
        'aria-controls',
        emojiPickerId
    );

    const repliesToggle = comment.querySelector('.reply-toggle');
    repliesToggle.setAttribute('aria-controls', repliesId);
    comment.querySelector('.replies-section').id = repliesId;

    const repliesList = comment.querySelector('.replies-list');
    const noReplies = comment.querySelector('.no-replies');
    noReplies.hidden = commentData.replies.length > 0;

    commentDataByElement.set(comment, commentData);
    comment.querySelector('.btnlike').setAttribute('aria-pressed', String(commentData.liked === true));
    comment.querySelector('.btnunlike').setAttribute('aria-pressed', String(commentData.heartbroken === true));

    commentData.replies.forEach(replyData => {
        const reply = document.createElement('div');
        reply.className = 'reply-item';
        reply.append(
            createAvatar(
                replyData.avatar,
                'reply-item-avatar',
                'reply-item-avatar reply-avatar-initial'
            )
        );

        const text = document.createElement('p');
        if (replyData.username) {
            const username = document.createElement('strong');
            username.textContent = replyData.username;
            text.append(username, document.createTextNode(` ${replyData.text}`));
        } else {
            text.textContent = replyData.text;
        }
        reply.append(text);
        repliesList.append(reply);
    });

    initializeCommentControls(comment);
    return comment;
}

if (!commentsContainer || !commentTemplate) {
    console.error('Comment container or template was not found.');
} else {
    videoComments.forEach(commentData => {
        commentsContainer.append(createComment(commentData));
    });

    mainVideo.addEventListener('videochange', event => {
        const videoSrc = event.detail && event.detail.src;
        if (typeof videoSrc !== 'string' || !videoSrc) {
            console.error('Cannot switch video comments: selected video source is missing.');
            return;
        }
        renderVideoComments(videoSrc);
    });
}

if (!commentsContainer || !commentTemplate || !commentForm) {
    console.error('Comment composer, container, or template was not found.');
} else {
    const commentInput = commentForm.querySelector('textarea');
    const commentAvatar = commentForm.querySelector('.reply-avatar');
    const emojiToggle = commentForm.querySelector('.reply-emoji-toggle');
    const emojiPicker = commentForm.querySelector('.reply-emoji-picker');

    if (!commentInput || !commentAvatar || !emojiToggle || !emojiPicker) {
        console.error('Comment composer controls are missing required elements.');
    } else {
        const resizeCommentInput = () => {
            commentInput.style.height = 'auto';
            const bottomBorder = parseFloat(getComputedStyle(commentInput).borderBottomWidth) || 0;
            commentInput.style.height = `${commentInput.scrollHeight + bottomBorder}px`;
        };

        commentInput.addEventListener('input', () => {
            commentInput.setCustomValidity('');
            resizeCommentInput();
        });

        emojiToggle.addEventListener('click', () => {
            const expanded = emojiToggle.getAttribute('aria-expanded') === 'true';
            emojiToggle.setAttribute('aria-expanded', String(!expanded));
            emojiPicker.hidden = expanded;
        });

        emojiPicker.querySelectorAll('[data-emoji]').forEach(emojiButton => {
            emojiButton.addEventListener('click', () => {
                const start = commentInput.selectionStart;
                const end = commentInput.selectionEnd;
                commentInput.setRangeText(emojiButton.dataset.emoji, start, end, 'end');
                resizeCommentInput();
                commentInput.focus();
            });
        });

        commentForm.addEventListener('submit', event => {
            event.preventDefault();
            const text = commentInput.value.trim();

            if (!text) {
                commentInput.setCustomValidity('Please enter a comment.');
                commentInput.reportValidity();
                return;
            }

            const commentData = {
                username: getCurrentProfile().name,
                text,
                isOwn: true,
                avatar: {
                    src: 'profile',
                    alt: getCurrentProfile().name
                },
                replies: []
            };
            const comment = createComment(commentData);
            commentsContainer.append(comment);
            videoComments.push(commentData);
            saveVideoComments();
            commentForm.reset();
            commentInput.setCustomValidity('');
            resizeCommentInput();
            emojiPicker.hidden = true;
            emojiToggle.setAttribute('aria-expanded', 'false');
            commentInput.focus();
        });
    }
}

window.addEventListener('toob-profile-updated', event => {
    const profile = event.detail;
    if (!profile || typeof profile.name !== 'string' || typeof profile.avatar !== 'string') return;

    videoComments.forEach(commentData => {
        if (commentData.isOwn === true || commentData.username === '@you') {
            commentData.isOwn = true;
            commentData.username = profile.name;
            commentData.avatar = { src: 'profile', alt: profile.name };
        }
    });

    if (commentsContainer) {
        commentsContainer.querySelectorAll('.comment.is-own-comment').forEach(comment => {
            const commentData = commentDataByElement.get(comment);
            if (!commentData) return;
            commentData.username = profile.name;
            commentData.avatar = { src: 'profile', alt: profile.name };
            const name = comment.querySelector('.name');
            const avatarContainer = comment.querySelector('.coomment');
            if (name) name.textContent = profile.name;
            if (avatarContainer) {
                avatarContainer.replaceChildren(
                    createAvatar(commentData.avatar, '', 'comment-avatar-initial')
                );
            }
        });
    }

    saveVideoComments();
});

function shortViews(count) {
    if (count >= 1e9) return `${Math.floor(count / 1e9)}B`;
    if (count >= 1e6) return `${Math.floor(count / 1e6)}M`;
    if (count >= 1e3) return `${Math.floor(count / 1e3)}K`;
    return String(count);
}

const header = document.querySelector('.header');

if (header) {
    const updateHeader = () => {
        header.classList.toggle('is-scrolled', window.scrollY > 500);
    };

    window.addEventListener('scroll', updateHeader, { passive: true });
    updateHeader();
}

        window.openmenu = openmenu;
        window.closemenu = closemenu;
    })();
}

(() => {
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

const resultsGrid = document.querySelector(
    '.header-only-page:not(.watched-videos-page):not(.liked-videos-page):not(.saved-videos-page) .maincontent'
);
if (resultsGrid) {
    const searchTerms = currentSearch
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean);
    const cards = [...resultsGrid.querySelectorAll('.video-card')];
    let matchCount = 0;

    cards.forEach(card => {
        const searchableText = [
            card.dataset.searchTitle || '',
            card.dataset.searchTags || ''
        ].join(' ').toLowerCase();
        const matches = searchTerms.every(term => searchableText.includes(term));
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

})();
