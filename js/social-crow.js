// Social observations stay in this browser, alongside the visitor's local history.
document.addEventListener('DOMContentLoaded', () => {
    const key = 'parzi:social-crow:v1';
    const occasionGap = 30 * 60 * 1000;
    const lines = {
        instagramFirst: ['oh, the photos. carry on.', 'i’m barely in those.', 'the photos, then. i’ll be here.'],
        instagramReturn: ['back to the photos, then.', 'you know where that one goes.', 'left that door open for you.'],
        instagramRegular: ['i could just leave that door open for you.', 'the photos again. familiar route.', 'you came back for the photos.'],
        'instagram-linkedin': ['checking whether i have a job?', 'ah. the version of me that says ‘regards’.', 'same person. better posture.'],
        'linkedin-instagram': ['right. tie’s off.', 'looking for a second opinion?', 'the photos don’t say ‘regards’.'],
        'instagram-github': ['photos, then source code. thorough.', 'checking what holds the pictures up?', 'same person. more brackets.'],
        mailClick: ['writing him a mail? say hi from me.', 'a mail? he reads those. eventually.', 'going to write? start with hello. works every time.'],
        spotifyClick: ['checking his playlists? don’t judge.', 'going to see what he listens to? it gets loud.', 'spotify, then. skip nothing.'],
        discordClick: ['going to say hi? he’s nicer in chat.', 'discord? tell him the crow sent you.'],
        twitterClick: ['twitter? bring a helmet.', 'going to see what he tweets? not much.'],
        linkedinClick: ['linkedin? are you hiring?', 'off to see him in a tie?'],
        githubClick: ['going to read the code? wipe your feet.', 'the code, then. mind the brackets.'],
        instagramHold: ['back again? send the follow request this time.', 'the follow button works. just saying.', 'you could knock this time. there’s a button for it.'],
        githubHold: ['again? here, i’ll hold it open.', 'third look. take your time.', 'still looking? i’ll get the door.']
    };
    let state;
    try { state = JSON.parse(localStorage.getItem(key)); } catch (_) {}
    if (!state || typeof state !== 'object' || Array.isArray(state)) state = {};
    state.githubClicks = Number.isSafeInteger(state.githubClicks) ? state.githubClicks : 0;
    state.instagramOccasions = Number.isSafeInteger(state.instagramOccasions) ? state.instagramOccasions : 0;
    const visitStarted = Date.now();
    let firstSocial = true;
    let predictionHeard = false;
    const prediction = 'github’s where you left it.';
    if (state.githubFirstStreak >= 3 && visitStarted - state.lastSocialAt >= occasionGap) {
        window.addEventListener('parzi:crow-spoke', event => {
            if (event.detail.text === prediction) predictionHeard = true;
        });
        window.dispatchEvent(new CustomEvent('parzi:visitor-message', {
            detail: { text: prediction, priority: 3, stillRelevant: () => firstSocial }
        }));
    }
    let lastAsideAt = -Infinity;
    let hold = false;
    let returnAside = null;
    let visibleTimer = null;
    const pick = pool => pool[Math.floor(Math.random() * pool.length)];
    const save = () => { try { localStorage.setItem(key, JSON.stringify(state)); } catch (_) {} };
    function aside(text, anchor, hold = false) {
        const detail = { text, anchor, hold, shown: false };
        window.dispatchEvent(new CustomEvent('parzi:social-aside', { detail }));
        return detail.shown;
    }
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            if (visibleTimer !== null) window.clearTimeout(visibleTimer);
        } else if (returnAside) {
            const pending = returnAside;
            returnAside = null;
            if (Date.now() - pending.at < 86400000) aside(pending.text, pending.anchor);
        }
    });
    function restore() {
        if (!state.pending || Date.now() - state.pending.at > 86400000) return;
        const text = state.pending.text;
        state.pending = null;
        save();
        window.setTimeout(() => aside(text, document.querySelector('.social-links')), 600);
    }
    window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
    restore();
    function click(event) {
        if (!event.isTrusted || (event.type === 'auxclick' && event.button !== 1)) return;
        const anchor = event.target.closest?.('a');
        if (!anchor) return;
        let url;
        try { url = new URL(anchor.href); } catch (_) { return; }

        const platform = ({ 'instagram.com': 'instagram', 'www.instagram.com': 'instagram', 'linkedin.com': 'linkedin', 'www.linkedin.com': 'linkedin', 'github.com': 'github' })[url.hostname];
        if (!anchor.closest('.social-links, #github-heading')) return;
        try {
            const latest = JSON.parse(localStorage.getItem(key));
            if (latest && typeof latest === 'object' && !Array.isArray(latest)) state = latest;
        } catch (_) {}
        const correctPrediction = firstSocial && predictionHeard && platform === 'instagram';
        if (firstSocial && (!Number.isFinite(state.lastSocialAt) || visitStarted - state.lastSocialAt >= occasionGap)) {
            state.githubFirstStreak = platform === 'github' ? (state.githubFirstStreak || 0) + 1 : 0;
        }
        firstSocial = false;
        if (!platform) {
            state.lastPlatform = '';
            state.firstInstagramStreak = 0;
            state.lastSocialAt = Date.now();
            save();
            const name = ['mail', 'spotify', 'discord', 'twitter'].find(key => anchor.classList?.contains(key));
            if (!name || Date.now() - lastAsideAt < 12000) return;
            const text = pick(lines[name + 'Click']);
            aside(text, anchor);
            lastAsideAt = Date.now();
            // A mail link leaves the page open. The others are heard again on the way back.
            if (name !== 'mail' && event.type === 'click' && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
                state.pending = { text, at: Date.now() };
                save();
            }
            return;
        }
        const normal = event.type === 'click' && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && !anchor.download && (!anchor.target || anchor.target === '_self' || anchor.target === '_blank');
        if (hold) {
            event.preventDefault();
            event.stopImmediatePropagation();
            return;
        }
        const previous = state.lastPlatform && Date.now() - state.lastSocialAt < occasionGap ? state.lastPlatform : '';
        const firstThisOccasion = !Number.isFinite(state.lastSocialAt) || Date.now() - state.lastSocialAt >= occasionGap;
        if (firstThisOccasion) state.firstInstagramStreak = platform === 'instagram' ? (state.firstInstagramStreak || 0) + 1 : 0;
        state.lastSocialAt = Date.now();
        state.lastPlatform = platform;
        let pool = lines[`${previous}-${platform}`];
        if (platform === 'instagram') {
            const newOccasion = !Number.isFinite(state.instagramLastAt) || Date.now() - state.instagramLastAt >= occasionGap;
            if (newOccasion) state.instagramOccasions++;
            state.instagramLastAt = Date.now();
            if (!pool && firstThisOccasion && state.firstInstagramStreak >= 3) pool = ['three visits. straight to the photos every time.', ...lines.instagramRegular];
            pool ||= lines[state.instagramOccasions >= 3 ? 'instagramRegular' : state.instagramOccasions >= 2 ? 'instagramReturn' : 'instagramFirst'];
        }
        if (platform === 'github' || platform === 'instagram') {
            const clicks = platform + 'Clicks';
            const held = platform + 'Held';
            state[clicks] = (state[clicks] || 0) + 1;
            const threshold = platform === 'instagram' ? 2 : 3;
            if (state[clicks] >= threshold && !state[held] && normal && window.top === window.self) {
                const text = pick(lines[platform + 'Hold']);
                // Only delay if the existing raven actually displays the aside.
                if (aside(correctPrediction ? 'oh. photos today. my mistake.' : text, anchor, true)) {
                    event.preventDefault();
                    state[held] = true;
                    returnAside = null;
                    state.pending = null;
                    save();
                    lastAsideAt = Date.now();
                    const destination = anchor.href;
                    hold = true;
                    window.setTimeout(() => {
                        hold = false;
                        window.location.assign(destination);
                    }, 2000);
                    return;
                }
            }
        }
        pool ||= lines[platform + 'Click'];
        save();
        if (!pool || (!correctPrediction && !lines[`${previous}-${platform}`] && Date.now() - lastAsideAt < 12000)) return;
        const text = correctPrediction ? 'oh. photos today. my mistake.' : pick(pool);
        aside(text, anchor);
        lastAsideAt = Date.now();
        // Normal navigation can replace this document before the line is read.
        if (normal && anchor.target !== '_blank') { state.pending = { text, at: Date.now() }; save(); }
        else if (anchor.target === '_blank' || event.metaKey || event.ctrlKey || event.type === 'auxclick') {
            returnAside = { text, anchor, at: Date.now() };
            if (visibleTimer !== null) window.clearTimeout(visibleTimer);
            visibleTimer = window.setTimeout(() => {
                if (!document.hidden) returnAside = null;
                visibleTimer = null;
            }, 6000);
        }
    }
    document.addEventListener('click', click, true);
    document.addEventListener('auxclick', click, true);
});
