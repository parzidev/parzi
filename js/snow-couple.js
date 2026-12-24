const near = [
    "aren't you two cold? oh. right. you're snowmen.",
    "he asked her to stay until spring. poor boy."
];
const far = [
    "he's been waiting for her for three nights. i don't like where this is going.",
    "he could write her a hundred letters. or you could've built him a little closer."
];

export function createCoupleObserver(world, host, speak) {
    const seen = new Set();
    let timer;

    function pair() {
        const { balls } = world;
        const bases = balls.filter(base => base.grounded && balls.some(b => b.supportId === base.id));
        if (bases.length !== 2) return null;
        const [a, b] = bases;
        const id = a.id + ':' + b.id;
        const visible = () => {
            if (document.hidden || !host.isConnected) return false;
            const rect = host.getBoundingClientRect();
            return bases.every(base => {
                let head = base, next;
                while ((next = balls.find(b => b.supportId === head.id))) head = next;
                const x = rect.left + head.x, y = rect.bottom - head.y;
                return x >= 0 && x < window.innerWidth && y >= 0 && y < window.innerHeight;
            });
        };
        return { id, visible, distance: Math.abs(a.x - b.x) };
    }

    function stop() { clearTimeout(timer); }
    function notice() {
        stop();
        if (world.balls.length < 4) return;
        let watching = null, ticks = 0, attempts = 0;
        function check() {
            if (world.active || !host.isConnected) return;
            const current = pair();
            // Leave time for a thrown head to land.
            if (!current && ++attempts > 5) return;
            if (current && seen.has(current.id)) return;
            if (!current?.visible()) {
                watching = null;
                ticks = 0;
            } else if (watching !== current.id) {
                watching = current.id;
                ticks = 0;
            } else if (++ticks >= 10) {
                seen.add(current.id);
                const lines = current.distance <= Math.min(230, world.width * .36) ? near : far;
                speak({
                    text: lines[Math.floor(Math.random() * lines.length)],
                    priority: 5,
                    stillRelevant() {
                        const now = pair();
                        return now?.id === current.id && now.visible();
                    }
                });
                return;
            }
            timer = setTimeout(check, 500);
        }
        timer = setTimeout(check, 500);
    }
    return { notice, stop };
}
