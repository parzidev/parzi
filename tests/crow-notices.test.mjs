import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../js/crow-notices.js', import.meta.url), 'utf8');
function setup() {
    let now = 100000;
    const doc = new Map(), lines = [];
    const document = {
        hidden: false, documentElement: { addEventListener() {} },
        addEventListener: (name, cb) => doc.set(name, cb)
    };
    vm.runInNewContext(source, {
        document, window: { dispatchEvent: event => lines.push(event.detail.text) }, performance: { now: () => now },
        CustomEvent: class { constructor(type, options) { this.detail = options.detail; } }
    });
    const target = name => ({ closest: selector => name && (selector === 'a' || selector === '.social-links a') ? links[name] : null });
    const links = Object.fromEntries(['linkedin', 'github'].map(name => [name, { classList: { contains: key => key === name } }]));
    return {
        lines, wait: ms => { now += ms; },
        over: name => doc.get('pointerover')({ pointerType: 'mouse', target: target(name) }),
        click: name => doc.get('click')({ target: target(name) }),
        hide: hidden => { document.hidden = hidden; doc.get('visibilitychange')(); }
    };
}

test('asks once about a link someone stood on and left', () => {
    const page = setup();
    page.over('linkedin'); page.wait(300); page.over(null);
    assert.equal(page.lines.length, 0, 'passing over is not hesitation');
    page.over('linkedin'); page.wait(2000); page.over(null);
    assert.equal(page.lines.length, 1);
    assert.match(page.lines[0], /linkedin/);
    page.wait(60000); page.over('linkedin'); page.wait(2000); page.over(null);
    assert.equal(page.lines.length, 1);
});

test('a clicked link is not a doubt, and following it is not leaving', () => {
    const page = setup();
    page.over('github'); page.wait(2000); page.click('github'); page.over(null);
    page.hide(true); page.wait(30000); page.hide(false);
    assert.equal(page.lines.length, 0);
});

test('counts the time in another tab', () => {
    const page = setup();
    page.hide(true); page.wait(2000); page.hide(false);
    assert.equal(page.lines.length, 0);
    page.hide(true); page.wait(14200); page.hide(false);
    assert.match(page.lines[0], /14 seconds/);
    page.hide(true); page.wait(180000); page.hide(false);
    assert.match(page.lines[1], /3 minutes/);
});

test('the GPU row drops driver noise and stays empty when the browser hides it', () => {
    const visitor = readFileSync(new URL('../js/visitor.js', import.meta.url), 'utf8');
    const code = visitor.slice(visitor.indexOf('    function detectGraphics()'), visitor.indexOf('    function detectDeviceType()'));
    const name = renderer => vm.runInNewContext(`${code}; detectGraphics()`, { document: { createElement: () => ({ getContext: () => renderer === null ? null : {
        getExtension: key => key === 'WEBGL_debug_renderer_info' ? {} : { loseContext() {} }, getParameter: () => renderer
    } }) } });
    assert.equal(name('ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)'), 'Apple M4');
    assert.equal(name('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'NVIDIA GeForce RTX 3060');
    assert.equal(name('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'Intel UHD Graphics 620');
    assert.equal(name('ANGLE (NVIDIA, NVIDIA GeForce RTX 2080 Ti (0x00001E07) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'NVIDIA GeForce RTX 2080 Ti');
    assert.equal(name('ANGLE (NVIDIA, NVIDIA GeForce RTX 2080 Ti Direct3D11 vs_5_0 ps_5_0, D3D11-27.21.14.5671)'), 'NVIDIA GeForce RTX 2080 Ti');
    assert.equal(name('ANGLE (NVIDIA, NVIDIA GeForce GTX 980 Direct3D11 vs_5_0 ps_5_0), or similar'), 'NVIDIA GeForce GTX 980 or similar');
    assert.equal(name('Adreno (TM) 730'), 'Adreno 730');
    assert.equal(name('Apple GPU'), 'Apple GPU');
    assert.equal(name('WebKit WebGL'), '');
    assert.equal(name(null), '');
});
