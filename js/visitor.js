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
        'gravity channel armed',
        'timezone locked',
        'session mapped'
    ];
    const commandSteps = [
        'trace --visitor --live',
        'resolve --node location',
        'scan --display --ratio',
        'read --gravity x y z',
        'read --battery --network',
        'watch --session-clock'
    ];
    let receivedOrientationData = false;
    let orientationListenerStarted = false;
    let motionListenerStarted = false;
    let receivedMotionData = false;
    const gravity = { x: null, y: null, z: null };
    const sensorButton = document.getElementById('visitor-sensor-permission');

    // --- OS Detection ---
    if (osElement) {
        osElement.textContent = detectOS();
    }

    // --- Browser Info ---
    if (browserElement) {
        browserElement.textContent = detectBrowser();
    }

    if (deviceElement) {
        deviceElement.textContent = detectDeviceType();
    }

    const showPhoneHoldInfo = isMobileVisitor();
    document.querySelectorAll('.phone-hold-row').forEach(row => {
        if (showPhoneHoldInfo) row.classList.add('is-visible');
        else row.remove();
    });
    updateDisplayInfo();
    if (showPhoneHoldInfo) setupMotionScan();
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
        const orientation = window.DeviceOrientationEvent;
        const motion = window.DeviceMotionEvent;
        if (!orientation && !motion) {
            updatePhoneFallback();
            return;
        }
        if ((orientation && typeof orientation.requestPermission === 'function') ||
            (motion && typeof motion.requestPermission === 'function')) {
            updatePhoneFallback();
            sensorButton.hidden = false;
            sensorButton.addEventListener('click', requestSensors);
            return;
        }
        startSensorListeners(Boolean(orientation), Boolean(motion));
    }

    function requestSensors() {
        const orientation = window.DeviceOrientationEvent;
        const motion = window.DeviceMotionEvent;
        // Both requests are initiated synchronously within the user gesture.
        const request = sensor => {
            if (!sensor) return Promise.resolve(false);
            try {
                return typeof sensor.requestPermission === 'function'
                    ? Promise.resolve(sensor.requestPermission(true)).then(result => result === 'granted', () => false)
                    : Promise.resolve(true);
            } catch { return Promise.resolve(false); }
        };
        const orientationRequest = request(orientation);
        const motionRequest = request(motion);
        Promise.all([orientationRequest, motionRequest]).then(([allowOrientation, allowMotion]) => {
            sensorButton.hidden = true;
            if (allowOrientation || allowMotion) startSensorListeners(allowOrientation, allowMotion);
            else if (postureElement) postureElement.textContent = 'Denied';
        });
    }

    function updatePhoneFallback() {
        if (!postureElement || receivedMotionData || receivedOrientationData) return;
        const type = screen.orientation?.type || (window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait');
        postureElement.textContent = type.startsWith('landscape') ? 'Screen landscape' : 'Screen portrait';
    }

    function startSensorListeners(orientation, motion) {
        if (orientation && !orientationListenerStarted) {
            orientationListenerStarted = true;
            window.addEventListener('deviceorientation', handleOrientation, true);
            window.addEventListener('deviceorientationabsolute', handleOrientation, true);
        }
        if (motion && !motionListenerStarted) {
            motionListenerStarted = true;
            window.addEventListener('devicemotion', handleMotion, true);
        }
        window.setTimeout(updatePhoneFallback, 2500);
    }

    function handleMotion(event) {
        const sample = event.accelerationIncludingGravity;
        if (!sample || ![sample.x, sample.y, sample.z].every(Number.isFinite)) return;
        for (const axis of ['x', 'y', 'z']) {
            gravity[axis] = gravity[axis] === null ? sample[axis] : gravity[axis] + 0.18 * (sample[axis] - gravity[axis]);
        }
        receivedMotionData = true;
        const { x, y, z } = gravity;
        const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
        let label = 'Phone tilted';
        if (Math.max(ax, ay, az) >= 5.5) {
            if (az > 7 && az > ax && az > ay) label = z >= 0 ? 'Flat, screen up' : 'Flat, screen down';
            else if (ay > 7 && ay > ax && ay > az) label = 'Phone upright';
            else if (ax > 7 && ax > ay && ax > az) label = `Looks like lying on ${x > 0 ? 'right' : 'left'} shoulder`;
        }
        if (postureElement) postureElement.textContent = label;
    }

    function handleOrientation(event) {
        if (Number.isFinite(event.beta) && Number.isFinite(event.gamma)) {
            receivedOrientationData = true;
            const beta = event.beta;
            const gamma = event.gamma;
            if (tiltElement) {
                tiltElement.textContent = `${Math.round(beta)}° / ${Math.round(gamma)}°`;
                tiltElement.title = 'Front/back / side tilt';
            }
            if (!receivedMotionData && postureElement && Math.abs(beta) < 24 && Math.abs(gamma) < 24) postureElement.textContent = 'Flat, screen up';
            else if (!receivedMotionData && postureElement && Math.abs(beta) > 156 && Math.abs(gamma) < 24) postureElement.textContent = 'Flat, screen down';
            else if (!receivedMotionData && postureElement && Math.abs(gamma) > 42) postureElement.textContent = `Looks like lying on ${gamma > 0 ? 'right' : 'left'} shoulder`;
            else if (!receivedMotionData && postureElement && Math.abs(beta) > 58 && Math.abs(beta) < 124) postureElement.textContent = 'Upright';
            else if (!receivedMotionData && postureElement) postureElement.textContent = 'Phone tilted';
        }
        let heading = null;
        if (Number.isFinite(event.webkitCompassHeading) && event.webkitCompassHeading >= 0) heading = event.webkitCompassHeading;
        else if ((event.absolute === true || event.type === 'deviceorientationabsolute')
            && [event.alpha, event.beta, event.gamma].every(Number.isFinite)) {
            const alpha = event.alpha * Math.PI / 180;
            const beta = event.beta * Math.PI / 180;
            const x = -Math.sin(alpha) * Math.cos(beta);
            const y = Math.cos(alpha) * Math.cos(beta);
            // Heading is undefined when the phone's top edge points vertically.
            if (Math.hypot(x, y) > 0.01) heading = Math.atan2(x, y) * 180 / Math.PI;
            else if (facingElement) facingElement.textContent = '—';
        }
        if (heading !== null) {
            receivedOrientationData = true;
            heading = ((heading % 360) + 360) % 360;
            const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
            if (facingElement) facingElement.textContent = `${directions[Math.round(heading / 45) % 8]} ${Math.round(heading) % 360}°`;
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
