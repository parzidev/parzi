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

    function renderStages(stages) {
        const entries = Object.entries(stageNames).map(([key, label]) => ({
            key, label, minutes: typeof stages?.[key] === 'number' ? stages[key] : stages?.[key]?.minutes
        }));
        if (!entries.every(s => Number.isFinite(s.minutes) && s.minutes >= 0) || !entries.some(s => s.minutes > 0)) return;

        const bar = part('div', 'sleep-bar', '');
        bar.setAttribute('aria-hidden', 'true');
        const legend = part('div', 'sleep-legend', '');
        for (const { key, label, minutes } of entries) {
            const segment = part('span', 'stage-' + key, '');
            segment.style.flexGrow = minutes;
            bar.append(segment);
            legend.append(part('span', 'stage-' + key, label + ' ' + duration(minutes)));
        }
        details.append(bar, legend);
    }

    function renderComparison(last) {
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
            details.append(part('p', 'sleep-comparison', `Previous sleep · ${day.format(date)} · ${duration(nights.get(previous))}`));
        }
        if (dates.length < 3) return;
        const mean = dates.reduce((sum, date) => sum + nights.get(date), 0) / dates.length;
        const delta = Math.round(last.minutes_asleep - mean);
        const change = delta ? duration(Math.abs(delta)) + (delta < 0 ? ' below' : ' above') : 'At';
        details.append(part('p', 'sleep-comparison', `${change} ${dates.length}-night average`));
    }

    async function update() {
        if (updating) return;
        updating = true;
        try {
            const { data } = await read('/sleep/suan');
            if (typeof data?.is_sleeping !== 'boolean') throw new Error('Missing sleep status');
            details.replaceChildren();
            status.textContent = data.is_sleeping ? 'Sleeping' : 'Awake';
            if (data.is_sleeping) {
                const start = instant(data.current_session?.start_time);
                if (start) status.append(part('span', 'sleep-meta', 'since ' + time.format(start)));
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
            if (end) summary.append(part('span', 'sleep-meta', day.format(end) + ' · ' + (start ? time.format(start) + '–' : '') + time.format(end)));
            details.append(summary);
            renderStages(last.stages);
            if (last.is_main_sleep && last.date && asleep) {
                renderComparison(last);
            }
        } catch {
            details.replaceChildren();
            status.textContent = 'Unavailable';
        } finally {
            updating = false;
        }
    }

    update();
    setInterval(update, 5 * 60 * 1000);
})();
