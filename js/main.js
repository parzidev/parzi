// Ana uygulama modülü
const app = (function() {
    // Sosyal medya linklerini ayarla
    function setupSocialLinks() {
        const socialLinks = document.querySelectorAll('.social-links a');
        
        socialLinks.forEach(link => {
            link.setAttribute('target', '_blank');
            link.setAttribute('rel', 'noopener noreferrer');
        });
    }

    function setupIstanbulNotes() {
        const locationButton = document.querySelector('.profile-location');
        const note = document.getElementById('istanbul-note');
        const notes = [
            'there’s a quicker way home. i checked. no ferry.',
            'caught a glimpse of galata between two buildings. walked back a few steps.',
            'someone sent me a photo of kadıköy. zoomed in to check on a cat.',
            'got off the ferry in karaköy. still felt the rocking when i got home.'
        ];
        let nextNote = 0;
        locationButton.addEventListener('click', () => {
            note.textContent = notes[nextNote];
            nextNote = (nextNote + 1) % notes.length;
        });
    }

    function placeLilyPetal() {
        const petal = document.querySelector('.lily-petal');
        const spots = ['.site-header', '.time-card', '.github-card'];
        const storageKey = 'lily-petal-spot';
        let previousSpot;
        try {
            previousSpot = localStorage.getItem(storageKey);
        } catch {
            // The petal still lands when browser storage is unavailable.
        }
        const choices = spots.filter(spot => spot !== previousSpot);
        const spot = choices[Math.floor(Math.random() * choices.length)];
        document.querySelector(spot).append(petal);
        try {
            localStorage.setItem(storageKey, spot);
        } catch {
            // Remembering the last spot is optional.
        }
    }

    function setupLoadingStates() {
        const loadingElements = document.querySelectorAll('.loading-value');
        const pendingText = new Set(['', '-', 'Loading...']);

        loadingElements.forEach(element => {
            let observer;
            const clearLoading = () => {
                if (!pendingText.has(element.textContent.trim())) {
                    element.classList.remove('loading-value');
                    element.removeAttribute('aria-busy');
                    if (observer) {
                        observer.disconnect();
                    }
                }
            };

            element.setAttribute('aria-busy', 'true');
            clearLoading();

            observer = new MutationObserver(clearLoading);
            observer.observe(element, {
                childList: true,
                characterData: true,
                subtree: true
            });
        });
    }
    
    // Uygulama başlatma
    function init() {
        console.log('Sayfa yüklendi');
        
        // Sosyal medya linklerini ayarla
        setupSocialLinks();
        setupIstanbulNotes();
        placeLilyPetal();
        setupLoadingStates();
        
        // Tüm modülleri başlat
        timeModule.init();
        themeModule.init();
        weatherModule.init();
        spotifyModule.init();
        githubModule.init();
        fitbitModule.init();
        
        return this;
    }
    
    // Public API
    return {
        init: init
    };
})();

// Sayfa yüklendiğinde uygulamayı başlat
document.addEventListener('DOMContentLoaded', function() {
    app.init();
});
