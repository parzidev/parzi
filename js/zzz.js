(() => {
    const api = 'https://fitbit.parzi.dev/api';
    const status = document.getElementById('sleep-status');
    const details = document.getElementById('sleep-details');
    const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' });
    const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short' });
    const stageNames = { rem: 'REM', deep: 'Deep', light: 'Light' };
    let updating = false;

    function duration(minutes) {
        const total = Math.round(minutes);
        const hours = Math.floor(total / 60);
        if (!hours) return `${total}m`;
        return total % 60 ? `${hours}h ${total % 60}m` : `${hours}h`;
    }

    function instant(value) {
        if (!value) return null;
        const date = new Date(/(Z|[+-]\d\d:\d\d)$/i.test(value) ? value : value + '+03:00');
        return Number.isFinite(date.getTime()) ? date : null;
    }

    function part(tag, className, text) {
        const el = document.createElement(tag);
        el.className = className;
        el.textContent = text;
        return el;
    }

    async function read(path) {
        const response = await fetch(api + path, { cache: 'no-store', signal: AbortSignal.timeout(12000) });
        if (!response.ok) throw new Error('Sleep data unavailable');
        return response.json();
    }

    function renderStages(stages, target) {
        const entries = Object.entries(stageNames).map(([key, label]) => ({
            key, label, minutes: typeof stages?.[key] === 'number' ? stages[key] : stages?.[key]?.minutes
        }));
        const available = entries.filter(s => Number.isFinite(s.minutes) && s.minutes >= 0);
        if (!available.some(s => s.minutes > 0)) return;
        const legend = part('div', 'sleep-legend', '');
        for (const { key, label, minutes } of available) {
            legend.append(part('span', 'stage-' + key, label + ' ' + duration(minutes)));
        }
        target.append(legend);
    }

    // The far bank keeps a lamp for this. null means the reading is missing.
    function announce(asleep) {
        window.parziAsleep = asleep;
        window.dispatchEvent(new CustomEvent('parzi:sleep'));
    }

    async function update() {
        if (updating) return;
        updating = true;
        try {
            const { data } = await read('/sleep/suan?view=portfolio');
            if (typeof data?.is_sleeping !== 'boolean') throw new Error('Missing sleep status');
            announce(data.is_sleeping);
            details.replaceChildren();
            status.classList.remove('loading-value', 'loading-value--long');
            status.textContent = data.is_sleeping ? 'Sleeping' : 'Awake';
            if (data.is_sleeping) {
                const start = instant(data.current_session?.start_time);
                if (start) details.append(part('p', 'sleep-meta', 'Since ' + time.format(start)));
                return;
            }
            let last = data.last_sleep;
            if (!last) {
                const result = await read('/v2/uyku-kocu?days=8&view=portfolio').catch(() => null);
                const hasHistory = Array.isArray(result?.sessions);
                const history = hasHistory ? result.sessions.filter(s => {
                    const end = instant(s?.end_time);
                    return end && end.getTime() <= Date.now() && /^\d{4}-\d{2}-\d{2}$/.test(s.date)
                        && Number.isFinite(s.minutes_asleep) && s.minutes_asleep > 0;
                }) : [];
                last = history.reduce((latest, session) =>
                    !latest || instant(session.end_time) > instant(latest.end_time) ? session : latest, null);
                if (!last) {
                    details.append(part('p', 'sleep-meta', hasHistory ? 'No sleep records' : 'Sleep history unavailable'));
                    return;
                }
            }
            const start = instant(last.start_time);
            const end = instant(last.end_time);
            const asleep = Number.isFinite(last.minutes_asleep) && last.minutes_asleep >= 0;
            const summary = part('p', 'sleep-summary', last.is_main_sleep === false ? 'Last nap' : 'Last sleep');
            if (asleep) summary.append(part('strong', '', duration(last.minutes_asleep)));
            details.append(summary);
            renderStages(last.stages, details);
            if (end) details.append(part('p', 'sleep-meta', day.format(end) + ' · ' + (start ? time.format(start) + '–' : '') + time.format(end)));
        } catch {
            announce(null);
            details.replaceChildren();
            status.classList.remove('loading-value', 'loading-value--long');
            status.textContent = 'Unavailable';
        } finally {
            updating = false;
        }
    }

    update();
    setInterval(update, 5 * 60 * 1000);
})();
