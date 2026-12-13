(() => {
    'use strict';

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const colors = ['#db6545', '#9861cf', '#339b79', '#bd8c28', '#cd5e91'];
    const targets = '.site-header,.profile-section,.visitor-section,.profile-education,.spotify-card,.sleep-section,.fitbit-card,.server-card,.github-card,.galata-preview';
    let active = null;

    function animate(session, element, frames, options) {
        if (motion.matches || !element.animate) return Promise.resolve();
        const effect = element.animate(frames, options);
        session.animations.push(effect);
        return effect.finished.catch(() => {});
    }

    function makeAgent(index) {
        const element = document.createElement('span');
        element.className = 'inertia-agent';
        element.style.setProperty('--agent-color', colors[index]);
        element.innerHTML = '<svg viewBox="0 0 16 21" aria-hidden="true"><path d="M1 1v16l4-4 3 6 3-1-3-6h6z"/></svg><span>agent ' + (index + 1) + '</span>';
        return element;
    }

    function settle(session) {
        if (active !== session || session.stage !== 'entering') return;
        session.stage = 'quiet';
        session.root.hidden = true;
        session.scene.hidden = false;
        session.agents.remove();
        document.body.dataset.inertia = 'quiet';
        session.destroyRoom = window.ParziRoom?.mount(session.scene);
        const view = session.scene.querySelector('.room-view');
        view.scrollLeft = Math.max(0, view.scrollWidth * .85 - view.clientWidth / 2);
        view.focus({ preventScroll: true });
    }

    async function dismantle(session) {
        const visible = [...session.root.querySelectorAll(targets)].filter(element => {
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight;
        });
        const agents = Array.from({ length: Math.min(5, visible.length) }, (_, index) => makeAgent(index));
        session.agents.append(...agents);
        await Promise.all(agents.map(async (agent, index) => {
            const startX = index % 2 ? innerWidth + 30 : -70;
            let x = startX, y = Math.max(30, innerHeight * (index + 1) / (agents.length + 1));
            agent.style.transform = 'translate(' + x + 'px,' + y + 'px)';
            for (let step = index; step < visible.length; step += agents.length) {
                if (active !== session || session.stage !== 'entering') return;
                const element = visible[step], rect = element.getBoundingClientRect();
                const nextX = Math.max(16, Math.min(innerWidth - 78, rect.left + rect.width * .65));
                const nextY = Math.max(24, Math.min(innerHeight - 35, rect.top + 16));
                await animate(session, agent, [
                    { transform: 'translate(' + x + 'px,' + y + 'px)' },
                    { transform: 'translate(' + nextX + 'px,' + nextY + 'px)' }
                ], { duration: 340, delay: step === index ? index * 75 : 0, easing: 'cubic-bezier(.22,.7,.3,1)', fill: 'forwards' });
                if (active !== session || session.stage !== 'entering') return;
                x = nextX; y = nextY;
                await animate(session, element, [
                    { opacity: 1, clipPath: 'inset(0 0 0 0)' },
                    { opacity: 0, clipPath: 'inset(0 0 100% 0)' }
                ], { duration: 460, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
            }
        }));
        settle(session);
    }

    function enter() {
        if (active) return;
        const root = document.querySelector('.page-container');
        if (!root) return;
        const scene = document.createElement('main');
        scene.className = 'inertia-scene';
        scene.hidden = true;
        scene.innerHTML = `
            <div class="room-view" tabindex="-1">
                <div class="room-art">
                    <img src="images/besiktas-room.png" width="1672" height="941" draggable="false"
                         alt="An empty chair at my desk in Beşiktaş. Tea, headphones and a tiny figurine next to the monitor. A crow watches the ferry pass Maiden’s Tower at dusk.">
                </div>
            </div>
            <button class="room-back" aria-label="Back to parzi.dev">
                <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M10 4 3 11l7 7M3 11h16"/></svg>
            </button>`;
        const leaveRoom = () => window.dispatchEvent(new Event('parzi:room-exit'));
        scene.querySelector('.room-back').addEventListener('click', leaveRoom);
        scene.querySelector('img').addEventListener('error', () => {
            if (active?.scene === scene) leaveRoom();
        });
        const agents = document.createElement('div');
        agents.className = 'inertia-agents';
        agents.setAttribute('aria-hidden', 'true');
        const session = active = {
            root, scene, agents, stage: 'entering', animations: [],
            scrollX: window.scrollX, scrollY: window.scrollY,
            focus: document.activeElement, hidden: root.hidden, inert: root.inert
        };
        root.inert = true;
        document.body.dataset.inertia = 'entering';
        document.body.append(scene, agents);
        if (motion.matches) settle(session);
        else dismantle(session).catch(() => settle(session));
    }

    function exit({ immediate = false } = {}) {
        const session = active;
        if (!session) return;
        active = null;
        session.stage = 'leaving';
        for (const effect of session.animations) effect.cancel();
        session.destroyRoom?.();
        session.scene.remove();
        session.agents.remove();
        session.root.hidden = session.hidden;
        session.root.inert = session.inert;
        delete document.body.dataset.inertia;
        window.scrollTo({ top: session.scrollY, left: session.scrollX, behavior: 'instant' });
        if (session.focus?.isConnected && typeof session.focus.focus === 'function') {
            session.focus.focus({ preventScroll: true });
        }
        window.dispatchEvent(new Event('resize'));
        if (!immediate && !session.hidden && !motion.matches) window.__swarmRebuild?.start();
    }

    motion.addEventListener('change', () => {
        if (motion.matches && active?.stage === 'entering') {
            const session = active;
            session.stage = 'changing';
            for (const effect of session.animations) effect.cancel();
            session.stage = 'entering';
            settle(session);
        }
    });
    window.addEventListener('pagehide', () => exit({ immediate: true }));
    window.parziInertia = { enter, exit };
})();
