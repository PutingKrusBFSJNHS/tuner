(() => {
    const headers = document.querySelectorAll('.home-header, .header');
    if (!headers.length) return;

    let profile = {};
    try {
        profile = JSON.parse(localStorage.getItem('toob-profile') || '{}');
    } catch (error) {
        console.error('Unable to load the saved profile.', error);
    }
    if (!profile || typeof profile !== 'object') profile = {};

    const initialName = typeof profile.name === 'string' && profile.name.trim()
        ? profile.name.trim()
        : 'Your profile';
    const initialAvatar = typeof profile.avatar === 'string' && profile.avatar
        ? profile.avatar
        : 'images/teto.png';
    window.toobProfile = { name: initialName, avatar: initialAvatar };

    const updateSavedOwnComments = (name) => {
        try {
            const keys = [];
            for (let index = 0; index < localStorage.length; index++) {
                const key = localStorage.key(index);
                if (key && key.startsWith('toob:video-comments:')) keys.push(key);
            }

            keys.forEach((key) => {
                const comments = JSON.parse(localStorage.getItem(key));
                if (!Array.isArray(comments)) return;
                let changed = false;
                comments.forEach((comment) => {
                    if (comment && (comment.isOwn === true || comment.username === '@you')) {
                        comment.isOwn = true;
                        comment.username = name;
                        comment.avatar = { src: 'profile', alt: name };
                        changed = true;
                    }
                });
                if (changed) localStorage.setItem(key, JSON.stringify(comments));
            });
        } catch (error) {
            console.error('Unable to update saved comments with the current profile.', error);
        }
    };

    updateSavedOwnComments(initialName);

    headers.forEach((header) => {
        if (header.querySelector('.profile-menu-wrap')) return;

        const wrap = document.createElement('div');
        wrap.className = 'profile-menu-wrap';

        const button = document.createElement('button');
        button.className = 'profile-button';
        button.type = 'button';
        button.setAttribute('aria-label', 'Open profile menu');
        button.setAttribute('aria-haspopup', 'dialog');
        button.setAttribute('aria-expanded', 'false');

        const avatar = document.createElement('img');
        avatar.src = initialAvatar;
        avatar.alt = initialName;
        button.append(avatar);

        const menu = document.createElement('div');
        menu.className = 'profile-menu';
        menu.setAttribute('role', 'dialog');
        menu.setAttribute('aria-label', 'Customize profile');
        menu.hidden = true;

        const heading = document.createElement('strong');
        heading.className = 'profile-menu-heading';
        heading.textContent = 'Customize profile';

        const nameLabel = document.createElement('label');
        nameLabel.className = 'profile-field';
        const nameText = document.createElement('span');
        nameText.textContent = 'Name';
        const nameInput = document.createElement('input');
        nameInput.className = 'profile-name-input';
        nameInput.type = 'text';
        nameInput.maxLength = 40;
        nameInput.value = initialName;
        nameLabel.append(nameText, nameInput);

        const uploadLabel = document.createElement('label');
        uploadLabel.className = 'profile-upload-button';
        uploadLabel.htmlFor = `profile-image-upload-${Math.random().toString(36).slice(2)}`;
        uploadLabel.textContent = 'Upload profile picture';
        const upload = document.createElement('input');
        upload.id = uploadLabel.htmlFor;
        upload.className = 'profile-image-upload';
        upload.type = 'file';
        upload.accept = 'image/*';

        const status = document.createElement('p');
        status.className = 'profile-status';
        status.setAttribute('aria-live', 'polite');

        menu.append(heading, nameLabel, uploadLabel, upload, status);
        wrap.append(button, menu);
        header.append(wrap);

        const updateAllAvatars = (src, name) => {
            document.querySelectorAll('.profile-button img, .reply-avatar').forEach((image) => {
                image.src = src;
                image.alt = name;
            });
        };

        const saveProfile = (avatarSrc) => {
            const nextProfile = {
                name: nameInput.value.trim() || 'Your profile',
                avatar: avatarSrc || avatar.src
            };
            try {
                localStorage.setItem('toob-profile', JSON.stringify(nextProfile));
                window.toobProfile = nextProfile;
                avatar.alt = nextProfile.name;
                updateAllAvatars(nextProfile.avatar, nextProfile.name);
                updateSavedOwnComments(nextProfile.name);
                window.dispatchEvent(new CustomEvent('toob-profile-updated', {
                    detail: nextProfile
                }));
                status.textContent = '';
            } catch (error) {
                status.textContent = 'Could not save your profile in this browser.';
                console.error('Unable to save the profile.', error);
            }
        };

        button.addEventListener('click', (event) => {
            event.stopPropagation();
            const opening = menu.hidden;
            menu.hidden = !opening;
            button.setAttribute('aria-expanded', String(opening));
        });

        nameInput.addEventListener('input', () => saveProfile());
        upload.addEventListener('change', () => {
            const file = upload.files && upload.files[0];
            if (!file) return;
            if (!file.type.startsWith('image/')) {
                status.textContent = 'Choose an image file.';
                return;
            }

            const imageUrl = URL.createObjectURL(file);
            const imageElement = new Image();
            imageElement.addEventListener('load', () => {
                const maxDimension = 256;
                const scale = Math.min(1, maxDimension / Math.max(imageElement.naturalWidth, imageElement.naturalHeight));
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(imageElement.naturalWidth * scale));
                canvas.height = Math.max(1, Math.round(imageElement.naturalHeight * scale));
                const context = canvas.getContext('2d');
                if (!context) {
                    URL.revokeObjectURL(imageUrl);
                    status.textContent = 'Could not process that image.';
                    return;
                }
                context.drawImage(imageElement, 0, 0, canvas.width, canvas.height);
                const compressedAvatar = canvas.toDataURL('image/webp', 0.82);
                URL.revokeObjectURL(imageUrl);
                avatar.src = compressedAvatar;
                saveProfile(compressedAvatar);
            });
            imageElement.addEventListener('error', () => {
                URL.revokeObjectURL(imageUrl);
                status.textContent = 'Could not read that image.';
            });
            imageElement.src = imageUrl;
        });

        document.addEventListener('click', (event) => {
            if (!wrap.contains(event.target)) {
                menu.hidden = true;
                button.setAttribute('aria-expanded', 'false');
            }
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') {
                menu.hidden = true;
                button.setAttribute('aria-expanded', 'false');
            }
        });
    });

    document.querySelectorAll('.reply-avatar').forEach((image) => {
        image.src = initialAvatar;
        image.alt = initialName;
    });
})();
