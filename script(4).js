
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

    const videoCards = document.createDocumentFragment();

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

        videoCards.append(createVideoCard(video));
    });

    videoGrid.replaceChildren(videoCards);

    if (!document.body.classList.contains('header-only-page')) {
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
            const insertionIndex = Math.floor(Math.random() * (videoGrid.children.length + 1));
            videoGrid.insertBefore(mixCard, videoGrid.children[insertionIndex] || null);
        });
    }

    function applyTagFilter(value) {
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
