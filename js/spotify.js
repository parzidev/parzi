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
            updateSpotifyCard(data, requestedAt);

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
        if (heading) heading.textContent = data.is_playing ? source : 'Spotify / YouTube';

        // Şarkı çalıyor mu durumunu güncelle
        if (data.is_playing) {
            spotifyCard.classList.add('is-playing');
            spotifyStatus.textContent = 'Playing';
            syncSmoothProgress(data, requestedAt);

            // Albüm kapağını güncelle
            if (albumCover) {
                const currentImage = albumCover.querySelector('img');
                const nextImage = safeUrl(data.album_image, ['i.scdn.co', 'i.ytimg.com']);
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
                    image.alt = data.album_name || data.track_name || 'Album cover';
                    image.className = 'album-cover';
                    albumCover.appendChild(image);
                    albumCover.className = 'album-cover-container';
                }
            }

            // Şarkı bilgilerini güncelle
            if (songTitle) songTitle.textContent = data.track_name;
            if (songArtist) songArtist.textContent = data.artists;
            if (songAlbum) songAlbum.textContent = data.album_name;
        } else {
            stopSmoothProgress();
            spotifyData.isPlaying = false;
            spotifyData.progress = 0;
            spotifyData.progressPercent = 0;
            spotifyCard.classList.remove('is-playing');
            spotifyStatus.textContent = 'Not playing';

            // Spotify kapalı olduğunda özel mesaj göster (İngilizce)
            if (songTitle) songTitle.textContent = 'Nothing playing';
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

        const isYoutube = data.source === 'youtube' || data.source === 'youtube_music';
        const videoId = isYoutube ? youtubeId(data.track_url, data.source) : '';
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
            spotifyCard.setAttribute('aria-label', `${videoId ? 'Listen along to' : 'Listen to'} ${data.track_name} by ${data.artists} on ${videoId ? 'YouTube' : source}`);
            spotifyCard.style.cursor = 'pointer';
        } else {
            spotifyCard.onclick = null;
            spotifyCard.removeAttribute('tabindex');
            spotifyCard.removeAttribute('role');
            spotifyCard.removeAttribute('aria-label');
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
            isPlaying: true,
            baseProgressMs: progressMs,
            durationMs: durationMs,
            playbackRate: Number.isFinite(data.playback_rate) && data.playback_rate > 0 ? data.playback_rate : 1,
            syncedAt: requestedAt + (Date.now() - requestedAt) / 2,
            lastRenderedSecond: -1
        };

        startSmoothProgress();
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
            lastPlayed.textContent = `${formatTime(currentProgressMs)} / ${formatTime(progressState.durationMs)}`;
            progressState.lastRenderedSecond = currentSecond;
        }

        spotifyData.progress = currentProgressMs;
        spotifyData.progressPercent = progressPercent;

        if (currentProgressMs >= progressState.durationMs) {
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
