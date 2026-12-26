// Shared by the main page and the standalone 2004 view.
function formatServerAge(timestamp = Date.now()) {
    const day = new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(new Date(timestamp));
    const days = Math.max(0, (Date.parse(day + 'T00:00:00Z') - Date.UTC(2025, 10, 7)) / 86400000);
    return `7 Nov 2025 · ${days} ${days === 1 ? 'day' : 'days'}`;
}

// Server Stats - dashboard.parzi.dev/api
(function () {
    const API_URL = 'https://dashboard.parzi.dev/api';

    const ageEl = document.getElementById('server-uptime');
    if (!ageEl) return; // The standalone 2004 view refreshes its own metrics.

    function setProgressColor(percent) {
        if (percent < 50) return 'var(--muted-text)';
        if (percent < 75) return 'var(--warning-color, #9c742d)';
        return 'var(--accent-color)';
    }

    function updateStats(data) {
        // CPU
        const cpuEl = document.getElementById('server-cpu');
        const cpuBar = document.getElementById('server-cpu-bar');
        if (cpuEl) cpuEl.textContent = data.cpu_percent.toFixed(1) + '%';
        if (cpuBar) {
            cpuBar.style.width = Math.max(data.cpu_percent, 2) + '%';
            cpuBar.style.background = setProgressColor(data.cpu_percent);
        }

        // RAM
        const ramEl = document.getElementById('server-ram');
        const ramBar = document.getElementById('server-ram-bar');
        if (ramEl) ramEl.textContent = `${data.ram_used} / ${data.ram_total} (${data.ram_percent.toFixed(1)}%)`;
        if (ramBar) {
            ramBar.style.width = data.ram_percent + '%';
            ramBar.style.background = setProgressColor(data.ram_percent);
        }

        // Disk
        const diskEl = document.getElementById('server-disk');
        const diskBar = document.getElementById('server-disk-bar');
        if (diskEl) diskEl.textContent = `${data.disk_used} / ${data.disk_total} (${data.disk_percent.toFixed(1)}%)`;
        if (diskBar) {
            diskBar.style.width = data.disk_percent + '%';
            diskBar.style.background = setProgressColor(data.disk_percent);
        }

        ageEl.textContent = formatServerAge(data.timestamp);

        // Network
        const netEl = document.getElementById('server-network');
        if (netEl) netEl.textContent = `↑ ${data.network.sent_human}  ↓ ${data.network.recv_human}`;

        // Status indicator
        const statusEl = document.getElementById('server-status-dot');
        if (statusEl) statusEl.textContent = 'Online';
    }

    function fetchStats() {
        fetch(API_URL)
            .then(res => res.json())
            .then(data => updateStats(data))
            .catch(() => {
                const statusEl = document.getElementById('server-status-dot');
                if (statusEl) statusEl.textContent = 'Offline';
                ageEl.textContent = formatServerAge();
                ['server-cpu', 'server-ram', 'server-disk', 'server-network'].forEach(id => {
                    const valueEl = document.getElementById(id);
                    if (valueEl) valueEl.textContent = 'N/A';
                });
            });
    }

    // Initial fetch + refresh every 30 seconds
    fetchStats();
    setInterval(fetchStats, 30000);
})();
