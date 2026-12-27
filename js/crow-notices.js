// Things the crow notices about this visit. Nothing here is stored or sent.
(() => {
    const pick = pool => pool[Math.floor(Math.random() * pool.length)];
    const say = (text, priority, stillRelevant) => window.dispatchEvent(new CustomEvent('parzi:visitor-message', {
        detail: { text, priority, stillRelevant }
    }));

    // A link someone stood on and then left alone.
    const doubts = {
        linkedin: ['what stopped you? linkedin doesn’t bite. it just emails.', 'you nearly clicked linkedin. was it the tie?', 'changed your mind about linkedin? i would too.'],
        instagram: ['you were right on instagram. why’d you stop?', 'so close to the photos. what happened?', 'you can look at the photos. i won’t tell.'],
        github: ['why’d you back out? the code’s not that bad.', 'you nearly opened github. scared of brackets?'],
        mail: ['you were going to write. what were you going to say?', 'you almost wrote to him. go on.'],
        discord: ['almost said hi on discord. why didn’t you?', 'you were at discord’s door. nobody would’ve minded.'],
        twitter: ['you thought about twitter and stopped. good instinct.', 'twitter? no? probably for the best.'],
        spotify: ['you nearly checked his playlists. what are you afraid of?', 'don’t want to know what he listens to? fair.']
    };
    const LINGER = 1200, GAP = 20000;
    const asked = new Set();
    let link = null, since = 0, lastAsked = -Infinity, clickedAt = -Infinity;
    function leave(next) {
        const left = link, stood = performance.now() - since;
        link = next; since = performance.now();
        const name = left && Object.keys(doubts).find(key => left.classList.contains(key));
        if (!name || stood < LINGER || asked.has(name) || performance.now() - lastAsked < GAP) return;
        const detail = { text: pick(doubts[name]), anchor: left, shown: false };
        window.dispatchEvent(new CustomEvent('parzi:social-aside', { detail }));
        asked.add(name);
        lastAsked = performance.now();
    }
    document.addEventListener('pointerover', event => {
        if (event.pointerType !== 'mouse') return;
        const next = event.target.closest?.('.social-links a') || null;
        if (next !== link) leave(next);
    });
    document.documentElement.addEventListener('pointerleave', () => { link = null; });
    for (const type of ['click', 'auxclick', 'contextmenu']) {
        document.addEventListener(type, event => {
            const clicked = event.target.closest?.('a');
            if (!clicked) return;
            link = null;
            clickedAt = performance.now();
        }, true);
    }

    function away(ms) {
        const seconds = Math.round(ms / 1000);
        if (seconds < 60) return `${seconds} seconds`;
        const minutes = Math.round(seconds / 60);
        if (minutes < 60) return minutes === 1 ? 'a minute' : `${minutes} minutes`;
        const hours = Math.round(minutes / 60);
        return hours === 1 ? 'an hour' : `${hours} hours`;
    }
    let leftAt = null, returns = 0;
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            // Following a link is not wandering off.
            leftAt = performance.now() - clickedAt < 1500 ? null : performance.now();
            link = null;
            return;
        }
        if (leftAt === null) return;
        const gone = performance.now() - leftAt;
        leftAt = null;
        if (gone < 5000 || returns >= 3) return;
        returns++;
        const time = away(gone);
        say(pick(returns === 1
            ? [`${time}. who’s in the other tab?`, `you were gone ${time}. i counted.`, `${time} in another tab. was it a better crow?`]
            : [`${time} this time. should i be worried?`, `gone again. ${time}. i’m keeping a list.`]), 4);
    });
})();
