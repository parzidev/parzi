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
    let requestNumber = 0;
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

        // Spotify'da çalan şarkıyı getir
        fetchCurrentlyPlaying();

        // Spotify verilerini düzenli olarak güncelle (5 saniyede bir)
        setInterval(fetchCurrentlyPlaying, 5000);

        return this;
    }

    // Spotify'da çalan şarkıyı getirme fonksiyonu
    async function fetchCurrentlyPlaying() {
        const request = ++requestNumber;
        try {
            // Artık CORS sorunu çözüldüğü için doğrudan API'ye istek yapabiliriz
            const response = await fetch('https://spoti.parzi.dev/api/public/currently-playing?username=31stgqfrikmgl3jhingnah3qoz2y&view=portfolio');

            if (request !== requestNumber) return;
            if (!response.ok) {
                if (response.status !== 403 && response.status !== 404) {
                    console.warn(`Spotify API hatası: ${response.status}`);
                }

                // API hatası durumunda, "kapalı" durumu gibi göster
                const data = { is_playing: false };
                updateSpotifyCard(data);
                return;
            }

            const data = await response.json();
            if (request !== requestNumber) return;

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
            updateSpotifyCard(data);

        } catch (error) {
            if (request !== requestNumber) return;
            // API hatası durumunda, "kapalı" durumu gibi göster
            const data = { is_playing: false };
            updateSpotifyCard(data);
        }
    }

    // Spotify kartını güncelleme fonksiyonu
    function updateSpotifyCard(data) {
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
            syncSmoothProgress(data);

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

        // Spotify kartına tıklandığında şarkıya yönlendir (şarkı çalıyorsa)
        const hosts = data.source === 'youtube_music' ? ['music.youtube.com'] : data.source === 'youtube' ? ['www.youtube.com', 'youtube.com', 'youtu.be'] : ['open.spotify.com'];
        const trackUrl = data.is_playing ? safeUrl(data.track_url || data.spotify_url, hosts) : '';
        if (trackUrl) {
            spotifyCard.onclick = function () {
                window.open(trackUrl, '_blank', 'noopener,noreferrer');
            };
            spotifyCard.tabIndex = 0;
            spotifyCard.setAttribute('role', 'link');
            spotifyCard.setAttribute('aria-label', `Listen to ${data.track_name} by ${data.artists} on ${source}`);
            // Kartın tıklanabilir olduğunu belirtmek için stil ekle
            spotifyCard.style.cursor = 'pointer';
        } else {
            // Spotify kapalıysa tıklama özelliğini kaldır
            spotifyCard.onclick = null;
            spotifyCard.removeAttribute('tabindex');
            spotifyCard.removeAttribute('role');
            spotifyCard.removeAttribute('aria-label');
            spotifyCard.style.cursor = 'default';
        }
    }

    function syncSmoothProgress(data) {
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
            syncedAt: Date.now(),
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

    function renderSmoothProgress() {
        const progressBar = document.querySelector('.spotify-card .progress-bar');
        const lastPlayed = document.querySelector('.spotify-card .last-played');
        if (!progressBar || !lastPlayed || !progressState.durationMs) {
            stopSmoothProgress();
            return;
        }

        const elapsedMs = progressState.isPlaying ? Date.now() - progressState.syncedAt : 0;
        const currentProgressMs = Math.min(
            progressState.baseProgressMs + elapsedMs * progressState.playbackRate,
            progressState.durationMs
        );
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
