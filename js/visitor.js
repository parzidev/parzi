document.addEventListener('DOMContentLoaded', () => {
    const ipElement = document.getElementById('visitor-ip');
    const locationElement = document.getElementById('visitor-location');
    const ispElement = document.getElementById('visitor-isp');
    const osElement = document.getElementById('visitor-os');
    const batteryElement = document.getElementById('visitor-battery');
    const browserElement = document.getElementById('visitor-browser');
    const deviceElement = document.getElementById('visitor-device');
    const screenElement = document.getElementById('visitor-screen');
    const facingElement = document.getElementById('visitor-facing');
    const postureElement = document.getElementById('visitor-posture');
    const tiltElement = document.getElementById('visitor-tilt');
    const phoneHoldRow = document.getElementById('visitor-phone-hold-row');
    const localTimeElement = document.getElementById('visitor-local-time');
    const timezoneElement = document.getElementById('visitor-timezone');
    const languageElement = document.getElementById('visitor-language');
    const networkElement = document.getElementById('visitor-network');
    const sessionElement = document.getElementById('visitor-session');
    const scanTextElement = document.getElementById('visitor-scan-text');
    const threatLevelElement = document.getElementById('visitor-threat-level');
    const commandElement = document.getElementById('visitor-command');
    const sessionStartedAt = Date.now();
    const scanSteps = [
        'mapping session...',
        'probing viewport...',
        'fingerprint cached',
        'network pulse found',
        'timezone locked',
        'session mapped'
    ];
    const commandSteps = [
        'trace --visitor --live',
        'resolve --node location',
        'scan --display --ratio',
        'read --battery --network',
        'watch --session-clock'
    ];
    let lastOrientationAt = -Infinity;
    let lastPostureAt = -Infinity;
    let currentPose = null, pendingPose = null, poseTimer, ceilingTimer;
    let lastUp = null;
    let ceilingAside = false;
    const phoneLines = {
        flat: ['a table for one.', 'room for my tea?'],
        reading: ['one more page?', 'i kept your place.'],
        upright: ['eye to eye.', 'you blinked.'],
        reclining: ['one more pillow?', 'you said five minutes.'],
        inverted: ['my feet are up here.', 'i’m a bat now.'],
        left: ['left wing down.', 'my tea slid left.'],
        right: ['right wing down.', 'my tea slid right.'],
        leftSide: ['left ear on the pillow?', 'cold side, i hope.'],
        rightSide: ['right ear on the pillow?', 'save me a corner.'],
        away: ['something down there?', 'i’ll wait up here.']
    };
    const visitsByPose = new Map();
    const gravity = { x: null, y: null, z: null };

    // --- OS Detection ---
    if (osElement) {
        osElement.textContent = detectOS();
    }

    // --- Browser Info ---
    if (browserElement) {
        browserElement.textContent = detectBrowser();
    }

    const gpuElement = document.getElementById('visitor-gpu');
    const gpu = gpuElement && detectGraphics();
    if (gpu) {
        gpuElement.textContent = gpu;
        gpuElement.closest('div').hidden = false;
    }

    if (deviceElement) {
        deviceElement.textContent = detectDeviceType();
    }

    updateDisplayInfo();
    if (isMobileVisitor()) setupMotionScan();
    updateLocaleInfo();
    updateNetworkInfo();
    updateSessionInfo();
    updateScanText();
    updateCommandLine();

    window.addEventListener('resize', updateDisplayInfo);
    window.addEventListener('online', updateNetworkInfo);
    window.addEventListener('offline', updateNetworkInfo);

    const connection = getConnection();
    if (connection && typeof connection.addEventListener === 'function') {
        connection.addEventListener('change', updateNetworkInfo);
    }

    window.setInterval(updateLocalTime, 1000);
    window.setInterval(updateSessionInfo, 1000);
    window.setInterval(updateScanText, 1700);
    window.setInterval(updateCommandLine, 2400);

    // --- Battery Info ---
    if (batteryElement) {
        if ('getBattery' in navigator) {
            navigator.getBattery().then(function (battery) {
                function updateBattery() {
                    const level = Math.round(battery.level * 100);
                    const charging = battery.charging ? ' · charging' : '';
                    window.dispatchEvent(new CustomEvent('parzi:battery-sample', {
                        detail: { level, charging: battery.charging }
                    }));
                    batteryElement.textContent = `${level}%${charging}`;
                }

                let wasCharging = battery.charging;
                updateBattery();
                battery.addEventListener('chargingchange', () => {
                    if (!wasCharging && battery.charging) {
                        window.dispatchEvent(new CustomEvent('parzi:visitor-charging'));
                    }
                    wasCharging = battery.charging;
                });

                battery.addEventListener('levelchange', updateBattery);
                battery.addEventListener('chargingchange', updateBattery);
            }).catch(() => { batteryElement.textContent = 'Unavailable'; });
        } else {
            batteryElement.textContent = "Not Supported";
        }
    }

    // --- IP, Location and ISP Info ---
    fetch('https://log.parzi.dev/api/ip')
        .then(response => {
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            return response.json();
        })
        .then(data => {
            const countryCode = typeof data.location?.country_code === 'string' ? data.location.country_code.toUpperCase() : '';
            window.dispatchEvent(new CustomEvent('parzi:visitor-country', { detail: /^[A-Z]{2}$/.test(countryCode) ? countryCode : '' }));
            if (isValidIP(data.ip)) {
                window.dispatchEvent(new CustomEvent('parzi:visitor-ip', { detail: { ip: data.ip, vpn: data.is_vpn === true } }));
            }
            if (!data.is_vpn && !data.is_proxy && typeof weatherModule !== 'undefined') {
                weatherModule.visitorCondition(data.location).then(condition => {
                    if (condition) window.dispatchEvent(new CustomEvent('parzi:visitor-weather', { detail: condition }));
                }).catch(() => {});
            }
            if (ipElement) {
                ipElement.textContent = data.ip || 'Unknown';

                // Click-to-copy IP
                ipElement.addEventListener('click', () => {
                    const ipText = ipElement.textContent.trim();
                    if (!ipText || ipText === 'Loading...' || ipText === 'Error') return;

                    copyText(ipText).then(() => {
                        showCopyFeedback(ipElement);
                        window.dispatchEvent(new CustomEvent('parzi:ip-copied', { detail: { ip: ipText } }));
                    }).catch(error => {
                        console.warn('IP could not be copied:', error.message);
                    });
                });
            }

            if (locationElement) {
                const parts = [];
                if (data.location && data.location.city) {
                    parts.push(data.location.city);
                }
                if (data.location && data.location.country_code) {
                    parts.push(data.location.country_code);
                } else if (data.location && data.location.country) {
                    parts.push(data.location.country);
                }

                locationElement.textContent = parts.length > 0 ? parts.join(', ') : 'Unknown';
                locationElement.title = locationElement.textContent;
            }

            if (ispElement) {
                // Try to get ISP from Company data first, then ASN, then Org
                let isp = 'Unknown';
                if (data.company && data.company.name) {
                    isp = data.company.name;
                } else if (data.asn && data.asn.name) {
                    isp = data.asn.name;
                } else if (data.org) {
                    isp = data.org;
                }
                ispElement.textContent = isp;
                ispElement.title = isp;
            }
        })
        .catch(error => {
            console.error('Error fetching visitor info:', error);
            if (ipElement) ipElement.textContent = 'Error';
            if (locationElement) locationElement.textContent = 'Error';
            if (ispElement) ispElement.textContent = 'Error';
        });

    function isValidIP(value) {
        if (typeof value !== 'string') return false;
        if (value.includes(':')) {
            try { return new URL(`http://[${value}]/`).hostname.startsWith('['); }
            catch { return false; }
        }
        const parts = value.split('.');
        return parts.length === 4 && parts.every(part => /^(0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255);
    }

    function detectOS() {
        const userAgent = navigator.userAgent;

        if (/Android/i.test(userAgent)) return 'Android';
        if (/iPhone|iPad|iPod|like Mac/i.test(userAgent)) return 'iOS';
        if (/Win/i.test(userAgent)) return 'Windows';
        if (/Mac/i.test(userAgent)) return 'macOS';
        if (/Linux/i.test(userAgent)) return 'Linux';

        return 'Unknown OS';
    }

    function detectBrowser() {
        const userAgent = navigator.userAgent;

        if (/Firefox/i.test(userAgent)) return 'Firefox';
        if (/SamsungBrowser/i.test(userAgent)) return 'Samsung Internet';
        if (/OPR|Opera/i.test(userAgent)) return 'Opera';
        if (/Edg/i.test(userAgent)) return 'Edge';
        if (/Chrome|CriOS/i.test(userAgent)) return 'Chrome';
        if (/Safari/i.test(userAgent)) return 'Safari';
        if (/Trident/i.test(userAgent)) return 'Internet Explorer';

        return 'Unknown';
    }

    // "ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)" -> "Apple M4"
    function detectGraphics() {
        try {
            const gl = document.createElement('canvas').getContext('webgl');
            if (!gl) return '';
            const info = gl.getExtension('WEBGL_debug_renderer_info');
            const given = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
            // Firefox names a card from the same family instead of the real one.
            const full = given.replace(/,? or similar$/i, '');
            gl.getExtension('WEBGL_lose_context')?.loseContext();
            const angle = full.match(/^ANGLE \([^,]+,\s*(?:ANGLE Metal Renderer:\s*)?(.+?)(?:,[^,]*)?\)$/);
            const name = (angle ? angle[1] : full)
                .replace(/\s*\(0x[0-9a-f]+\).*$/i, '').replace(/\s+(Direct3D\d*|OpenGL|Vulkan)\b.*$/i, '')
                .replace(/\((R|TM)\)/gi, '').replace(/\s+/g, ' ').trim();
            return /webkit webgl|^mozilla$/i.test(name) ? '' : name && full !== given ? `${name} or similar` : name;
        } catch { return ''; }
    }

    function detectDeviceType() {
        const userAgent = navigator.userAgent;
        const hasTouch = navigator.maxTouchPoints > 0;
        const isTablet = /iPad|Tablet/i.test(userAgent) || (hasTouch && Math.min(screen.width, screen.height) >= 768);
        const isMobile = /Mobi|Android|iPhone|iPod/i.test(userAgent);

        if (isTablet) return 'Tablet';
        if (isMobile) return 'Mobile';

        return hasTouch ? 'Touch desktop' : 'Desktop';
    }

    function isMobileVisitor() {
        const userAgent = navigator.userAgent;
        const mobileUserAgent = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i.test(userAgent);
        const iPadDesktopMode = /Macintosh/i.test(userAgent) && navigator.maxTouchPoints > 1;
        const coarsePointerQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null;
        const hasCoarsePointer = coarsePointerQuery ? coarsePointerQuery.matches : false;
        const compactScreen = Math.min(window.innerWidth, screen.width || window.innerWidth) <= 900;

        return mobileUserAgent || iPadDesktopMode || (hasCoarsePointer && compactScreen);
    }

    function updateDisplayInfo() {
        if (!screenElement) return;

        const ratio = Number(window.devicePixelRatio || 1).toFixed(1).replace('.0', '');
        const viewport = `${window.innerWidth}x${window.innerHeight}`;
        const display = `${screen.width}x${screen.height} @${ratio}x`;
        screenElement.textContent = `${display} / ${viewport}`;
        screenElement.title = `Screen ${display}, viewport ${viewport}`;
    }

    function setupMotionScan() {
        phoneHoldRow?.classList.add('is-visible');
        updatePhoneFallback();
        window.addEventListener('resize', updatePhoneFallback);
        screen.orientation?.addEventListener?.('change', () => {
            updatePhoneFallback();
            if (lastUp) readPose(...lastUp);
        });

        // A browser can expose requestPermission even when access is already granted.
        window.addEventListener('deviceorientation', handleOrientation, true);
        window.addEventListener('deviceorientationabsolute', handleOrientation, true);
        window.addEventListener('devicemotion', handleMotion, true);
    }

    function updatePhoneFallback() {
        if (!postureElement || currentPose) return;
        const type = screen.orientation?.type || (window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait');
        postureElement.textContent = type.startsWith('landscape') ? 'landscape' : 'portrait';
    }

    function ceilingLine() {
        const key = 'parzi:crow-observations:ceiling-day';
        const today = new Date().toDateString();
        try {
            const firstDay = window.localStorage.getItem(key);
            if (firstDay && firstDay !== today) return 'i know this ceiling.';
            if (!firstDay) window.localStorage.setItem(key, today);
        } catch { /* This detail is optional in private browsing. */ }
        return 'nice ceiling.';
    }

    function showPose(pose) {
        if (pose === pendingPose) return;
        pendingPose = pose;
        window.clearTimeout(poseTimer);
        if (pose === currentPose) return;
        // Keep the numbers live, but let a hand settle before the crow comments.
        poseTimer = window.setTimeout(() => {
            if (document.hidden) {
                pendingPose = null;
                return;
            }
            currentPose = pose;
            window.clearTimeout(ceilingTimer);
            const count = visitsByPose.get(pose) || 0;
            visitsByPose.set(pose, count + 1);
            postureElement.textContent = pose === 'ceiling'
                ? ceilingLine() : phoneLines[pose][count % phoneLines[pose].length];

            if (pose === 'ceiling' && !ceilingAside) {
                ceilingTimer = window.setTimeout(() => {
                    const stillRelevant = () => !document.hidden && currentPose === 'ceiling' && pendingPose === 'ceiling';
                    if (!stillRelevant()) return;
                    ceilingAside = true;
                    window.dispatchEvent(new CustomEvent('parzi:visitor-message', {
                        detail: { text: 'don’t drop me on your face.', priority: 2, stillRelevant }
                    }));
                }, 6500);
            }
        }, 500);
    }

    // Components of world-up in device coordinates. Rotate the in-plane axes
    // with the screen so landscape reading isn't mistaken for lying sideways.
    function readPose(x, y, z) {
        if (!postureElement) return;
        lastUp = [x, y, z];
        const angle = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180;
        const side = x * Math.cos(angle) - y * Math.sin(angle);
        const top = x * Math.sin(angle) + y * Math.cos(angle);
        if (z < -0.42) return showPose('ceiling');
        if (z > 0.96) return showPose('flat');
        if (Math.abs(side) > 0.8) return showPose(side > 0 ? 'leftSide' : 'rightSide');
        if (top < -0.75) return showPose('inverted');
        if (Math.abs(side) > 0.28) return showPose(side > 0 ? 'left' : 'right');
        if (top < 0) return showPose('away');
        if (z < -0.12) return showPose('reclining');
        showPose(z < 0.25 ? 'upright' : 'reading');
    }

    function handleMotion(event) {
        // Motion is a fallback when the browser stops supplying orientation.
        if (performance.now() - lastPostureAt < 500) return;
        const sample = event.accelerationIncludingGravity;
        if (!sample || ![sample.x, sample.y, sample.z].every(Number.isFinite)) return;
        for (const axis of ['x', 'y', 'z']) {
            gravity[axis] = gravity[axis] === null ? sample[axis] : gravity[axis] + 0.18 * (sample[axis] - gravity[axis]);
        }
        const { x, y, z } = gravity;
        const strength = Math.hypot(x, y, z);
        if (strength < 6 || strength > 13) return;
        readPose(x / strength, y / strength, z / strength);
        if (performance.now() - lastOrientationAt >= 500) {
            tiltElement?.closest('.phone-hold-row')?.classList.remove('is-visible');
        }
    }

    function handleOrientation(event) {
        const { beta, gamma } = event;
        if (Number.isFinite(beta)) {
            lastOrientationAt = performance.now();
            const pitch = beta * Math.PI / 180;
            // At vertical pitch the side angle no longer affects gravity.
            if (Number.isFinite(gamma) || Math.abs(Math.sin(pitch)) > 0.99) {
                const roll = Number.isFinite(gamma) ? gamma * Math.PI / 180 : 0;
                lastPostureAt = lastOrientationAt;
                readPose(-Math.cos(pitch) * Math.sin(roll), Math.sin(pitch), Math.cos(pitch) * Math.cos(roll));
            }
            if (tiltElement) {
                tiltElement.closest('.phone-hold-row')?.classList.add('is-visible');
                const side = Number.isFinite(gamma) ? ` / ${gamma.toFixed(1)}°` : '';
                const angles = `${beta.toFixed(1)}°${side}`;
                if (tiltElement.textContent !== angles) tiltElement.textContent = angles;
                tiltElement.title = 'Front/back / side tilt';
            }
        }
        let heading = null;
        if (Number.isFinite(event.webkitCompassHeading) && event.webkitCompassHeading >= 0) heading = event.webkitCompassHeading;
        else if ((event.absolute === true || event.type === 'deviceorientationabsolute')
            && [event.alpha, event.beta, event.gamma].every(Number.isFinite)) {
            const alpha = event.alpha * Math.PI / 180;
            const betaRadians = beta * Math.PI / 180;
            const x = -Math.sin(alpha) * Math.cos(betaRadians);
            const y = Math.cos(alpha) * Math.cos(betaRadians);
            // Heading is undefined when the phone's top edge points vertically.
            if (Math.hypot(x, y) > 0.01) heading = Math.atan2(x, y) * 180 / Math.PI;
            else facingElement?.closest('.phone-hold-row')?.classList.remove('is-visible');
        }
        if (heading !== null) {
            heading = ((heading % 360) + 360) % 360;
            const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
            if (facingElement) {
                facingElement.closest('.phone-hold-row')?.classList.add('is-visible');
                facingElement.textContent = `${directions[Math.round(heading / 45) % 8]} ${Math.round(heading) % 360}°`;
            }
        }
    }

    function updateLocaleInfo() {
        if (timezoneElement) {
            const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unknown';
            timezoneElement.textContent = timezone;
            timezoneElement.title = timezone;
        }

        if (languageElement) {
            const languages = navigator.languages?.length ? navigator.languages.join(', ') : navigator.language || 'Unknown';
            languageElement.textContent = navigator.language || 'Unknown';
            languageElement.title = languages;
        }

        updateLocalTime();
    }

    function updateLocalTime() {
        if (!localTimeElement) return;

        localTimeElement.textContent = new Intl.DateTimeFormat(undefined, {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        }).format(new Date());
    }

    function updateNetworkInfo() {
        if (!networkElement) return;

        const connection = getConnection();

        if (!navigator.onLine) {
            networkElement.textContent = 'Offline';
            networkElement.title = 'Offline';
            return;
        }

        if (!connection) {
            networkElement.textContent = 'Online';
            networkElement.title = 'Network details not exposed by this browser';
            return;
        }

        const parts = [];
        if (connection.effectiveType) parts.push(connection.effectiveType.toUpperCase());
        if (connection.downlink) parts.push(`${connection.downlink} Mbps`);
        if (connection.rtt) parts.push(`${connection.rtt}ms`);
        if (connection.saveData) parts.push('save-data');

        networkElement.textContent = parts.length ? parts.join(' / ') : 'Online';
        networkElement.title = networkElement.textContent;
    }

    function updateSessionInfo() {
        if (!sessionElement) return;

        sessionElement.textContent = formatDuration(Date.now() - sessionStartedAt);
    }

    function updateScanText() {
        if (!scanTextElement) return;

        const index = Math.floor((Date.now() - sessionStartedAt) / 1700) % scanSteps.length;
        scanTextElement.textContent = scanSteps[index];

        if (threatLevelElement && Date.now() - sessionStartedAt > 6500) {
            threatLevelElement.textContent = 'profile locked';
        }
    }

    function updateCommandLine() {
        if (!commandElement) return;

        const index = Math.floor((Date.now() - sessionStartedAt) / 2400) % commandSteps.length;
        commandElement.textContent = commandSteps[index];
    }

    function getConnection() {
        return navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    }

    function formatDuration(durationMs) {
        const totalSeconds = Math.floor(durationMs / 1000);
        const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
        const seconds = (totalSeconds % 60).toString().padStart(2, '0');

        return `${minutes}:${seconds}`;
    }
});

function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text);
    }

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();

    return new Promise((resolve, reject) => {
        try {
            document.execCommand('copy') ? resolve() : reject(new Error('Copy failed'));
        } catch (error) {
            reject(error);
        } finally {
            textarea.remove();
        }
    });
}

function showCopyFeedback(ipElement) {
    const tooltip = ipElement.parentElement.querySelector('.copy-tooltip');
    ipElement.classList.add('copied');

    if (tooltip) {
        tooltip.classList.remove('show');
        void tooltip.offsetWidth; // reflow to restart animation
        tooltip.classList.add('show');
    }

    window.clearTimeout(ipElement.copyFeedbackTimeout);
    ipElement.copyFeedbackTimeout = window.setTimeout(() => {
        ipElement.classList.remove('copied');
        if (tooltip) {
            tooltip.classList.remove('show');
        }
    }, 1200);
}
