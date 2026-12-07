// Inertial screen-space flight; positions and velocities survive ownership changes.
(function () {
    'use strict';
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    function advance(state, elapsedMs, { reducedMotion = false } = {}) {
        state.vx = Number.isFinite(state.vx) ? state.vx : 0;
        state.vy = Number.isFinite(state.vy) ? state.vy : 0;
        state.bank = Number.isFinite(state.bank) ? state.bank : 0;
        if (!Number.isFinite(state.x) || !Number.isFinite(state.y)
            || !Number.isFinite(state.targetX) || !Number.isFinite(state.targetY)) {
            state.vx = state.vy = state.bank = 0;
            return { bank: 0 };
        }
        if (['perched', 'landing'].includes(state.motion)) {
            state.vx = state.vy = state.bank = 0;
            return { bank: 0 };
        }
        const now = Date.now();
        if (state.motion === 'takeoff' && state.flightMotionAt !== state.motionAt) {
            state.flightMotionAt = state.motionAt;
            if (!reducedMotion && now - state.motionAt < 350) {
                const side = Math.sign(state.targetX - state.x) || (state.direction === 'left' ? -1 : 1);
                state.vx += side * 34;
                state.vy = Math.min(state.vy, -92);
            }
        }
        let remaining = Number.isFinite(elapsedMs) ? clamp(elapsedMs / 1000, 0, 30) : 0;
        // Small steps preserve capture/braking after background-tab or ownership gaps.
        while (remaining > 0.000001) {
            const dt = Math.min(remaining, 1 / 120);
            const dx = state.targetX - state.x, dy = state.targetY - state.y;
            const distance = Math.hypot(dx, dy);
            const approach = state.motion === 'approach';
            const maxSpeed = approach ? 142 : 174;
            const speed = Math.min(maxSpeed, distance * (approach ? 1.55 : 1.5));
            const inv = distance > 0.00001 ? speed / distance : 0;
            let desiredX = dx * inv, desiredY = dy * inv;
            const age = (now - state.motionAt) / 1000 - remaining;
            if (!reducedMotion && state.motion === 'takeoff' && age >= 0 && age < 0.18)
                desiredY = Math.min(desiredY, -100 * (1 - age / 0.18));
            const response = approach ? 0.16 : 0.36;
            let ax = (desiredX - state.vx) / response;
            let ay = (desiredY - state.vy) / response;
            const acceleration = Math.hypot(ax, ay);
            const limit = approach ? 480 : 260;
            if (acceleration > limit) { ax *= limit / acceleration; ay *= limit / acceleration; }
            state.vx += ax * dt;
            state.vy += ay * dt;
            state.x += state.vx * dt;
            state.y += state.vy * dt;
            const velocity = Math.hypot(state.vx, state.vy);
            const curve = velocity > 12 ? (state.vx * ay - state.vy * ax) / (velocity * 240) : 0;
            const goalBank = reducedMotion ? 0 : clamp(curve * 16, -13, 13);
            // Limit roll rate, including when the target changes abruptly.
            state.bank += clamp(goalBank - state.bank, -38 * dt, 38 * dt);
            remaining -= dt;
        }
        if (reducedMotion) state.bank = 0;
        return { bank: state.bank };
    }
    window.RavenFlight = { advance };
})();
