(() => {
    const api = 'https://fitbit.parzi.dev/api';
    const status = document.getElementById('sleep-status');
    const details = document.getElementById('sleep-details');
    const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' });
    const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short' });
    const stageNames = { rem: 'REM', deep: 'Deep', light: 'Light' };
    let history = [];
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

    function renderComparison(last, target) {
        const nights = new Map();
        for (const s of history) {
            if (s.is_main_sleep && s.date && s.date < last.date && Number.isFinite(s.minutes_asleep) && s.minutes_asleep > 0) {
                nights.set(s.date, Math.max(nights.get(s.date) || 0, s.minutes_asleep));
            }
        }
        const dates = [...nights.keys()].sort().reverse().slice(0, 7);
        if (dates.length) {
            const previous = dates[0];
            const date = instant(previous + 'T12:00:00');
            target.append(part('p', 'sleep-comparison', `Previous sleep · ${day.format(date)} · ${duration(nights.get(previous))}`));
        }
        if (dates.length < 3) return;
        const mean = dates.reduce((sum, date) => sum + nights.get(date), 0) / dates.length;
        const delta = Math.round(last.minutes_asleep - mean);
        const change = delta ? duration(Math.abs(delta)) + (delta < 0 ? ' below' : ' above') : 'At';
        target.append(part('p', 'sleep-comparison', `${change} ${dates.length}-night average`));
    }

    function addDisclosure(content) {
        if (!content.childNodes.length) return;
        const disclosure = document.createElement('details');
        disclosure.className = 'sleep-disclosure';
        disclosure.append(part('summary', '', 'Details'), content);
        details.append(disclosure);
    }

    async function update() {
        if (updating) return;
        updating = true;
        try {
            const { data } = await read('/sleep/suan');
            if (typeof data?.is_sleeping !== 'boolean') throw new Error('Missing sleep status');
            details.replaceChildren();
            status.classList.remove('loading-value', 'loading-value--long');
            status.textContent = data.is_sleeping ? 'Sleeping' : 'Awake';
            if (data.is_sleeping) {
                const start = instant(data.current_session?.start_time);
                if (start) {
                    const extra = document.createElement('div');
                    extra.append(part('p', 'sleep-meta', 'Since ' + time.format(start)));
                    addDisclosure(extra);
                }
                return;
            }
            // Refresh history even when today's endpoint has no completed sleep yet.
            const result = await read('/v2/uyku-kocu?days=8').catch(() => null);
            const hasHistory = Array.isArray(result?.sessions);
            history = hasHistory ? result.sessions.filter(s =>
                s && /^\d{4}-\d{2}-\d{2}$/.test(s.date) &&
                Number.isFinite(s.minutes_asleep) && s.minutes_asleep > 0 &&
                instant(s.end_time) && instant(s.end_time).getTime() <= Date.now()
            ) : [];
            const last = data.last_sleep || history.reduce((latest, session) =>
                !latest || instant(session.end_time) > instant(latest.end_time) ? session : latest, null);
            if (!last) {
                details.append(part('p', 'sleep-meta', hasHistory ? 'No sleep records' : 'Sleep history unavailable'));
                return;
            }
            const start = instant(last.start_time);
            const end = instant(last.end_time);
            const asleep = Number.isFinite(last.minutes_asleep) && last.minutes_asleep >= 0;
            const summary = part('p', 'sleep-summary', last.is_main_sleep === false ? 'Last nap' : 'Last sleep');
            if (asleep) summary.append(part('strong', '', duration(last.minutes_asleep)));
            details.append(summary);
            renderStages(last.stages, details);
            const extra = document.createElement('div');
            if (end) extra.append(part('p', 'sleep-meta', day.format(end) + ' · ' + (start ? time.format(start) + '–' : '') + time.format(end)));
            if (last.is_main_sleep && last.date && asleep) {
                renderComparison(last, extra);
            }
            addDisclosure(extra);
        } catch {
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
