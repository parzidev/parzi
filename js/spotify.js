// Spotify modülü
const spotifyModule = (function () {
    // Özel değişkenler
    let spotifyData = {
        lastFetched: null,
        isPlaying: false,
        trackName: '',
        artists: '',
        albumName: '',
        albumImage: '',
        duration: 0,
        progress: 0,
        progressPercent: 0,
        spotifyUrl: ''
    };
    let pollTimer = null;
    let activeRequest = null;
    let refreshPending = false;
    let pollDelay = 5000;
    let progressAnimationFrame = null;
    // The API only says "not playing", so the page keeps the last song to show it as paused.
    const PAUSE_NOTICE_MS = 15000;
    const PAUSE_KEEP_MS = 5 * 60 * 1000;
    let lastTrack = null;
    function withPause(data, now) {
        if (data.is_playing) {
            lastTrack = { data, seenAt: now, delay: pollDelay, pausedAt: 0 };
            return data;
        }
        if (!lastTrack) return data;
        if (!lastTrack.pausedAt) {
            const duration = Number(lastTrack.data.duration?.ms) || 0;
            const elapsed = Math.min(now - lastTrack.seenAt, lastTrack.delay);
            const position = (Number(lastTrack.data.progress?.ms) || 0) + elapsed * (lastTrack.data.playback_rate || 1);
            // A song that ran out, or was last seen too long ago, was not paused here.
            if (!duration || position >= duration - 2000 || now - lastTrack.seenAt > PAUSE_NOTICE_MS) {
                lastTrack = null;
                return data;
            }
            lastTrack.pausedAt = now;
            lastTrack.data = { ...lastTrack.data, is_paused: true, progress: { ms: position } };
        }
        if (now - lastTrack.pausedAt > PAUSE_KEEP_MS) {
            lastTrack = null;
            return data;
        }
        return lastTrack.data;
    }
    function platform(data) {
        return data.source === 'youtube_music' ? 'YouTube Music' : data.source === 'youtube' ? 'YouTube' : 'Spotify';
    }
    function safeUrl(value, hosts) {
        try {
            const url = new URL(value);
            return url.protocol === 'https:' && !url.username && !url.password && hosts.includes(url.hostname) ? url.href : '';
        } catch (_) { return ''; }
    }
    function youtubeId(value, source) {
        try {
            const url = new URL(value);
            const hosts = source === 'youtube_music' ? ['music.youtube.com'] : ['www.youtube.com', 'youtube.com', 'youtu.be'];
            if (url.protocol !== 'https:' || url.username || url.password || url.port || !hosts.includes(url.hostname)) return '';
            const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) : url.pathname === '/watch' ? url.searchParams.get('v') : '';
            return /^[A-Za-z0-9_-]{11}$/.test(id || '') ? id : '';
        } catch (_) { return ''; }
    }
    // YouTube may resolve a Nightcore upload to the original track's title.
    const danceVideos = new Set([
        '6-8E4Nirh9s', '-mh0vism1c4', '1TzYnfcxNNE', 'ekM0yEJjnO4', 'u9zVhsyV8qc',
        '3SJJrnafioI', 'cmlCuzn_mqI', 'oa79GczkcPs', '8QG7CEuUqMc', '0GEX_sVwUn4',
        '1yyTxvzeGuw', 'sBNZcSp4pxY', 'VEj0cuqVJ-I', 'Njfyq8E8CC4', 'ZQKdayVotaI',
        'ZWyOcsIT-x0', 'Dtd7WgVC7fE', 'eQHMnoOCejk', 'VeWJWOVEOR0', 'baBVGXfOBXA',
        'k9uwrzKc6SA'
    ]);

    function partyTrack(data, videoId) {
        if (!data.is_playing || data.is_paused) return false;
        if (danceVideos.has(videoId)) return true;
        const name = [data.artists, data.track_name].join(' ').normalize('NFKC')
            .toLowerCase().replace(/[^a-z0-9]+/g, ' ');
        if (/\b(slowed|acoustic|piano|lullaby|lo fi|tutorial|reaction)\b/.test(name)) return false;
        return /\b(caramell?dans(en|ing)|caramella girls|night ?core|sped ?up|euro ?dance|euro ?beat|bubblegum dance)\b/.test(name)
            || /\b(cascada (everytime we touch|miracle|bad boy)|vengaboys boom boom boom boom|alice deejay better off alone|smile dk butterfly)\b/.test(name);
    }

    function displayTrack(data, videoId) {
        const original = data.track_name || '';
        const artist = data.artists || '';
        const album = data.album_name || '';
        if (!videoId) return { title: original, artist, album };

        let title = original.trim();
        const prefix = title.match(/^(.+?)\s+[-–—]\s+(.+)$/u);
        if (prefix && prefix[1].trim().toLowerCase() === artist.trim().toLowerCase()) title = prefix[2];
        const label = /\s*[(\[]\s*(?:official\s+(?:(?:music|performance|lyric|live|audio)\s+)?video|official\s+audio|lyrics?|lyric\s+video|visualizer)\s*[)\]]$/i;
        title = title.replace(label, '').trim() || title;
        const version = title.match(/^(.+?)\s+[(\[]((?:live (?:from|at|in|on)|acoustic version|live version)\b[^)\]]*)[)\]]$/i);
        if (version && !album) return { title: version[1], artist, album: version[2] };
        return { title, artist, album };
    }

    let progressState = {
        isPlaying: false,
        baseProgressMs: 0,
        durationMs: 0,
        syncedAt: 0,
        lastRenderedSecond: -1
    };

    // Modül başlatma
    function init() {
        const spotifyCard = document.querySelector('.spotify-card');
        if (spotifyCard) {
            spotifyCard.addEventListener('keydown', event => {
                if (event.target === spotifyCard
                    && (event.key === 'Enter' || event.key === ' ')
                    && spotifyCard.onclick) {
                    event.preventDefault();
                    spotifyCard.click();
                }
            });
        }

        document.addEventListener('visibilitychange', () => {
            clearTimeout(pollTimer);
            if (document.hidden) {
                if (activeRequest) activeRequest.abort();
                updateSpotifyCard({ is_playing: false });
            } else {
                fetchCurrentlyPlaying();
            }
        });
        if (!document.hidden) fetchCurrentlyPlaying();

        return this;
    }

    // Spotify'da çalan şarkıyı getirme fonksiyonu
    async function fetchCurrentlyPlaying() {
        if (document.hidden) return;
        if (activeRequest) {
            refreshPending = true;
            return;
        }
        clearTimeout(pollTimer);
        const controller = new AbortController();
        activeRequest = controller;
        const timeout = setTimeout(() => controller.abort(), 8000);
        const requestedAt = Date.now();
        try {
            // Artık CORS sorunu çözüldüğü için doğrudan API'ye istek yapabiliriz
            const response = await fetch('https://spoti.parzi.dev/api/public/currently-playing?username=31stgqfrikmgl3jhingnah3qoz2y&view=portfolio', { signal: controller.signal });

            if (controller.signal.aborted || document.hidden) return;
            if (!response.ok) {
                if (response.status !== 403 && response.status !== 404) {
                    console.warn(`Spotify API hatası: ${response.status}`);
                }

                pollDelay = 5000;
                // API hatası durumunda, "kapalı" durumu gibi göster
                const data = { is_playing: false };
                updateSpotifyCard(data);
                return;
            }

            const data = await response.json();
            if (controller.signal.aborted || document.hidden) return;

            pollDelay = data.is_playing && (data.source === 'youtube' || data.source === 'youtube_music') ? 1000 : 5000;

            // Global değişkenleri güncelle
            spotifyData = {
                lastFetched: new Date(),
                isPlaying: data.is_playing,
                trackName: data.track_name,
                artists: data.artists,
                albumName: data.album_name,
                albumImage: data.album_image,
                duration: data.duration?.ms || 0,
                progress: data.progress?.ms || 0,
                progressPercent: data.progress?.percent || data.progress_percent || 0,
                spotifyUrl: data.spotify_url
            };

            // Spotify kartını güncelle
            updateSpotifyCard(withPause(data, requestedAt), requestedAt);

        } catch (error) {
            if (!document.hidden) {
                pollDelay = 5000;
                updateSpotifyCard({ is_playing: false });
            }
        } finally {
            clearTimeout(timeout);
            activeRequest = null;
            if (!document.hidden) {
                const delay = refreshPending ? 0 : pollDelay;
                refreshPending = false;
                pollTimer = setTimeout(fetchCurrentlyPlaying, delay);
            } else {
                refreshPending = false;
            }
        }
    }

    function updateArtwork(data, videoId) {
        const image = document.querySelector('.itunes-art');
        if (!image) return;
        const src = videoId && /^https:\/\/is\d+(?:-ssl)?\.mzstatic\.com\/image\//.test(data.apple_artwork_url)
            ? data.apple_artwork_url : videoId ? 'https://i.ytimg.com/vi/' + videoId + '/mqdefault.jpg' : '';
        if (src && image.getAttribute('src') === src) return;
        image.hidden = true;
        image.onload = null;
        image.removeAttribute('src');
        if (!src) return;
        image.onload = () => {
            if (image.getAttribute('src') === src && image.naturalWidth) image.hidden = false;
        };
        image.src = src;
    }

    // Spotify kartını güncelleme fonksiyonu
    function updateSpotifyCard(data, requestedAt = Date.now()) {
        const spotifyCard = document.querySelector('.spotify-card');
        const albumCover = spotifyCard.querySelector('.album-cover-placeholder, .album-cover-container');
        const songTitle = spotifyCard.querySelector('.song-title');
        const songArtist = spotifyCard.querySelector('.song-artist');
        const songAlbum = spotifyCard.querySelector('.song-album');
        const spotifyStatus = spotifyCard.querySelector('.spotify-status');
        const lastPlayed = spotifyCard.querySelector('.last-played');
        const progressBar = spotifyCard.querySelector('.progress-bar');
        const heading = spotifyCard.querySelector('.spotify-header');
        const source = platform(data);
        const isYoutube = data.source === 'youtube' || data.source === 'youtube_music';
        const videoId = isYoutube && data.is_playing ? youtubeId(data.track_url, data.source) : '';
        document.documentElement.toggleAttribute('data-party', partyTrack(data, videoId));
        const display = displayTrack(data, videoId);
        updateArtwork(data, videoId);
        if (heading) heading.textContent = data.is_playing ? source : 'Spotify / YouTube';

        // Şarkı çalıyor mu durumunu güncelle
        if (data.is_playing) {
            spotifyCard.classList.add('is-playing');
            spotifyCard.setAttribute('data-source', isYoutube ? data.source : 'spotify');
            spotifyStatus.textContent = data.is_paused ? 'Paused' : 'Playing';
            syncSmoothProgress(data, requestedAt);

            // Albüm kapağını güncelle
            if (albumCover) {
                const currentImage = albumCover.querySelector('img');
                // The 16:9 thumbnail avoids the baked-in bars on YouTube's 4:3 preview.
                const nextImage = videoId ? 'https://i.ytimg.com/vi/' + videoId + '/mqdefault.jpg'
                    : safeUrl(data.album_image, ['i.scdn.co', 'i.ytimg.com']);
                const currentImageSrc = currentImage ? currentImage.getAttribute('src') : '';

                if (!nextImage) {
                    albumCover.textContent = '';
                    albumCover.setAttribute('role', 'img');
                    albumCover.setAttribute('aria-label', 'Album cover unavailable');
                    albumCover.className = 'album-cover-placeholder';
                } else if (!currentImage || currentImageSrc !== nextImage) {
                    albumCover.textContent = '';
                    albumCover.removeAttribute('role');
                    albumCover.removeAttribute('aria-label');
                    const image = document.createElement('img');
                    image.src = nextImage;
                    image.alt = videoId ? '' : data.album_name || data.track_name || 'Album cover';
                    image.className = 'album-cover';
                    albumCover.appendChild(image);
                    albumCover.className = 'album-cover-container';
                }
            }

            // Şarkı bilgilerini güncelle
            if (songTitle) {
                songTitle.textContent = display.title;
                if (videoId) songTitle.title = data.track_name;
                else songTitle.removeAttribute('title');
            }
            if (songArtist) songArtist.textContent = display.artist;
            if (songAlbum) songAlbum.textContent = display.album;
        } else {
            stopSmoothProgress();
            spotifyData.isPlaying = false;
            spotifyData.progress = 0;
            spotifyData.progressPercent = 0;
            spotifyCard.classList.remove('is-playing');
            spotifyCard.removeAttribute('data-source');
            spotifyStatus.textContent = 'Not playing';

            // Spotify kapalı olduğunda özel mesaj göster (İngilizce)
            if (songTitle) {
                songTitle.textContent = 'Nothing playing';
                songTitle.removeAttribute('title');
            }
            if (songArtist) songArtist.textContent = '';
            if (songAlbum) songAlbum.textContent = '';
            if (lastPlayed) lastPlayed.textContent = `Checked at ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;

            // Albüm kapağını varsayılan hale getir
            if (albumCover) {
                albumCover.textContent = '';
                albumCover.setAttribute('role', 'img');
                albumCover.setAttribute('aria-label', 'Album cover unavailable');
                albumCover.className = 'album-cover-placeholder';
            }

            // İlerleme çubuğunu sıfırla
            if (progressBar) {
                progressBar.style.width = '0%';
            }
        }

        const trackUrl = !isYoutube && data.is_playing ? safeUrl(data.track_url || data.spotify_url, ['open.spotify.com']) : '';
        if (data.is_playing && (trackUrl || (videoId && progressState.isPlaying))) {
            if (videoId) spotifyStatus.textContent = 'Listen along';
            spotifyCard.onclick = function () {
                if (videoId) {
                    const current = currentProgress();
                    if (!progressState.isPlaying || Date.now() - requestedAt > 15000 || current >= progressState.durationMs) return;
                    window.open(`https://www.youtube.com/watch?v=${videoId}&t=${Math.floor(current / 1000)}s`, '_blank', 'noopener,noreferrer');
                } else {
                    window.open(trackUrl, '_blank', 'noopener,noreferrer');
                }
            };
            spotifyCard.tabIndex = 0;
            spotifyCard.setAttribute('role', 'link');
            spotifyCard.removeAttribute('aria-labelledby');
            const label = videoId && display.album ? display.title + ' (' + display.album + ')' : display.title;
            spotifyCard.setAttribute('aria-label', `${videoId ? 'Listen along to' : 'Listen to'} ${label} by ${display.artist} on ${videoId ? 'YouTube' : source}`);
            spotifyCard.style.cursor = 'pointer';
        } else {
            spotifyCard.onclick = null;
            spotifyCard.removeAttribute('tabindex');
            spotifyCard.removeAttribute('role');
            spotifyCard.removeAttribute('aria-label');
            if (heading?.id) spotifyCard.setAttribute('aria-labelledby', heading.id);
            spotifyCard.style.cursor = 'default';
        }
    }

    function syncSmoothProgress(data, requestedAt) {
        const durationMs = Math.max(0, Number(data.duration?.ms) || 0);
        const progressMs = Math.min(durationMs, Math.max(0, Number(data.progress?.ms) || 0));

        if (!durationMs) {
            stopSmoothProgress();
            const progressBar = document.querySelector('.spotify-card .progress-bar');
            const lastPlayed = document.querySelector('.spotify-card .last-played');
            if (progressBar) progressBar.style.width = `${Math.min(100, Math.max(0, Number(data.progress?.percent ?? data.progress_percent) || 0))}%`;
            if (lastPlayed && data.progress?.formatted && data.duration?.formatted) {
                lastPlayed.textContent = `${data.progress.formatted} / ${data.duration.formatted}`;
            }
            return;
        }

        progressState = {
            isPlaying: !data.is_paused,
            baseProgressMs: progressMs,
            durationMs: durationMs,
            playbackRate: Number.isFinite(data.playback_rate) && data.playback_rate > 0 ? data.playback_rate : 1,
            syncedAt: requestedAt + (Date.now() - requestedAt) / 2,
            lastRenderedSecond: -1
        };

        if (data.is_paused) stopSmoothProgress();
        else startSmoothProgress();
        renderSmoothProgress();
    }

    function startSmoothProgress() {
        if (progressAnimationFrame) return;

        const tick = () => {
            renderSmoothProgress();
            if (progressState.isPlaying) {
                progressAnimationFrame = requestAnimationFrame(tick);
            }
        };

        progressAnimationFrame = requestAnimationFrame(tick);
    }

    function stopSmoothProgress() {
        progressState.isPlaying = false;
        progressState.lastRenderedSecond = -1;

        if (progressAnimationFrame) {
            cancelAnimationFrame(progressAnimationFrame);
            progressAnimationFrame = null;
        }
    }

    function currentProgress() {
        const elapsedMs = progressState.isPlaying ? Math.max(0, Date.now() - progressState.syncedAt) : 0;
        return Math.min(progressState.baseProgressMs + elapsedMs * progressState.playbackRate, progressState.durationMs);
    }

    function renderSmoothProgress() {
        const progressBar = document.querySelector('.spotify-card .progress-bar');
        const lastPlayed = document.querySelector('.spotify-card .last-played');
        if (!progressBar || !lastPlayed || !progressState.durationMs) {
            stopSmoothProgress();
            return;
        }

        const currentProgressMs = currentProgress();
        const progressPercent = (currentProgressMs / progressState.durationMs) * 100;

        progressBar.style.width = `${progressPercent}%`;

        const currentSecond = Math.floor(currentProgressMs / 1000);
        if (currentSecond !== progressState.lastRenderedSecond) {
            lastPlayed.textContent = `${formatTime(currentProgressMs)} / ${formatTime(progressState.durationMs)}${progressState.isPlaying ? '' : ' · Paused'}`;
            progressState.lastRenderedSecond = currentSecond;
        }

        spotifyData.progress = currentProgressMs;
        spotifyData.progressPercent = progressPercent;

        if (currentProgressMs >= progressState.durationMs) {
            document.documentElement.removeAttribute('data-party');
            stopSmoothProgress();
        }
    }

    function formatTime(milliseconds) {
        const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return `${minutes}:${String(seconds).padStart(2, '0')}`;
    }

    // Public API
    return {
        init: init,
        getData: function () { return spotifyData; }
    };

})();
