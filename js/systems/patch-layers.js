// Combined patch layers
// These are monkey-patches that modify prototype methods.
// In a full refactor, these should be merged into their canonical implementations.

// --- Patch block 5 (from line ~14507) ---
(() => {
                                    const TU = window.TU || {};
                                    (function () {
                                        const __p = ({
                                            id: 'experience_optimized_v2',
                                            order: 10,
                                            description: "交互/渲染体验优化（v2）",
                                            apply: () => {
                                                const TU = window.TU || {};
                                                const Game = TU.Game;
                                                const Renderer = TU.Renderer;
                                                const TouchController = TU.TouchController;

                                                // ───────────────────── Crosshair UX (移动端默认显示时避免左上角“悬空”) ─────────────────────
                                                try {
                                                    const style = document.createElement('style');
                                                    style.id = 'patch-crosshair-style';
                                                    style.textContent = `
            /* 默认隐藏（用 opacity 控制，不影响布局；兼容原有 display:block 的媒体查询） */
            #crosshair {
              opacity: 0;
              transform: scale(0.9);
              transition: opacity 140ms ease, transform 140ms ease;
            }
            #crosshair.crosshair-active { opacity: 1; transform: scale(1); }
            #crosshair.crosshair-idle { opacity: 0.55; transform: scale(0.95); }
          `;
                                                    document.head.appendChild(style);
                                                } catch { }

                                                // ───────────────────────── Patch TouchController：多指更稳 + 自适应摇杆半径 ─────────────────────────
                                                if (TouchController && TouchController.prototype) {
                                                    TouchController.prototype._init = function () {
                                                        const joystickEl = document.getElementById('joystick');
                                                        const thumbEl = document.getElementById('joystick-thumb');
                                                        const crosshairEl = document.getElementById('crosshair');

                                                        const canvas = this.game && this.game.canvas;

                                                        // 兼容：缺少关键节点则直接返回
                                                        if (!joystickEl || !thumbEl || !canvas) return;

                                                        // 让浏览器知道这里不会滚动（减少一些浏览器的触控延迟）
                                                        try { canvas.style.touchAction = 'none'; } catch { }
                                                        try { joystickEl.style.touchAction = 'none'; } catch { }

                                                        // 十字准星：默认透明，第一次设定目标后才显示
                                                        if (crosshairEl) {
                                                            crosshairEl.classList.remove('crosshair-active', 'crosshair-idle');
                                                        }

                                                        // 安全区（防误触）：根据 UI 实际位置动态计算
                                                        const safeRects = [];
                                                        const expandRect = (r, m) => ({ left: r.left - m, top: r.top - m, right: r.right + m, bottom: r.bottom + m });
                                                        const hitRect = (r, x, y) => (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);

                                                        const refreshSafeZones = () => {
                                                            safeRects.length = 0;

                                                            // joystick 安全区
                                                            try {
                                                                const jr = joystickEl.getBoundingClientRect();
                                                                const m = Math.max(18, jr.width * 0.18);
                                                                safeRects.push(expandRect(jr, m));

                                                                // 同步摇杆最大位移：跟随 joystick 尺寸
                                                                this._joyMaxDist = Math.max(30, Math.min(90, jr.width * 0.35));
                                                            } catch {
                                                                this._joyMaxDist = 50;
                                                            }

                                                            // action buttons 安全区
                                                            try {
                                                                const act = document.querySelector('.action-buttons');
                                                                if (act) {
                                                                    const ar = act.getBoundingClientRect();
                                                                    safeRects.push(expandRect(ar, 18));
                                                                }
                                                            } catch { }

                                                            // jump button 安全区
                                                            try {
                                                                const jc = document.querySelector('.jump-container');
                                                                if (jc) {
                                                                    const r = jc.getBoundingClientRect();
                                                                    safeRects.push(expandRect(r, 18));
                                                                }
                                                            } catch { }

                                                            // minimap 安全区（防止在边缘误触到画布瞄准）
                                                            try {
                                                                const mm = document.getElementById('minimap');
                                                                if (mm && mm.offsetParent !== null) {
                                                                    const r = mm.getBoundingClientRect();
                                                                    safeRects.push(expandRect(r, 14));
                                                                }
                                                            } catch { }
                                                        };

                                                        this._refreshSafeZones = refreshSafeZones;
                                                        refreshSafeZones();
                                                        window.addEventListener('resize', refreshSafeZones, { passive: true });
                                                        window.addEventListener('orientationchange', refreshSafeZones, { passive: true });

                                                        const findTouch = (touchList, id) => {
                                                            if (!touchList) return null;
                                                            for (let i = 0; i < touchList.length; i++) {
                                                                const t = touchList[i];
                                                                if (t && t.identifier === id) return t;
                                                            }
                                                            return null;
                                                        };

                                                        const inSafeZone = (x, y) => {
                                                            for (let i = 0; i < safeRects.length; i++) {
                                                                if (hitRect(safeRects[i], x, y)) return true;
                                                            }
                                                            return false;
                                                        };

                                                        // ── Joystick：绑定自己的 touchId，避免与准星/按钮互相抢
                                                        this.joystick.touchId = null;

                                                        joystickEl.addEventListener('touchstart', (e) => {
                                                            // 防止页面滑动/缩放
                                                            e.preventDefault();

                                                            // 已经有 joystick touch 在控制时，不抢占
                                                            if (this.joystick.touchId !== null) return;

                                                            const t = e.changedTouches && e.changedTouches[0];
                                                            if (!t) return;

                                                            this.joystick.touchId = t.identifier;
                                                            this.joystick.active = true;

                                                            // joystick 基准点：固定在底座中心
                                                            const rect = joystickEl.getBoundingClientRect();
                                                            this.joystick.startX = rect.left + rect.width / 2;
                                                            this.joystick.startY = rect.top + rect.height / 2;

                                                            this._updateJoystick(t.clientX, t.clientY, thumbEl);
                                                        }, { passive: false });

                                                        joystickEl.addEventListener('touchmove', (e) => {
                                                            e.preventDefault();
                                                            if (!this.joystick.active || this.joystick.touchId === null) return;

                                                            const t = findTouch(e.touches, this.joystick.touchId) || findTouch(e.changedTouches, this.joystick.touchId);
                                                            if (!t) return;

                                                            this._updateJoystick(t.clientX, t.clientY, thumbEl);
                                                        }, { passive: false });

                                                        const endJoy = (e) => {
                                                            e.preventDefault();
                                                            if (this.joystick.touchId === null) return;

                                                            // 只有结束了 joystick 自己的 touch 才归零
                                                            const ended = findTouch(e.changedTouches, this.joystick.touchId);
                                                            if (!ended) return;

                                                            this.joystick.active = false;
                                                            this.joystick.touchId = null;
                                                            this.joystick.dx = 0;
                                                            this.joystick.dy = 0;
                                                            thumbEl.style.transform = 'translate(-50%, -50%)';
                                                        };

                                                        joystickEl.addEventListener('touchend', endJoy, { passive: false });
                                                        joystickEl.addEventListener('touchcancel', endJoy, { passive: false });

                                                        // ── Buttons：沿用原有逻辑
                                                        this._setupButton('btn-jump', 'jump');
                                                        this._setupButton('btn-mine', 'mine');
                                                        this._setupButton('btn-place', 'place');

                                                        // ── Crosshair：允许“设定一次目标后松手继续挖/放”
                                                        const setCrosshairState = (state) => {
                                                            if (!crosshairEl) return;
                                                            crosshairEl.classList.toggle('crosshair-active', state === 'active');
                                                            crosshairEl.classList.toggle('crosshair-idle', state === 'idle');
                                                            if (state === 'hidden') crosshairEl.classList.remove('crosshair-active', 'crosshair-idle');
                                                        };

                                                        canvas.addEventListener('touchstart', (e) => {
                                                            // 阻止双指缩放/滚动（尤其 iOS）
                                                            e.preventDefault();

                                                            if (!e.changedTouches) return;

                                                            // 如果当前没有正在拖动的准星，就从新 touch 中挑一个合适的
                                                            if (this.targetTouchId === null) {
                                                                for (let i = 0; i < e.changedTouches.length; i++) {
                                                                    const t = e.changedTouches[i];
                                                                    if (!t) continue;

                                                                    // 过滤掉靠近摇杆/按钮/小地图的触点，防误触
                                                                    if (inSafeZone(t.clientX, t.clientY)) continue;

                                                                    this.targetTouchId = t.identifier;
                                                                    if (crosshairEl) {
                                                                        this._updateCrosshair(t.clientX, t.clientY, crosshairEl);
                                                                        // 第一次设定目标：开启 hasTarget
                                                                        this.crosshair.visible = true;
                                                                        setCrosshairState('active');
                                                                    }
                                                                    break;
                                                                }
                                                            } else {
                                                                // 已在拖动：不抢占
                                                            }
                                                        }, { passive: false });

                                                        canvas.addEventListener('touchmove', (e) => {
                                                            e.preventDefault();
                                                            if (this.targetTouchId === null) return;

                                                            const t = findTouch(e.touches, this.targetTouchId) || findTouch(e.changedTouches, this.targetTouchId);
                                                            if (!t || !crosshairEl) return;

                                                            this._updateCrosshair(t.clientX, t.clientY, crosshairEl);
                                                            // 正在拖动时保持 active
                                                            if (this.crosshair.visible) setCrosshairState('active');
                                                        }, { passive: false });

                                                        const endCross = (e) => {
                                                            e.preventDefault();
                                                            if (this.targetTouchId === null) return;

                                                            const ended = findTouch(e.changedTouches, this.targetTouchId);
                                                            if (!ended) return;

                                                            this.targetTouchId = null;
                                                            // 松手后：保留目标点，但变为 idle（更不遮挡）
                                                            if (this.crosshair.visible) setCrosshairState('idle');
                                                        };

                                                        canvas.addEventListener('touchend', endCross, { passive: false });
                                                        canvas.addEventListener('touchcancel', endCross, { passive: false });
                                                    };

                                                    // 自适应摇杆半径（maxDist 与 UI 尺寸匹配）
                                                    TouchController.prototype._updateJoystick = function (tx, ty, thumbEl) {
                                                        let dx = tx - this.joystick.startX;
                                                        let dy = ty - this.joystick.startY;

                                                        const maxDist = (typeof this._joyMaxDist === 'number' && isFinite(this._joyMaxDist)) ? this._joyMaxDist : 50;
                                                        const dist = Math.sqrt(dx * dx + dy * dy);

                                                        if (dist > maxDist) {
                                                            dx = dx / dist * maxDist;
                                                            dy = dy / dist * maxDist;
                                                        }

                                                        this.joystick.dx = dx / maxDist;
                                                        this.joystick.dy = dy / maxDist;

                                                        thumbEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
                                                    };

                                                    // Crosshair：只做坐标更新（与原逻辑兼容）
                                                    TouchController.prototype._updateCrosshair = function (x, y, el) {
                                                        this.crosshair.x = x;
                                                        this.crosshair.y = y;
                                                        // 40x40
                                                        el.style.left = (x - 20) + 'px';
                                                        el.style.top = (y - 20) + 'px';
                                                    };
                                                }

                                                // ───────────────────────── Patch Renderer：缓存天空渐变 + 星星更省 + 视差降采样 ─────────────────────────
                                                if (Renderer && Renderer.prototype) {
                                                    const origResize = Renderer.prototype.resize;
                                                    Renderer.prototype.resize = function () {
                                                        origResize.call(this);
                                                        // 尺寸变化时清空缓存
                                                        this._skyGrad = null;
                                                        this._skyBucket = -1;
                                                        this._skyGradH = 0;

                                                        this._stars = null;
                                                        this._starsW = 0;
                                                        this._starsH = 0;
                                                        this._starsCount = 0;

                                                        this._parallaxGrad = null;
                                                        this._parallaxGradH = 0;
                                                    };

                                                    Renderer.prototype._ensureStars = function () {
                                                        const want = (this.lowPower ? 40 : 80);
                                                        if (this._stars && this._starsCount === want && this._starsW === this.w && this._starsH === this.h) return;

                                                        const stars = new Array(want);
                                                        const w = Math.max(1, this.w);
                                                        const h = Math.max(1, this.h * 0.5);

                                                        // 保持“看起来随机但稳定”的分布：沿用原有的取模方案
                                                        for (let i = 0; i < want; i++) {
                                                            const sx = (12345 * i * 17) % w;
                                                            const sy = (12345 * i * 31) % h;
                                                            const size = (i % 3) + 1;
                                                            const phase = i * 1.73;
                                                            const baseA = 0.55 + (i % 7) * 0.05; // 0.55~0.85
                                                            stars[i] = { x: sx, y: sy, s: size, p: phase, a: baseA };
                                                        }

                                                        this._stars = stars;
                                                        this._starsW = this.w;
                                                        this._starsH = this.h;
                                                        this._starsCount = want;
                                                    };

                                                    Renderer.prototype._getSkyBucket = function (time) {
                                                        if (time < 0.2) return 0;      // night
                                                        if (time < 0.3) return 1;      // dawn
                                                        if (time < 0.7) return 2;      // day
                                                        if (time < 0.8) return 3;      // dusk
                                                        return 0;                      // night
                                                    };

                                                    Renderer.prototype._ensureSkyGradient = function (bucket) {
                                                        if (this._skyGrad && this._skyBucket === bucket && this._skyGradH === this.h) return;

                                                        const ctx = this.ctx;
                                                        let colors;
                                                        if (bucket === 0) colors = ['#0c0c1e', '#1a1a2e', '#16213e'];
                                                        else if (bucket === 1) colors = ['#1a1a2e', '#4a1942', '#ff6b6b'];
                                                        else if (bucket === 2) colors = ['#74b9ff', '#81ecec', '#dfe6e9'];
                                                        else colors = ['#6c5ce7', '#fd79a8', '#ffeaa7'];

                                                        const grad = ctx.createLinearGradient(0, 0, 0, this.h * 0.7);
                                                        grad.addColorStop(0, colors[0]);
                                                        grad.addColorStop(0.5, colors[1]);
                                                        grad.addColorStop(1, colors[2]);

                                                        this._skyGrad = grad;
                                                        this._skyBucket = bucket;
                                                        this._skyGradH = this.h;
                                                    };

                                                    // 覆写天空渲染：同视觉，少分配/少字符串/少 arc
                                                    Renderer.prototype.renderSky = function (cam, time) {
                                                        const ctx = this.ctx;

                                                        // —— 平滑天空过渡：在关键时间点附近，用两套渐变叠加做 smoothstep 淡入淡出 ——
                                                        const transitions = this._skyTransitions || (this._skyTransitions = [
                                                            { at: 0.2, from: 0, to: 1, w: 0.04 }, // night -> dawn
                                                            { at: 0.3, from: 1, to: 2, w: 0.04 }, // dawn -> day
                                                            { at: 0.7, from: 2, to: 3, w: 0.04 }, // day -> dusk
                                                            { at: 0.8, from: 3, to: 0, w: 0.04 }  // dusk -> night
                                                        ]);

                                                        let bucketA = this._getSkyBucket(time);
                                                        let bucketB = bucketA;
                                                        let blend = 0;

                                                        for (let i = 0; i < transitions.length; i++) {
                                                            const tr = transitions[i];
                                                            const a = tr.at - tr.w, b = tr.at + tr.w;
                                                            if (time >= a && time <= b) {
                                                                bucketA = tr.from;
                                                                bucketB = tr.to;
                                                                blend = Utils.smoothstep(a, b, time);
                                                                break;
                                                            }
                                                        }

                                                        // 底层渐变
                                                        this._ensureSkyGradient(bucketA);
                                                        const gradA = this._skyGrad;
                                                        ctx.fillStyle = gradA;
                                                        ctx.fillRect(0, 0, this.w, this.h);

                                                        // 叠加渐变（仅在过渡期）
                                                        if (blend > 0.001 && bucketB !== bucketA) {
                                                            this._ensureSkyGradient(bucketB);
                                                            const gradB = this._skyGrad;
                                                            ctx.save();
                                                            ctx.globalAlpha = blend;
                                                            ctx.fillStyle = gradB;
                                                            ctx.fillRect(0, 0, this.w, this.h);
                                                            ctx.restore();
                                                        }

                                                        const night = Utils.nightFactor(time);

                                                        // 星星：夜晚按 nightFactor 平滑淡入淡出（避免“瞬间出现/消失”）
                                                        if (night > 0.01) {
                                                            const baseAlpha = night * 0.8;
                                                            this._ensureStars();
                                                            const stars = this._stars;
                                                            const now = Date.now() * 0.003;

                                                            ctx.save();
                                                            for (let i = 0; i < stars.length; i++) {
                                                                const s = stars[i];
                                                                const twinkle = Math.sin(now + i) * 0.3 + 0.7;
                                                                ctx.globalAlpha = baseAlpha * twinkle;
                                                                ctx.fillStyle = '#fff';
                                                                // fillRect 比 arc 省
                                                                ctx.fillRect(s.x, s.y, s.size, s.size);
                                                            }
                                                            ctx.restore();
                                                        }

                                                        // 太阳/月亮：使用透明度做平滑交接
                                                        const cx = this.w * ((time + 0.25) % 1);
                                                        const cy = 80 + Math.sin(((time + 0.25) % 1) * Math.PI) * -60;

                                                        const sunAlpha = Utils.smoothstep(0.18, 0.26, time) * (1 - Utils.smoothstep(0.74, 0.82, time));
                                                        const moonAlpha = night;

                                                        if (sunAlpha > 0.001) {
                                                            ctx.save();
                                                            ctx.globalAlpha = sunAlpha;

                                                            const sunGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 60);
                                                            sunGlow.addColorStop(0, 'rgba(255, 255, 200, 1)');
                                                            sunGlow.addColorStop(0.2, 'rgba(255, 220, 100, 0.8)');
                                                            sunGlow.addColorStop(0.5, 'rgba(255, 180, 50, 0.3)');
                                                            sunGlow.addColorStop(1, 'rgba(255, 150, 0, 0)');
                                                            ctx.fillStyle = sunGlow;
                                                            ctx.beginPath();
                                                            ctx.arc(cx, cy, 60, 0, Math.PI * 2);
                                                            ctx.fill();

                                                            ctx.fillStyle = '#FFF';
                                                            ctx.beginPath();
                                                            ctx.arc(cx, cy, 25, 0, Math.PI * 2);
                                                            ctx.fill();

                                                            ctx.restore();
                                                        }

                                                        if (moonAlpha > 0.001) {
                                                            ctx.save();
                                                            ctx.globalAlpha = moonAlpha;

                                                            const moonGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 40);
                                                            moonGlow.addColorStop(0, 'rgba(230, 230, 255, 1)');
                                                            moonGlow.addColorStop(0.5, 'rgba(200, 200, 255, 0.3)');
                                                            moonGlow.addColorStop(1, 'rgba(150, 150, 255, 0)');
                                                            ctx.fillStyle = moonGlow;
                                                            ctx.beginPath();
                                                            ctx.arc(cx, cy, 40, 0, Math.PI * 2);
                                                            ctx.fill();

                                                            ctx.fillStyle = '#E8E8F0';
                                                            ctx.beginPath();
                                                            ctx.arc(cx, cy, 18, 0, Math.PI * 2);
                                                            ctx.fill();

                                                            ctx.fillStyle = 'rgba(200, 200, 210, 0.5)';
                                                            ctx.beginPath();
                                                            ctx.arc(cx - 5, cy - 3, 4, 0, Math.PI * 2);
                                                            ctx.arc(cx + 6, cy + 5, 3, 0, Math.PI * 2);
                                                            ctx.fill();

                                                            ctx.restore();
                                                        }
                                                    };

                                                    // 覆写视差：低功耗时减少采样点/层数（更省）
                                                    Renderer.prototype.renderParallax = function (cam, time) {
                                                        renderParallaxMountains(this, cam, time);
                                                    };

                                                    // 覆写世界渲染：暗角 LUT 只在 levels 变化时构建（每帧少 256 次循环）
                                                    const buildDarkLUT = (levels, nightBonus) => {
                                                        const lut = new Float32Array(256);
                                                        for (let i = 0; i < 256; i++) {
                                                            const darkness = 1 - (i / levels);
                                                            let totalDark = darkness * 0.6 + nightBonus;
                                                            if (totalDark > 0.88) totalDark = 0.88;
                                                            lut[i] = (totalDark > 0.05) ? totalDark : 0;
                                                        }
                                                        return lut;
                                                    };

                                                    Renderer.prototype.renderWorld = function (world, cam, time) {
                                                        const ctx = this.ctx;
                                                        const ts = CONFIG.TILE_SIZE;

                                                        let startX = Math.floor(cam.x / ts) - 1;
                                                        let startY = Math.floor(cam.y / ts) - 1;
                                                        let endX = startX + Math.ceil(this.w / ts) + 2;
                                                        let endY = startY + Math.ceil(this.h / ts) + 2;

                                                        if (startX < 0) startX = 0;
                                                        if (startY < 0) startY = 0;
                                                        if (endX >= world.w) endX = world.w - 1;
                                                        if (endY >= world.h) endY = world.h - 1;

                                                        const tiles = world.tiles;
                                                        const light = world.light;

                                                        const camCeilX = Math.ceil(cam.x);
                                                        const camCeilY = Math.ceil(cam.y);

                                                        const night = Utils.nightFactor(time);
                                                        const qNight = Math.round(night * 100) / 100;
                                                        const levels = CONFIG.LIGHT_LEVELS;

                                                        if (!this._darkAlphaLUTDay || this._darkAlphaLUTLevels !== levels) {
                                                            this._darkAlphaLUTLevels = levels;
                                                            this._darkAlphaLUTDay = buildDarkLUT(levels, 0);
                                                            this._darkAlphaLUTNight = buildDarkLUT(levels, 0.2);
                                                        }
                                                        let lut = this._darkAlphaLUTBlend;
                                                        if (!lut || this._darkAlphaLUTBlendNight !== qNight || this._darkAlphaLUTBlendLevels !== levels) {
                                                            lut = this._darkAlphaLUTBlend || (this._darkAlphaLUTBlend = new Float32Array(256));
                                                            for (let i = 0; i < 256; i++) {
                                                                lut[i] = this._darkAlphaLUTDay[i] + (this._darkAlphaLUTNight[i] - this._darkAlphaLUTDay[i]) * qNight;
                                                            }
                                                            this._darkAlphaLUTBlendNight = qNight;
                                                            this._darkAlphaLUTBlendLevels = levels;
                                                        }

                                                        ctx.globalAlpha = 1;
                                                        ctx.fillStyle = 'rgb(10,5,20)';

                                                        for (let x = startX; x <= endX; x++) {
                                                            const colTiles = tiles[x];
                                                            const colLight = light[x];
                                                            for (let y = startY; y <= endY; y++) {
                                                                const block = colTiles[y];
                                                                if (block === BLOCK.AIR) continue;

                                                                const tex = this.textures.get(block);
                                                                const px = x * ts - camCeilX;
                                                                const py = y * ts - camCeilY;

                                                                const bl = BLOCK_LIGHT[block];
                                                                if (this.enableGlow && bl > 5 && tex) {
                                                                    ctx.save();
                                                                    ctx.shadowColor = BLOCK_COLOR[block];
                                                                    ctx.shadowBlur = bl * 2;
                                                                    ctx.drawImage(tex, px, py);
                                                                    ctx.restore();
                                                                } else if (tex) {
                                                                    ctx.drawImage(tex, px, py);
                                                                }

                                                                const a = lut[colLight[y]];
                                                                if (a) {
                                                                    ctx.globalAlpha = a;
                                                                    ctx.fillRect(px, py, ts, ts);
                                                                    ctx.globalAlpha = 1;
                                                                }
                                                            }
                                                        }

                                                        ctx.globalAlpha = 1;
                                                    };
                                                    // ───────────────────────── PostFX：色彩分级 / 氛围雾化 / 暗角 / 电影颗粒 ─────────────────────────
                                                    // 目标：在不引入昂贵像素级后处理（getImageData）的前提下，显著提升“质感”和层次
                                                    Renderer.prototype._ensureGrain = function () {
                                                        const size = 128; // 小纹理 + repeat，成本低
                                                        if (!this._grainCanvas) {
                                                            this._grainCanvas = document.createElement('canvas');
                                                            this._grainCanvas.width = size;
                                                            this._grainCanvas.height = size;
                                                            this._grainCtx = this._grainCanvas.getContext('2d', { alpha: true });
                                                            this._grainFrame = 0;
                                                            this._grainPattern = null;
                                                        }
                                                        // 每隔若干帧刷新一次噪声，避免每帧随机成本
                                                        const step = this.lowPower ? 18 : 10;
                                                        this._grainFrame = (this._grainFrame || 0) + 1;
                                                        if (!this._grainPattern || (this._grainFrame % step) === 0) {
                                                            const g = this._grainCtx;
                                                            const img = g.createImageData(size, size);
                                                            const d = img.data;
                                                            // LCG 伪随机（比 Math.random 更稳定更快）
                                                            let seed = (this._grainSeed = ((this._grainSeed || 1234567) * 1664525 + 1013904223) >>> 0);
                                                            for (let i = 0; i < d.length; i += 4) {
                                                                seed = (seed * 1664525 + 1013904223) >>> 0;
                                                                const v = (seed >>> 24); // 0..255
                                                                d[i] = v; d[i + 1] = v; d[i + 2] = v;
                                                                // 噪声 alpha：偏低，避免“脏屏”
                                                                d[i + 3] = 24 + (v & 15); // 24..39
                                                            }
                                                            g.putImageData(img, 0, 0);
                                                            this._grainPattern = this.ctx.createPattern(this._grainCanvas, 'repeat');
                                                        }
                                                    };

                                                    Renderer.prototype.applyPostFX = function (time, depth01, reducedMotion) {
                                                        const ctx = this.ctx;
                                                        if (!ctx || reducedMotion) return;
                                                        const w = this.w, h = this.h;
                                                        const lowFx = !!this.lowPower;

                                                        // Precompute vignette once per resize
                                                        if (!this._vignetteFx || this._vignetteFx.w !== w || this._vignetteFx.h !== h) {
                                                            const vc = document.createElement('canvas');
                                                            vc.width = Math.max(1, w);
                                                            vc.height = Math.max(1, h);
                                                            const vctx = vc.getContext('2d', { alpha: true });
                                                            const r = Math.max(w, h) * 0.75;
                                                            const g = vctx.createRadialGradient(w * 0.5, h * 0.5, r * 0.15, w * 0.5, h * 0.5, r);
                                                            g.addColorStop(0, 'rgba(0,0,0,0)');
                                                            g.addColorStop(1, 'rgba(0,0,0,1)');
                                                            vctx.fillStyle = g;
                                                            vctx.fillRect(0, 0, w, h);
                                                            this._vignetteFx = { c: vc, w, h };
                                                        }

                                                        // Ensure grain pattern exists (generated once)
                                                        if (!this._grainPattern && this._ensureGrain) this._ensureGrain();

                                                        const night = Utils.nightFactor(time);
                                                        const dusk = Math.max(0, 1 - Math.abs(time - 0.72) / 0.08);
                                                        const dawn = Math.max(0, 1 - Math.abs(time - 0.34) / 0.08);

                                                        // Cheap “grading” using only a few translucent overlays (no ctx.filter)
                                                        const warmA = Utils.clamp(dawn * 0.22 + dusk * 0.30, 0, 0.35);
                                                        const coolA = Utils.clamp(night * 0.28, 0, 0.35);
                                                        const fogA = Utils.clamp((depth01 * 0.10) + (night * 0.06), 0, 0.20);

                                                        ctx.save();

                                                        if (warmA > 0.001) {
                                                            ctx.globalAlpha = warmA;
                                                            ctx.fillStyle = 'rgba(255,180,90,1)';
                                                            ctx.fillRect(0, 0, w, h);
                                                        }
                                                        if (coolA > 0.001) {
                                                            ctx.globalAlpha = coolA;
                                                            ctx.fillStyle = 'rgba(90,150,255,1)';
                                                            ctx.fillRect(0, 0, w, h);
                                                        }
                                                        if (fogA > 0.001) {
                                                            ctx.globalAlpha = fogA;
                                                            ctx.fillStyle = 'rgba(24,28,36,1)';
                                                            ctx.fillRect(0, 0, w, h);
                                                        }

                                                        // Vignette
                                                        ctx.globalAlpha = (lowFx ? 0.16 : 0.24) + night * (lowFx ? 0.08 : 0.12);
                                                        ctx.drawImage(this._vignetteFx.c, 0, 0);

                                                        // Subtle grain (skip on low power)
                                                        if (this._grainPattern && !lowFx) {
                                                            ctx.globalAlpha = 0.045;
                                                            ctx.fillStyle = this._grainPattern;
                                                            ctx.fillRect(0, 0, w, h);
                                                        }

                                                        ctx.restore();
                                                    };

                                                }

                                                // ───────────────────────── Patch Game.render：修复未定义变量 + 减少重复取值 ─────────────────────────
                                                if (Game && Game.prototype) {
                                                    Game.prototype.render = function () {
                                                        // 防御性空值检查
                                                        if (!this.renderer) {
                                                            console.warn('[Renderer.render] Renderer not initialized');
                                                            return;
                                                        }
                                                        if (!this.world) {
                                                            console.warn('[Renderer.render] World not available');
                                                            return;
                                                        }

                                                        const cam = this._renderCamera || this.camera;
                                                        const renderer = this.renderer;
                                                        const settings = this.settings || {};
                                                        const p = this.player;
                                                        const ts = CONFIG.TILE_SIZE;

                                                        // 防御性相机检查
                                                        if (!cam || typeof cam.x !== 'number' || typeof cam.y !== 'number') {
                                                            console.warn('[Renderer.render] Invalid camera');
                                                            return;
                                                        }

                                                        renderer.clear();
                                                        renderer.renderSky(cam, this.timeOfDay);

                                                        // ── Mountain Rendering Patch v2 ──
                                                        // Single authoritative call site for mountains.
                                                        // Respects the user bgMountains toggle and autoQuality
                                                        // effective flag, but no longer skipped by
                                                        // reducedMotion / low-perf — those only affected the
                                                        // old parallax *scrolling* which is not relevant to
                                                        // the static mountain backdrop.
                                                        {
                                                            const gs = window.GAME_SETTINGS || settings;
                                                            const mtEnabled = (gs.bgMountains !== false) && (gs.__bgMountainsEffective !== false);
                                                            if (mtEnabled && typeof renderParallaxMountains === 'function') {
                                                                renderParallaxMountains(renderer, cam, this.timeOfDay);
                                                            }
                                                        }

                                                        renderer.renderWorld(this.world, cam, this.timeOfDay);

                                                        // 掉落物 / 粒子 / 玩家
                                                        this.droppedItems.render(renderer.ctx, cam, renderer.textures, this.timeOfDay);
                                                        if (settings.particles) this.particles.render(renderer.ctx, cam);
                                                        p.render(renderer.ctx, cam);

                                                        // 高亮：取当前输入（移动端优先 touch 输入）
                                                        const input = (this.isMobile && this.touchController && this._latestTouchInput) ? this._latestTouchInput : this.input;

                                                        const sx = (typeof input.targetX === 'number') ? input.targetX : input.mouseX;
                                                        const sy = (typeof input.targetY === 'number') ? input.targetY : input.mouseY;

                                                        const safeSX = Number.isFinite(sx) ? sx : (p.cx() - cam.x);
                                                        const safeSY = Number.isFinite(sy) ? sy : (p.cy() - cam.y);

                                                        const worldX = safeSX + cam.x;
                                                        const worldY = safeSY + cam.y;

                                                        let tileX = Math.floor(worldX / ts);
                                                        let tileY = Math.floor(worldY / ts);
                                                        if (this.isMobile && settings.aimAssist) {
                                                            tileX = Math.floor((worldX + ts * 0.5) / ts);
                                                            tileY = Math.floor((worldY + ts * 0.5) / ts);
                                                        }

                                                        const dx = worldX - p.cx();
                                                        const dy = worldY - p.cy();
                                                        const reachPx = CONFIG.REACH_DISTANCE * ts;
                                                        const inRange = (dx * dx + dy * dy) <= (reachPx * reachPx);

                                                        if (tileX >= 0 && tileX < this.world.w && tileY >= 0 && tileY < this.world.h) {
                                                            renderer.renderHighlight(tileX, tileY, cam, inRange);
                                                        }

                                                        // PostFX：提升整体质感（色彩分级/雾化/暗角/颗粒），默认开启
                                                        if (renderer.applyPostFX) {
                                                            const depth01 = Utils.clamp((p.y + p.h * 0.5) / (this.world.h * ts), 0, 1);
                                                            renderer.applyPostFX(this.timeOfDay, depth01, !!settings.reducedMotion);
                                                        }

                                                        // 小地图（折叠时完全跳过）
                                                        const minimapVisible = !(window.TU && window.TU.MINIMAP_VISIBLE === false);
                                                        if (settings.minimap && minimapVisible && this.minimap) {
                                                            this.minimap.update();
                                                            this.minimap.render(p.x, p.y);
                                                        }
                                                    };
                                                }
                                            }
                                        }); try { __p && __p.apply && __p.apply(); } catch (e) { console.warn('[TU merge] patch apply failed', __p && __p.id, e); }
                                    })();
                                })();



// --- Patch block 6 (from line ~15263) ---
(() => {
                                    'use strict';
                                    const TU = window.TU || {};

                                    // ───────────────────────── Game: simple dynamic weather (rain/snow) + tone
                                    const Game = TU.Game;
                                    if (Game && Game.prototype && !Game.prototype._updateWeather) {
                                        function mulberry32(a) {
                                            return function () {
                                                a |= 0;
                                                a = (a + 0x6D2B79F5) | 0;
                                                let t = Math.imul(a ^ (a >>> 15), 1 | a);
                                                t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
                                                return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
                                            };
                                        }

                                        Game.prototype._updateWeather = function (dtMs) {
                                            const settings = this.settings || {};
                                            const reducedMotion = !!settings.reducedMotion;

                                            // 统一 dt（ms），做上限保护
                                            const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() :
                                                Date.now();
                                            const dt = Math.min(1000, Math.max(0, dtMs || 0));

                                            // 初始化 weather 对象（支持：clear / rain / snow / thunder / bloodmoon）
                                            if (!this.weather) {
                                                this.weather = {
                                                    type: 'clear',
                                                    intensity: 0,
                                                    targetIntensity: 0,
                                                    nextType: 'clear',
                                                    nextIntensity: 0,
                                                    lightning: 0
                                                };
                                            }
                                            const w = this.weather;

                                            if (!Number.isFinite(w.intensity)) w.intensity = 0;
                                            if (!Number.isFinite(w.targetIntensity)) w.targetIntensity = 0;
                                            if (!Number.isFinite(w.nextIntensity)) w.nextIntensity = 0;
                                            if (!Number.isFinite(w.lightning)) w.lightning = 0;
                                            if (!w.type) w.type = 'clear';
                                            if (!w.nextType) w.nextType = w.type;

                                            // 若关闭环境粒子或减少动画：直接清空天气（并同步关闭音效/后期参数）
                                            if (reducedMotion || !settings.ambient) {
                                                w.type = 'clear';
                                                w.intensity = 0;
                                                w.targetIntensity = 0;
                                                w.nextType = 'clear';
                                                w.nextIntensity = 0;
                                                w.lightning = 0;

                                                if (document && document.body) {
                                                    document.body.classList.remove('weather-on', 'weather-rain', 'weather-snow',
                                                        'weather-thunder', 'weather-bloodmoon');
                                                }
                                                if (document && document.documentElement && document.documentElement.style) {
                                                    const st = document.documentElement.style;
                                                    st.setProperty('--weather-hue', '0deg');
                                                    st.setProperty('--weather-sat', '1');
                                                    st.setProperty('--weather-bright', '1');
                                                    st.setProperty('--weather-contrast', '1');
                                                }

                                                // 全局天气后期参数：回到默认
                                                const fx0 = window.TU_WEATHER_FX || (window.TU_WEATHER_FX = {});
                                                fx0.type = 'clear';
                                                fx0.intensity = 0;
                                                fx0.gloom = 0;
                                                fx0.lightning = 0;
                                                fx0.shadowColor = 'rgb(10,5,20)';
                                                fx0.postMode = 'source-over';
                                                fx0.postR = 0; fx0.postG = 0; fx0.postB = 0; fx0.postA = 0;

                                                // 音频（合成雨声）停用
                                                if (this.audio && typeof this.audio.updateWeatherAmbience === 'function') {
                                                    this.audio.updateWeatherAmbience(dt, w);
                                                }
                                                return;
                                            }

                                            // RNG（与 seed 绑定，保持可复现）
                                            if (!this._weatherRng) {
                                                const seed = (Number.isFinite(this.seed) ? this.seed : ((Math.random() * 1e9) | 0)) >>> 0;
                                                this._weatherRng = mulberry32(seed ^ 0x9E3779B9);
                                            }
                                            const rng = this._weatherRng;

                                            if (!this._weatherNextAt) this._weatherNextAt = now + 8000 + rng() * 12000;

                                            const t = this.timeOfDay || 0;
                                            const night = (typeof Utils !== 'undefined' && Utils.nightFactor) ? Utils.nightFactor(t) :
                                                0;

                                            // 血月：只在夜晚触发，触发后尽量持续到天亮
                                            if (w.type === 'bloodmoon') {
                                                w.nextType = 'bloodmoon';
                                                w.nextIntensity = 1;
                                                w.targetIntensity = 1;

                                                // 天亮后开始淡出到 clear
                                                if (night < 0.18) {
                                                    w.nextType = 'clear'; w.nextIntensity = 0; w.targetIntensity = 0; //
                                // 允许后续重新滚天气
 if (!this._weatherNextAt || this._weatherNextAt - now > 15000) {
                                                        this._weatherNextAt = now + 8000 + rng() * 12000;
                                                    }
                                                } else {
                                                    // 血月期间，不频繁重新决策
                                                    if (this._weatherNextAt < now) this._weatherNextAt = now + 60000;
                                                }
                                            } // 决策新的天气目标（非血月时）
 if
                                            (w.type !== 'bloodmoon' && now >= this._weatherNextAt) {
                                                // dawn/dusk 略提高下雨概率；夜晚略提高下雪概率；深夜少量概率触发血月
                                                const dawn = Math.max(0, 1 - Math.abs(t - 0.28) / 0.14);
                                                const dusk = Math.max(0, 1 - Math.abs(t - 0.72) / 0.14);

                                                let pRain = 0.10 + (dawn + dusk) * 0.10;
                                                let pSnow = 0.05 + night * 0.05;

                                                // 血月概率：只在较深夜晚才可能出现
                                                let pBlood = 0;
                                                if (night > 0.55) pBlood = Math.min(0.03, 0.022 * night);

                                                pRain = Math.min(0.28, Math.max(0, pRain));
                                                pSnow = Math.min(0.16, Math.max(0, pSnow));

                                                // 选择类型（血月优先级最高）
                                                const r = rng();
                                                let nextType = 'clear';
                                                if (pBlood > 0 && r < pBlood) { nextType = 'bloodmoon'; } else {
                                                    const rr = r - pBlood;
                                                    if (rr < pSnow) nextType = 'snow'; else if (rr < pSnow + pRain) { // 雷雨：rain
                                                        // 的一个更“压抑”的分支
 const pThunder = 0.38 + night * 0.22; nextType = (rng() < pThunder)
                                                            ? 'thunder' : 'rain';
                                                    }
                                                } const nextIntensity = (nextType === 'clear') ? 0 :
                                                    (nextType === 'bloodmoon') ? 1 : (0.25 + rng() * 0.75); w.nextType = nextType;
                                                w.nextIntensity = nextIntensity; // 换天气：先淡出，再切换类型，再淡入 if (w.type !==nextType)
                                                if (w.type !== nextType) w.targetIntensity = 0; else w.targetIntensity = nextIntensity; // 下一次变更：18~45 秒
                                                this._weatherNextAt = now + 18000 + rng() * 27000;
                                            }
                                            // 当强度足够低时允许切换类型
                                            if (w.type
                                        !== w.nextType && w.intensity < 0.04 && w.targetIntensity === 0) {
                                                w.type = w.nextType; w.targetIntensity = w.nextIntensity;
                                            }
                                            // 平滑插值强度（指数趋近，防止 dt 抖动导致跳变）
                                            const tau = 650; // ms
                                            const k = 1 - Math.exp(-dt / tau);
                                            w.intensity += (w.targetIntensity - w.intensity) * k;
                                            if (Math.abs(w.intensity) < 0.001) w.intensity = 0;
                                            // 雷雨闪电：使用极短的闪光衰减（配合后期 / 光照 LUT）
                                            if (w.type === 'thunder' && w.intensity > 0.12) {
                                                if (!w._lightningNextAt) w._lightningNextAt = now + 1200 + rng() * 2800;
                                                if (now >= w._lightningNextAt) {
                                                    w.lightning = 1;
                                                    w._lightningNextAt = now + 1800 + rng() * 6500;
                                                }
                                            }
                                            if (w.lightning > 0) {
                                                w.lightning -= dt / 220;
                                                if (w.lightning < 0) w.lightning = 0;
                                            } // 应用 UI / CSS 色调（仅 rain/snow 使用轻量 CSS
                                            // filter；血月 / 雷雨交给 Renderer 的 LUT + postFX）
 const key = w.type + ':' +
                                                Math.round(w.intensity * 100) + ':' + Math.round(w.lightning * 100); if (key
                                                    !== this._weatherAppliedKey) {
                                                        this._weatherAppliedKey = key; const
                                                            cssOn = w.intensity > 0.06 && (w.type === 'rain' || w.type === 'snow');

                                                if (document && document.body) {
                                                    document.body.classList.toggle('weather-on', cssOn);
                                                    document.body.classList.toggle('weather-rain', cssOn && w.type === 'rain');
                                                    document.body.classList.toggle('weather-snow', cssOn && w.type === 'snow');

                                                    // 新增类型：用于 DOM 粒子/状态展示（不驱动 CSS filter）
                                                    document.body.classList.toggle('weather-thunder', w.type === 'thunder' &&
                                                        w.intensity > 0.06);
                                                    document.body.classList.toggle('weather-bloodmoon', w.type === 'bloodmoon'
                                                        && w.intensity > 0.06);
                                                }

                                                if (document && document.documentElement && document.documentElement.style) {
                                                    const st = document.documentElement.style;

                                                    if (!cssOn) {
                                                        st.setProperty('--weather-hue', '0deg');
                                                        st.setProperty('--weather-sat', '1');
                                                        st.setProperty('--weather-bright', '1');
                                                        st.setProperty('--weather-contrast', '1');
                                                    } else if (w.type === 'rain') {
                                                        st.setProperty('--weather-hue', (-6 * w.intensity).toFixed(1) + 'deg');
                                                        st.setProperty('--weather-sat', (1 - 0.10 * w.intensity).toFixed(3));
                                                        st.setProperty('--weather-bright', (1 - 0.10 * w.intensity).toFixed(3));
                                                        st.setProperty('--weather-contrast', (1 + 0.10 * w.intensity).toFixed(3));
                                                    } else if (w.type === 'snow') {
                                                        st.setProperty('--weather-hue', (4 * w.intensity).toFixed(1) + 'deg');
                                                        st.setProperty('--weather-sat', (1 - 0.06 * w.intensity).toFixed(3));
                                                        st.setProperty('--weather-bright', (1 + 0.08 * w.intensity).toFixed(3));
                                                        st.setProperty('--weather-contrast', (1 + 0.06 * w.intensity).toFixed(3));
                                                    }
                                                }
                                            }

                                            // ───────────────────────── Renderer 联动参数：BLOCK_LIGHT_LUT + postProcess
                                            // 色偏（供渲染阶段读取）
                                            const fx = window.TU_WEATHER_FX || (window.TU_WEATHER_FX = {});
                                            fx.type = w.type;
                                            fx.intensity = w.intensity;
                                            fx.lightning = w.lightning;

                                            // gloom：驱动光照 LUT（越大越压抑）
                                            let gloom = 0;
                                            if (w.type === 'thunder') {
                                                gloom = 0.18 + w.intensity * 0.45;
                                            } else if (w.type === 'bloodmoon') {
                                                gloom = w.intensity * (0.25 + 0.38 * night);
                                            }
                                            // clamp 0..0.75
                                            if (gloom < 0) gloom = 0; if (gloom > 0.75) gloom = 0.75;
                                            fx.gloom = gloom;

                                            // 阴影底色（暗角遮罩用）
                                            fx.shadowColor = (w.type === 'bloodmoon') ? 'rgb(30,0,6)'
                                                : (w.type === 'thunder') ? 'rgb(6,10,22)'
                                                    : 'rgb(10,5,20)';

                                            // postFX 色偏参数（在 applyPostFX 末尾叠加）
                                            if (w.type === 'thunder') {
                                                fx.postMode = 'multiply';
                                                fx.postR = 70; fx.postG = 90; fx.postB = 125;
                                                fx.postA = Math.min(0.26, 0.08 + 0.16 * w.intensity);
                                            } else if (w.type === 'bloodmoon') {
                                                fx.postMode = 'source-over';
                                                fx.postR = 160; fx.postG = 24; fx.postB = 34;
                                                fx.postA = Math.min(0.30, 0.06 + 0.22 * w.intensity);
                                            } else {
                                                fx.postMode = 'source-over';
                                                fx.postR = 0; fx.postG = 0; fx.postB = 0; fx.postA = 0;
                                            }

                                            // 音频：合成雨声（与 rain/thunder 粒子强度同步）
                                            if (this.audio && typeof this.audio.updateWeatherAmbience ===
                                                'function') {
                                                this.audio.updateWeatherAmbience(dt, w);
                                            }
                                        };
                                    }

                                    // ───────────────────────── Inventory: PointerEvents drag & drop swap
                                    (mobile - friendly)
                                    const InventoryUI = TU.InventoryUI || window.InventoryUI;
                                    if (InventoryUI && InventoryUI.prototype &&
                                        !InventoryUI.prototype.__dragDropPatched) {
                                        const proto = InventoryUI.prototype;
                                        proto.__dragDropPatched = true;

                                        proto._slotIndexFromPoint = function (clientX, clientY) {
                                            const el = document.elementFromPoint(clientX, clientY);
                                            if (!el) return -1;
                                            const slot = el.closest ? el.closest('.inv-slot') : null;
                                            if (!slot) return -1;
                                            const idx = parseInt(slot.dataset.idx, 10);
                                            return Number.isFinite(idx) ? idx : -1;
                                        };

                                        proto._dragSetSource = function (idx) {
                                            if (this._dragSourceIdx === idx) return;
                                            if (Number.isFinite(this._dragSourceIdx) && this._slotEls &&
                                                this._slotEls[this._dragSourceIdx]) {
                                                this._slotEls[this._dragSourceIdx].classList.remove('drag-source');
                                            }
                                            this._dragSourceIdx = idx;
                                            if (Number.isFinite(idx) && this._slotEls && this._slotEls[idx]) {
                                                this._slotEls[idx].classList.add('drag-source');
                                            }
                                        };

                                        proto._dragSetTarget = function (idx) {
                                            if (this._dragTargetIdx === idx) return;
                                            if (Number.isFinite(this._dragTargetIdx) && this._slotEls &&
                                                this._slotEls[this._dragTargetIdx]) {
                                                this._slotEls[this._dragTargetIdx].classList.remove('drag-target');
                                            }
                                            this._dragTargetIdx = idx;
                                            if (Number.isFinite(idx) && idx >= 0 && this._slotEls &&
                                                this._slotEls[idx]) {
                                                this._slotEls[idx].classList.add('drag-target');
                                            }
                                        };

                                        proto._dragClear = function () {
                                            this._dragPointerId = null;
                                            this._dragMoved = false;
                                            this._dragStartX = 0;
                                            this._dragStartY = 0;
                                            this._dragStartIdx = -1;

                                            this._dragSetTarget(-1);
                                            this._dragSetSource(-1);
                                        };

                                        // Close 时清理状态
                                        if (typeof proto.close === 'function') {
                                            const _oldClose = proto.close;
                                            proto.close = function () {
                                                this._dragClear && this._dragClear();
                                                return _oldClose.call(this);
                                            };
                                        }

                                        // 绑定额外的 pointermove/up 来完成拖拽交换
                                        if (typeof proto._bind === 'function') {
                                            const _oldBind = proto._bind;
                                            proto._bind = function () {
                                                _oldBind.call(this);
                                                if (this.__dragListenersAdded) return;
                                                this.__dragListenersAdded = true;

                                                const onMove = (e) => {
                                                    if (this._dragPointerId !== e.pointerId) return;
                                                    const dx = e.clientX - this._dragStartX;
                                                    const dy = e.clientY - this._dragStartY;
                                                    if (!this._dragMoved && (dx * dx + dy * dy) > 64) this._dragMoved =
                                                        true;

                                                    const idx = this._slotIndexFromPoint(e.clientX, e.clientY);
                                                    this._dragSetTarget(idx);

                                                    if (this._dragMoved) e.preventDefault();
                                                };

                                                const onUp = (e) => {
                                                    if (this._dragPointerId !== e.pointerId) return;

                                                    const moved = !!this._dragMoved;
                                                    const targetIdx = Number.isFinite(this._dragTargetIdx) ?
                                                        this._dragTargetIdx : -1;
                                                    const startIdx = Number.isFinite(this._dragStartIdx) ?
                                                        this._dragStartIdx : -1;

                                                    this._dragClear();

                                                    // 只有“真正拖动”才触发自动落下；点击不动则沿用原逻辑（继续拿在手上）
                                                    if (moved && this._cursorItem && targetIdx >= 0 && targetIdx !==
                                                        startIdx) {
                                                        this._leftClick(targetIdx);
                                                        this._changed();
                                                    }
                                                };

                                                // 这些监听不会替换原逻辑，只补全拖拽体验
                                                this.overlay.addEventListener('pointermove', onMove, {
                                                    passive: false
                                                });
                                                this.overlay.addEventListener('pointerup', onUp, { passive: true });
                                                this.overlay.addEventListener('pointercancel', onUp, { passive: true });

                                                // 兜底：防止 pointerup 在极端情况下丢失
                                                window.addEventListener('pointerup', onUp, { passive: true });
                                                window.addEventListener('pointercancel', onUp, { passive: true });
                                            };
                                        }

                                        // Slot pointerdown：开始拖拽状态
                                        if (typeof proto._onSlotPointerDown === 'function') {
                                            const _oldDown = proto._onSlotPointerDown;
                                            proto._onSlotPointerDown = function (e) {
                                                const idx = parseInt(e.currentTarget.dataset.idx, 10);
                                                const isLeft = (e.button === 0);

                                                _oldDown.call(this, e);

                                                if (!isLeft) return;
                                                if (!this._cursorItem) return;

                                                this._dragPointerId = e.pointerId;
                                                this._dragStartX = e.clientX;
                                                this._dragStartY = e.clientY;
                                                this._dragStartIdx = idx;
                                                this._dragMoved = false;

                                                this._dragSetSource(idx);
                                                this._dragSetTarget(idx);

                                                // 尝试捕获 pointer，确保移动/抬起事件稳定
                                                try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) { /*
                                                silently ignore */ }
                                            };
                                        }
                                    }
                                }
)();



// --- Patch block 7 (from line ~15666) ---
(() => {
                                    const TU = window.TU || {};
                                    (function () {
                                        const __p = ({
                                            id: 'batching_idb_pickup_safe_v2',
                                            order: 40,
                                            description: "拾取/存档批处理与安全优化（v2）",
                                            apply: () => {
                                                (function () {
                                                    'use strict';

                                                    var TU = window.TU || {};
                                                    var Renderer = TU.Renderer;
                                                    var SaveSystem = TU.SaveSystem;
                                                    var DroppedItem = TU.DroppedItem;
                                                    var DroppedItemManager = TU.DroppedItemManager;

                                                    var CONFIG = TU.CONFIG || window.CONFIG;
                                                    var Utils = TU.Utils || window.Utils;
                                                    var BLOCK = TU.BLOCK || window.BLOCK;

                                                    // 兼容：BLOCK_LIGHT / BLOCK_COLOR 多为 script 顶层 const（不挂在 window），用 typeof 取更稳
                                                    var BL = null;
                                                    try { BL = (typeof BLOCK_LIGHT !== 'undefined') ? BLOCK_LIGHT : (window.BLOCK_LIGHT || TU.BLOCK_LIGHT); } catch (e) { BL = window.BLOCK_LIGHT || TU.BLOCK_LIGHT; }
                                                    var BC = null;
                                                    try { BC = (typeof BLOCK_COLOR !== 'undefined') ? BLOCK_COLOR : (window.BLOCK_COLOR || TU.BLOCK_COLOR); } catch (e2) { BC = window.BLOCK_COLOR || TU.BLOCK_COLOR; }

                                                    // Toast 兼容（同样可能是顶层 const）
                                                    var ToastRef = null;
                                                    try { ToastRef = (typeof Toast !== 'undefined') ? Toast : (TU.Toast || window.Toast); } catch (e3) { ToastRef = TU.Toast || window.Toast; }

                                                    // ───────────────────────── Patch Flags ─────────────────────────
                                                    var FLAGS = window.__TU_PATCH_FLAGS__ = window.__TU_PATCH_FLAGS__ || {};
                                                    try {
                                                        if (FLAGS.disableChunkBatching == null) FLAGS.disableChunkBatching = (localStorage.getItem('TU_DISABLE_CHUNK_BATCHING') === '1');
                                                        if (FLAGS.disableIDBSave == null) FLAGS.disableIDBSave = (localStorage.getItem('TU_DISABLE_IDB_SAVE') === '1');
                                                        if (FLAGS.disablePickupAnim == null) FLAGS.disablePickupAnim = (localStorage.getItem('TU_DISABLE_PICKUP_ANIM') === '1');
                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                                    // ───────────────────────── IndexedDB Save (robust, async, fallback) ─────────────────────────
                                                    var idb = (function () {
                                                        var DB_NAME = 'tu_terraria_ultra_save_db_v1';
                                                        var STORE = 'kv';
                                                        var dbPromise = null;

                                                        function open() {
                                                            if (FLAGS.disableIDBSave) return Promise.resolve(null);
                                                            if (!('indexedDB' in window)) return Promise.resolve(null);
                                                            if (dbPromise) return dbPromise;

                                                            dbPromise = new Promise(function (resolve) {
                                                                try {
                                                                    var req = indexedDB.open(DB_NAME, 1);
                                                                    req.onupgradeneeded = function () {
                                                                        try {
                                                                            var db = req.result;
                                                                            if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
                                                                        } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                                    };
                                                                    req.onsuccess = function () { resolve(req.result); };
                                                                    req.onerror = function () { resolve(null); };
                                                                } catch (e) {
                                                                    resolve(null);
                                                                }
                                                            });

                                                            return dbPromise;
                                                        }

                                                        function _tx(db, mode) {
                                                            try { return db.transaction(STORE, mode).objectStore(STORE); } catch (_) { return null; }
                                                        }

                                                        function get(key) {
                                                            return open().then(function (db) {
                                                                if (!db) return null;
                                                                return new Promise(function (resolve) {
                                                                    try {
                                                                        var store = _tx(db, 'readonly');
                                                                        if (!store) return resolve(null);
                                                                        var req = store.get(key);
                                                                        req.onsuccess = function () { resolve(req.result || null); };
                                                                        req.onerror = function () { resolve(null); };
                                                                    } catch (e) {
                                                                        resolve(null);
                                                                    }
                                                                });
                                                            });
                                                        }

                                                        function set(key, value) {
                                                            return open().then(function (db) {
                                                                if (!db) return false;
                                                                return new Promise(function (resolve) {
                                                                    try {
                                                                        var store = _tx(db, 'readwrite');
                                                                        if (!store) return resolve(false);
                                                                        var req = store.put(value, key);
                                                                        req.onsuccess = function () { resolve(true); };
                                                                        req.onerror = function () { resolve(false); };
                                                                    } catch (e) {
                                                                        resolve(false);
                                                                    }
                                                                });
                                                            });
                                                        }

                                                        function del(key) {
                                                            return open().then(function (db) {
                                                                if (!db) return false;
                                                                return new Promise(function (resolve) {
                                                                    try {
                                                                        var store = _tx(db, 'readwrite');
                                                                        if (!store) return resolve(false);
                                                                        var req = store.delete(key);
                                                                        req.onsuccess = function () { resolve(true); };
                                                                        req.onerror = function () { resolve(false); };
                                                                    } catch (e) {
                                                                        resolve(false);
                                                                    }
                                                                });
                                                            });
                                                        }

                                                        return { open: open, get: get, set: set, del: del };
                                                    })();

                                                    function decodeSaveDataLikeLocalStorage(data) {
                                                        try {
                                                            if (!data) return null;
                                                            var obj = data;
                                                            if (typeof obj === 'string') {
                                                                obj = JSON.parse(obj);
                                                            }
                                                            if (!obj || obj.v !== 1) return null;

                                                            // 解码 diffs（支持旧版数组 & 新版 RLE）
                                                            var diff = new Map();
                                                            var diffs = obj.diffs;

                                                            // 旧版：["x_y_id", ...]
                                                            if (Array.isArray(diffs)) {
                                                                for (var i = 0; i < diffs.length; i++) {
                                                                    var s = diffs[i];
                                                                    if (typeof s !== 'string') continue;
                                                                    var parts = s.split('_');
                                                                    if (parts.length !== 3) continue;
                                                                    var x = parseInt(parts[0], 36);
                                                                    var y = parseInt(parts[1], 36);
                                                                    var id = parseInt(parts[2], 36);
                                                                    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(id)) continue;
                                                                    diff.set(x + ',' + y, id);
                                                                }
                                                            }
                                                            // 新版：{ fmt:'rle1', w, data:[ 'r<start>_<len>_<id>', ... ] }
                                                            else if (diffs && typeof diffs === 'object' && diffs.fmt === 'rle1' && Array.isArray(diffs.data)) {
                                                                var w = Number.isFinite(diffs.w) ? (diffs.w | 0) : (Number.isFinite(obj.w) ? (obj.w | 0) : (CONFIG && CONFIG.WORLD_WIDTH ? CONFIG.WORLD_WIDTH : 2400));
                                                                for (var j = 0; j < diffs.data.length; j++) {
                                                                    var token = diffs.data[j];
                                                                    if (typeof token !== 'string') continue;
                                                                    var t = token.charAt(0) === 'r' ? token.slice(1) : token;
                                                                    var ps = t.split('_');
                                                                    if (ps.length !== 3) continue;
                                                                    var start = parseInt(ps[0], 36);
                                                                    var len = parseInt(ps[1], 36);
                                                                    var bid = parseInt(ps[2], 36);
                                                                    if (!Number.isFinite(start) || !Number.isFinite(len) || !Number.isFinite(bid)) continue;
                                                                    if (len <= 0) continue;

                                                                    var maxLen = len;
                                                                    // 粗略防护：避免极端 token 导致卡死
                                                                    if (maxLen > 500000) maxLen = 500000;

                                                                    for (var k = 0; k < maxLen; k++) {
                                                                        var idx = start + k;
                                                                        var xx = idx % w;
                                                                        var yy = (idx / w) | 0;
                                                                        diff.set(xx + ',' + yy, bid);
                                                                    }
                                                                }
                                                            }

                                                            obj._diffMap = diff;
                                                            return obj;
                                                        } catch (e) {
                                                            return null;
                                                        }
                                                    }

                                                    if (SaveSystem && !SaveSystem.__idbPatchV2Installed) {
                                                        SaveSystem.__idbPatchV2Installed = true;

                                                        // 1) clear：同时清理 localStorage + IndexedDB
                                                        var _oldClear = SaveSystem.clear;
                                                        SaveSystem.clear = function () {
                                                            try { _oldClear && _oldClear.call(SaveSystem); } catch (_) {
                                                                try { localStorage.removeItem(SaveSystem.KEY); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                            }
                                                            try { idb.del(SaveSystem.KEY); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                        };

                                                        // 2) promptStartIfNeeded：如果 localStorage 没有但 IDB 有，也能提示继续
                                                        var _oldPrompt = SaveSystem.promptStartIfNeeded;
                                                        SaveSystem.promptStartIfNeeded = async function () {
                                                            try {
                                                                var hasLS = false;
                                                                try { hasLS = !!localStorage.getItem(SaveSystem.KEY); } catch (_) { hasLS = false; }

                                                                var hasIDB = false;
                                                                if (!hasLS && !FLAGS.disableIDBSave) {
                                                                    try { hasIDB = !!(await idb.get(SaveSystem.KEY)); } catch (_) { hasIDB = false; }
                                                                }

                                                                if (!hasLS && !hasIDB) return { mode: 'new', save: null };

                                                                var overlay = document.getElementById('save-prompt-overlay');
                                                                var btnC = document.getElementById('save-prompt-continue');
                                                                var btnN = document.getElementById('save-prompt-new');
                                                                var btnX = document.getElementById('save-prompt-close');

                                                                if (!overlay || !btnC || !btnN) return { mode: 'new', save: null };

                                                                return await new Promise(function (resolve) {
                                                                    var resolved = false;

                                                                    var cleanup = function () {
                                                                        overlay.classList.remove('show');
                                                                        overlay.setAttribute('aria-hidden', 'true');
                                                                        btnC.removeEventListener('click', onC);
                                                                        btnN.removeEventListener('click', onN);
                                                                        if (btnX) btnX.removeEventListener('click', onX);
                                                                    };

                                                                    var done = function (mode) {
                                                                        if (resolved) return;
                                                                        resolved = true;
                                                                        cleanup();

                                                                        if (mode !== 'continue') {
                                                                            resolve({ mode: mode, save: null });
                                                                            return;
                                                                        }

                                                                        // 继续：优先 localStorage，失败再读 IDB
                                                                        (async function () {
                                                                            var save = null;
                                                                            try { save = SaveSystem.load ? SaveSystem.load() : null; } catch (_) { save = null; }
                                                                            if (!save && !FLAGS.disableIDBSave) {
                                                                                try {
                                                                                    var raw = await idb.get(SaveSystem.KEY);
                                                                                    save = decodeSaveDataLikeLocalStorage(raw);
                                                                                } catch (_) { save = null; }
                                                                            }
                                                                            resolve({ mode: 'continue', save: save });
                                                                        })();
                                                                    };

                                                                    var onC = function () { done('continue'); };
                                                                    var onN = function () { done('new'); };
                                                                    var onX = function () { done('new'); };

                                                                    overlay.classList.add('show');
                                                                    overlay.setAttribute('aria-hidden', 'false');
                                                                    btnC.addEventListener('click', onC);
                                                                    btnN.addEventListener('click', onN);
                                                                    if (btnX) btnX.addEventListener('click', onX);
                                                                });
                                                            } catch (e) {
                                                                // 兜底：回退到旧实现
                                                                try {
                                                                    return _oldPrompt ? await _oldPrompt.call(SaveSystem) : { mode: 'new', save: null };
                                                                } catch (_) {
                                                                    return { mode: 'new', save: null };
                                                                }
                                                            }
                                                        };

                                                        // 3) save：localStorage 写入 + IDB 备份；localStorage 爆 quota 时自动切到 IDB 不影响继续玩
                                                        if (SaveSystem.prototype && typeof SaveSystem.prototype.save === 'function') {
                                                            var _oldSave = SaveSystem.prototype.save;

                                                            SaveSystem.prototype.save = function (reason) {
                                                                // 尽量复用原逻辑；但为了拿到 payload，这里做一次“轻度复制”以保证 IDB 一定能写到
                                                                if (reason === undefined) reason = 'manual';
                                                                if (this._disabled) return;

                                                                var g = this.game;
                                                                if (!g || !g.world || !g.player) return;

                                                                // diff 太大时：停用自动保存，但允许手动保存（尤其是 IDB）
                                                                if (this.diff && this.diff.size > 50000) {
                                                                    if (reason === 'autosave') {
                                                                        if (!this._autosaveDisabled) {
                                                                            this._autosaveDisabled = true;
                                                                            if (ToastRef && ToastRef.show) ToastRef.show('⚠️ 改动过多：自动保存已停用（可手动保存/清理存档）', 2800);
                                                                        }
                                                                        return;
                                                                    }
                                                                }

                                                                var payload = {
                                                                    v: 1,
                                                                    ts: Date.now(),
                                                                    seed: g.seed || this.seed || Date.now(),
                                                                    timeOfDay: g.timeOfDay || 0.35,
                                                                    player: {
                                                                        x: g.player.x, y: g.player.y,
                                                                        health: g.player.health, mana: g.player.mana,
                                                                        inventory: g.player.inventory,
                                                                        selectedSlot: g.player.selectedSlot
                                                                    },
                                                                    w: g.world.w, h: g.world.h,
                                                                    diffs: SaveSystem._encodeDiff ? SaveSystem._encodeDiff(this.diff, g.world.w) : { fmt: 'rle1', w: g.world.w, data: [] }
                                                                };

                                                                var lsOk = false;
                                                                // localStorage 写入（如果此前已确认 quota 不够，可跳过避免每次 throw）
                                                                if (!this._lsFailed) {
                                                                    try {
                                                                        localStorage.setItem(SaveSystem.KEY, JSON.stringify(payload));
                                                                        lsOk = true;
                                                                    } catch (e) {
                                                                        this._lsFailed = true;
                                                                        lsOk = false;
                                                                    }
                                                                }

                                                                // IDB 备份（异步，不阻塞帧）
                                                                if (!FLAGS.disableIDBSave) {
                                                                    try {
                                                                        idb.set(SaveSystem.KEY, payload).then(function (ok) {
                                                                            if (!ok) return;
                                                                            // 若 localStorage 失败，则提示“已保存(IDB)”，避免用户以为没存上
                                                                            if (!lsOk && ToastRef && ToastRef.show) {
                                                                                if (reason === 'manual') ToastRef.show('💾 已保存（IndexedDB）');
                                                                                if (reason === 'autosave') ToastRef.show('✅ 自动保存（IndexedDB）', 1100);
                                                                            }
                                                                        }).catch(_ => { /* silently ignore */ });
                                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                                }

                                                                // Toast：保持原体验（localStorage 成功时才显示，避免重复）
                                                                if (lsOk) {
                                                                    try {
                                                                        if (ToastRef && ToastRef.show) {
                                                                            if (reason === 'manual') ToastRef.show('💾 已保存');
                                                                            if (reason === 'autosave') ToastRef.show('✅ 自动保存', 1100);
                                                                        }
                                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                                } else {
                                                                    // 两种存储都不可用时，才彻底禁用
                                                                    if (FLAGS.disableIDBSave) {
                                                                        this._disabled = true;
                                                                        if (ToastRef && ToastRef.show) ToastRef.show('⚠️ 存档失败：空间不足，已停用自动保存', 2600);
                                                                    }
                                                                }
                                                            };

                                                            // tickAutosave：尊重 _autosaveDisabled
                                                            if (typeof SaveSystem.prototype.tickAutosave === 'function') {
                                                                var _oldTick = SaveSystem.prototype.tickAutosave;
                                                                SaveSystem.prototype.tickAutosave = function (dt) {
                                                                    if (this._autosaveDisabled) return;
                                                                    return _oldTick.call(this, dt);
                                                                };
                                                            }
                                                        }
                                                    }

                                                    // ───────────────────────── Chunk Batching (safe v2) ─────────────────────────
                                                    if (Renderer && CONFIG && Utils && BLOCK && BL && !Renderer.prototype.__chunkBatchSafeV2Installed) {
                                                        Renderer.prototype.__chunkBatchSafeV2Installed = true;
                                                        // 配置
                                                        Renderer.prototype.__cb2_cfg = Renderer.prototype.__cb2_cfg || { tiles: 16, maxHigh: 180, maxLow: 90 };

                                                        function _cb2_key(cx, cy) { return cx + ',' + cy; }

                                                        function _cb2_buildDarkLUT(levels, nightBonus) {
                                                            var lut = new Float32Array(256);
                                                            for (var i = 0; i < 256; i++) {
                                                                var darkness = 1 - (i / levels);
                                                                var totalDark = darkness * 0.6 + nightBonus;
                                                                if (totalDark > 0.88) totalDark = 0.88;
                                                                lut[i] = (totalDark > 0.05) ? totalDark : 0;
                                                            }
                                                            return lut;
                                                        }

                                                        Renderer.prototype.__cb2_ensureCache = function (world) {
                                                            if (!this.__cb2_chunkMap || this.__cb2_chunkWorld !== world) {
                                                                this.__cb2_chunkWorld = world;
                                                                this.__cb2_chunkMap = new Map();
                                                                this.__cb2_chunkFrame = 0;
                                                            }
                                                            if (!this.__cb2_chunkFrame) this.__cb2_chunkFrame = 0;
                                                        };

                                                        Renderer.prototype.invalidateAllChunks = function () {
                                                            if (!this.__cb2_chunkMap) return;
                                                            this.__cb2_chunkMap.forEach(function (e) { e.dirty = true; });
                                                        };

                                                        Renderer.prototype.invalidateTile = function (tx, ty) {
                                                            if (!this.__cb2_chunkMap) return;
                                                            var cfg = this.__cb2_cfg || { tiles: 16 };
                                                            var cts = (cfg.tiles | 0) || 16;
                                                            var cx = (tx / cts) | 0;
                                                            var cy = (ty / cts) | 0;
                                                            var key = _cb2_key(cx, cy);
                                                            var e = this.__cb2_chunkMap.get(key);
                                                            if (e) e.dirty = true;
                                                        };

                                                        Renderer.prototype.__cb2_evictIfNeeded = function () {
                                                            var map = this.__cb2_chunkMap;
                                                            if (!map) return;

                                                            var cfg = this.__cb2_cfg || {};
                                                            var max = (this.lowPower ? (cfg.maxLow || 90) : (cfg.maxHigh || 180)) | 0;
                                                            if (map.size <= max) return;

                                                            // 简单 LRU：移除 lastUsed 最小的若干个
                                                            var arr = Array.from(map.values());
                                                            arr.sort(function (a, b) { return (a.lastUsed || 0) - (b.lastUsed || 0); });
                                                            var removeN = Math.min(arr.length, map.size - max);
                                                            for (var i = 0; i < removeN; i++) {
                                                                map.delete(arr[i].key);
                                                            }
                                                        };

                                                        Renderer.prototype.__cb2_rebuildChunk = function (entry, world) {
                                                            var cfg = this.__cb2_cfg || {};
                                                            var cts = (cfg.tiles | 0) || 16;
                                                            var ts = CONFIG.TILE_SIZE;

                                                            var startX = entry.cx * cts;
                                                            var startY = entry.cy * cts;
                                                            var endX = Math.min(world.w, startX + cts);
                                                            var endY = Math.min(world.h, startY + cts);

                                                            var ctx = entry.ctx;
                                                            ctx.clearRect(0, 0, entry.canvas.width, entry.canvas.height);
                                                            ctx.imageSmoothingEnabled = false;

                                                            var tiles = world.tiles;
                                                            var texGen = this.textures;

                                                            for (var x = startX; x < endX; x++) {
                                                                var colTiles = tiles[x];
                                                                var dx = (x - startX) * ts;
                                                                for (var y = startY; y < endY; y++) {
                                                                    var id = colTiles[y];
                                                                    if (id === BLOCK.AIR) continue;

                                                                    // 为了保证“发光方块”外观 100% 与原实现一致：glow 块不烘焙进 chunk，交给后续逐 tile 绘制
                                                                    if (BL && BL[id] > 5) continue;

                                                                    var tex = texGen.get(id);
                                                                    if (tex) ctx.drawImage(tex, dx, (y - startY) * ts);
                                                                }
                                                            }

                                                            entry.dirty = false;
                                                        };

                                                        Renderer.prototype.__cb2_getEntry = function (world, cx, cy) {
                                                            this.__cb2_ensureCache(world);

                                                            var cfg = this.__cb2_cfg || {};
                                                            var cts = (cfg.tiles | 0) || 16;

                                                            // 世界边界外不建条目
                                                            if (cx < 0 || cy < 0) return null;
                                                            if (cx * cts >= world.w || cy * cts >= world.h) return null;

                                                            var map = this.__cb2_chunkMap;
                                                            var key = _cb2_key(cx, cy);
                                                            var entry = map.get(key);
                                                            if (!entry) {
                                                                var size = cts * CONFIG.TILE_SIZE;

                                                                var canvas = document.createElement('canvas');
                                                                canvas.width = size;
                                                                canvas.height = size;

                                                                var cctx = canvas.getContext('2d', { alpha: true });
                                                                if (!cctx) return null;

                                                                cctx.imageSmoothingEnabled = false;

                                                                entry = {
                                                                    key: key,
                                                                    cx: cx,
                                                                    cy: cy,
                                                                    canvas: canvas,
                                                                    ctx: cctx,
                                                                    dirty: true,
                                                                    lastUsed: 0
                                                                };
                                                                map.set(key, entry);

                                                                this.__cb2_evictIfNeeded();
                                                            }

                                                            this.__cb2_chunkFrame = (this.__cb2_chunkFrame + 1) | 0;
                                                            entry.lastUsed = this.__cb2_chunkFrame;

                                                            if (entry.dirty) this.__cb2_rebuildChunk(entry, world);
                                                            return entry;
                                                        };

                                                        // 用 chunk batching 包装 renderWorld：保持原视觉（暗角/发光/遮罩）完全一致
                                                        Renderer.prototype.renderWorld = function (world, cam, time) {
                                                            // Chunk batching only: no legacy fallback path.
                                                            if (!world || !world.tiles || !world.light || !this.textures || !BL || !Utils || !CONFIG) return;

                                                            try {
                                                                var ctx = this.ctx;
                                                                var ts = CONFIG.TILE_SIZE;

                                                                var startX = Math.floor(cam.x / ts) - 1;
                                                                var startY = Math.floor(cam.y / ts) - 1;
                                                                var endX = startX + Math.ceil(this.w / ts) + 2;
                                                                var endY = startY + Math.ceil(this.h / ts) + 2;

                                                                if (startX < 0) startX = 0;
                                                                if (startY < 0) startY = 0;
                                                                if (endX >= world.w) endX = world.w - 1;
                                                                if (endY >= world.h) endY = world.h - 1;

                                                                var tiles = world.tiles;
                                                                var light = world.light;

                                                                var camCeilX = Math.ceil(cam.x);
                                                                var camCeilY = Math.ceil(cam.y);

                                                                // 复用/重建 LUT（与原 renderWorld 公式一致） + 天气联动（BLOCK_LIGHT_LUT）
                                                                var night = Utils.nightFactor(time);
                                                                var qNight = Math.round(night * 100) / 100;
                                                                var levels = CONFIG.LIGHT_LEVELS;

                                                                // 天气联动参数（由 Game._updateWeather 写入）
                                                                var wf = window.TU_WEATHER_FX || null;
                                                                var wType = (wf && wf.type) ? wf.type : 'clear';
                                                                var wGloom = (wf && typeof wf.gloom === 'number') ? wf.gloom : 0;
                                                                var wFlash = (wf && typeof wf.lightning === 'number') ? wf.lightning : 0;
                                                                if (wGloom < 0) wGloom = 0;
                                                                if (wGloom > 1) wGloom = 1;
                                                                if (wFlash < 0) wFlash = 0;
                                                                if (wFlash > 1) wFlash = 1;
                                                                var wKey = wType + ':' + ((wGloom * 100) | 0) + ':' + ((wFlash * 100) | 0) + ':' + qNight + ':' + levels;

                                                                if (!this._darkAlphaLUTDay || this._darkAlphaLUTLevels !== levels) {
                                                                    this._darkAlphaLUTLevels = levels;
                                                                    this._darkAlphaLUTDay = _cb2_buildDarkLUT(levels, 0);
                                                                    this._darkAlphaLUTNight = _cb2_buildDarkLUT(levels, 0.2);
                                                                }
                                                                var lut = this._darkAlphaLUTBlend;
                                                                if (!lut || this._darkAlphaLUTBlendWeatherKey !== wKey || this._darkAlphaLUTBlendNight !== qNight || this._darkAlphaLUTBlendLevels !== levels) {
                                                                    lut = this._darkAlphaLUTBlend || (this._darkAlphaLUTBlend = new Float32Array(256));
                                                                    var dayL = this._darkAlphaLUTDay;
                                                                    var nightL = this._darkAlphaLUTNight;
                                                                    var lv = levels || 1;
                                                                    var gloom = wGloom;
                                                                    var flash = wFlash;
                                                                    var th = 0.05 - gloom * 0.02;
                                                                    if (th < 0.02) th = 0.02;

                                                                    for (var i = 0; i < 256; i++) {
                                                                        var v = dayL[i] + (nightL[i] - dayL[i]) * qNight;

                                                                        // gloom：让暗部更“压抑”，并在强天气下略微压亮部
                                                                        if (gloom > 0.001) {
                                                                            var light01 = i / lv;
                                                                            if (light01 < 0) light01 = 0;
                                                                            if (light01 > 1) light01 = 1;
                                                                            var sh = 1 - light01;
                                                                            v += gloom * (0.08 + 0.22 * sh);
                                                                            v *= (1 + gloom * 0.18);
                                                                        }

                                                                        // lightning flash：短促减弱暗角（模拟闪电照亮）
                                                                        if (flash > 0.001) {
                                                                            v *= (1 - flash * 0.75);
                                                                            v -= flash * 0.08;
                                                                        }

                                                                        if (v > 0.92) v = 0.92;
                                                                        if (v < th) v = 0;
                                                                        lut[i] = v;
                                                                    }
                                                                    this._darkAlphaLUTBlendNight = qNight;
                                                                    this._darkAlphaLUTBlendLevels = levels;
                                                                    this._darkAlphaLUTBlendWeatherKey = wKey;
                                                                }

                                                                // 暴露到全局：便于在 Renderer 之外做联动/调试
                                                                window.BLOCK_LIGHT_LUT = lut;

                                                                // 重置关键状态（避免其它渲染残留影响 chunk draw）
                                                                ctx.globalCompositeOperation = 'source-over';
                                                                ctx.globalAlpha = 1;
                                                                ctx.shadowBlur = 0;

                                                                // 1) 画 chunk（非发光方块）
                                                                var cfg = this.__cb2_cfg || { tiles: 16 };
                                                                var cts = (cfg.tiles | 0) || 16;

                                                                var cStartX = (startX / cts) | 0;
                                                                var cStartY = (startY / cts) | 0;
                                                                var cEndX = (endX / cts) | 0;
                                                                var cEndY = (endY / cts) | 0;

                                                                for (var cy = cStartY; cy <= cEndY; cy++) {
                                                                    for (var cx = cStartX; cx <= cEndX; cx++) {
                                                                        var e = this.__cb2_getEntry(world, cx, cy);
                                                                        if (!e) continue;
                                                                        ctx.drawImage(e.canvas, cx * cts * ts - camCeilX, cy * cts * ts - camCeilY);
                                                                    }
                                                                }

                                                                // 2) 逐 tile：只补画“发光方块” + 画暗角遮罩（保持和原 renderWorld 一样）
                                                                ctx.globalAlpha = 1;
                                                                ctx.fillStyle = (wf && wf.shadowColor) ? wf.shadowColor : 'rgb(10,5,20)';

                                                                for (var x = startX; x <= endX; x++) {
                                                                    var colTiles = tiles[x];
                                                                    var colLight = light[x];
                                                                    for (var y = startY; y <= endY; y++) {
                                                                        var block = colTiles[y];
                                                                        if (block === BLOCK.AIR) continue;

                                                                        var px = x * ts - camCeilX;
                                                                        var py = y * ts - camCeilY;

                                                                        // 发光方块：按原逻辑绘制（shadowBlur）
                                                                        var bl = BL[block] | 0;
                                                                        if (bl > 5) {
                                                                            var tex = this.textures.get(block);
                                                                            if (this.enableGlow && tex) {
                                                                                ctx.save();
                                                                                ctx.shadowColor = (BC && BC[block]) ? BC[block] : '#fff';
                                                                                ctx.shadowBlur = bl * 2;
                                                                                ctx.drawImage(tex, px, py);
                                                                                ctx.restore();
                                                                            } else if (tex) {
                                                                                ctx.drawImage(tex, px, py);
                                                                            }
                                                                        }

                                                                        var a = lut[colLight[y]];
                                                                        if (a) {
                                                                            ctx.globalAlpha = a;
                                                                            ctx.fillRect(px, py, ts, ts);
                                                                            ctx.globalAlpha = 1;
                                                                        }
                                                                    }
                                                                }

                                                                ctx.globalAlpha = 1;
                                                            } catch (e) {
                                                                // 一旦异常：永久降级回原 renderWorld，避免“渲染出问题但还能玩”的体验
                                                                this.__disableChunkBatching = true;
                                                                try { console.warn('[chunkBatchSafeV2] disabled:', e); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                                return orig && orig.call(this, world, cam, time);
                                                            }
                                                        };

                                                        // 与 tile 改动联动：markTile 时让 chunk 失效（更稳）
                                                        if (SaveSystem && SaveSystem.prototype && typeof SaveSystem.prototype.markTile === 'function') {
                                                            if (!SaveSystem.prototype.__cb2_markTileWrapped) {
                                                                SaveSystem.prototype.__cb2_markTileWrapped = true;
                                                                var _oldMarkTile = SaveSystem.prototype.markTile;
                                                                SaveSystem.prototype.markTile = function (x, y, newId) {
                                                                    _oldMarkTile.call(this, x, y, newId);
                                                                    try {
                                                                        var r = this.game && this.game.renderer;
                                                                        if (r && typeof r.invalidateTile === 'function') r.invalidateTile(x, y);
                                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                                };
                                                            }
                                                        }

                                                        // 读档后：整体失效一次（避免 chunk 里残留旧世界）
                                                        if (SaveSystem && SaveSystem.prototype && typeof SaveSystem.prototype.importLoaded === 'function') {
                                                            if (!SaveSystem.prototype.__cb2_importWrapped) {
                                                                SaveSystem.prototype.__cb2_importWrapped = true;
                                                                var _oldImportLoaded = SaveSystem.prototype.importLoaded;
                                                                SaveSystem.prototype.importLoaded = function (save) {
                                                                    _oldImportLoaded.call(this, save);
                                                                    try {
                                                                        var r = this.game && this.game.renderer;
                                                                        if (r && typeof r.invalidateAllChunks === 'function') r.invalidateAllChunks();
                                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                                };
                                                            }
                                                        }
                                                    }

                                                    // ───────────────────────── Pickup Animation (safe v2) ─────────────────────────
                                                    if (!FLAGS.disablePickupAnim && DroppedItem && DroppedItem.prototype && DroppedItemManager && DroppedItemManager.prototype) {
                                                        if (!DroppedItem.prototype.__pickupAnimSafeV2Installed) {
                                                            DroppedItem.prototype.__pickupAnimSafeV2Installed = true;

                                                            // 开始拾取动画
                                                            DroppedItem.prototype.startPickup = function (player) {
                                                                if (this._pickup) return;
                                                                this._pickup = {
                                                                    t: 0,
                                                                    dur: 240, // ms
                                                                    sx: this.x,
                                                                    sy: this.y,
                                                                    phase: Math.random() * Math.PI * 2
                                                                };
                                                                // 动画期间不受物理/磁吸干扰
                                                                this.vx = 0;
                                                                this.vy = 0;
                                                                this.rotation = 0;
                                                                this.grounded = false;
                                                            };

                                                            // 拾取动画期间不再重复触发拾取
                                                            if (typeof DroppedItem.prototype.canPickup === 'function') {
                                                                var _oldCanPickup = DroppedItem.prototype.canPickup;
                                                                DroppedItem.prototype.canPickup = function (player) {
                                                                    if (this._pickup) return false;
                                                                    return _oldCanPickup.call(this, player);
                                                                };
                                                            }

                                                            // easeOutBack
                                                            function easeOutBack(x) {
                                                                var c1 = 1.70158;
                                                                var c3 = c1 + 1;
                                                                return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
                                                            }

                                                            // update：优先处理 pickup 动画
                                                            if (typeof DroppedItem.prototype.update === 'function') {
                                                                var _oldUpdate = DroppedItem.prototype.update;
                                                                DroppedItem.prototype.update = function (world, player, dt) {
                                                                    if (this._pickup && player) {
                                                                        var p = this._pickup;
                                                                        p.t += dt;

                                                                        var tt = p.t / p.dur;
                                                                        if (tt < 0) tt = 0;
                                                                        if (tt > 1) tt = 1;

                                                                        var e = easeOutBack(tt);

                                                                        var tx = (typeof player.cx === 'function') ? (player.cx() - this.w / 2) : (player.x - this.w / 2);
                                                                        var ty = (typeof player.cy === 'function') ? (player.cy() - this.h / 2) : (player.y - this.h / 2);

                                                                        var r = (1 - tt) * 18;
                                                                        var ang = p.phase + tt * Math.PI * 2.4;
                                                                        var ox = Math.cos(ang) * r;
                                                                        var oy = Math.sin(ang) * r * 0.6;

                                                                        this.x = p.sx + (tx - p.sx) * e + ox;
                                                                        this.y = p.sy + (ty - p.sy) * e + oy;

                                                                        this.rotation = tt * 0.6;

                                                                        this._pickupAlpha = 1 - tt;
                                                                        this._pickupScale = 1 - tt * 0.55;

                                                                        if (tt >= 1) return false;
                                                                        return true;
                                                                    }

                                                                    return _oldUpdate.call(this, world, player, dt);
                                                                };
                                                            }
                                                        }

                                                        if (!DroppedItemManager.prototype.__pickupAnimSafeV2MgrInstalled) {
                                                            DroppedItemManager.prototype.__pickupAnimSafeV2MgrInstalled = true;

                                                            // update：拾取时先触发 callback，再播放动画，动画结束后自然回收
                                                            if (typeof DroppedItemManager.prototype.update === 'function') {
                                                                var _oldMgrUpdate = DroppedItemManager.prototype.update;
                                                                DroppedItemManager.prototype.update = function (world, player, dt, addToInventoryCallback) {
                                                                    // 反向遍历，删除只做“置空”，保持原来的 _start/_holes 压缩策略
                                                                    for (var i = this.items.length - 1; i >= this._start; i--) {
                                                                        var item = this.items[i];
                                                                        if (!item) continue;

                                                                        var alive = item.update(world, player, dt);
                                                                        if (!alive) {
                                                                            this._release(item);
                                                                            this.items[i] = null;
                                                                            this._holes++;
                                                                            continue;
                                                                        }

                                                                        // 检测拾取（动画期间 canPickup 会返回 false）
                                                                        if (item.canPickup && item.canPickup(player)) {
                                                                            var picked = true;
                                                                            try { picked = addToInventoryCallback ? addToInventoryCallback(item.blockId, item.count) : true; } catch (_) { picked = true; }
                                                                            if (picked) {
                                                                                if (typeof item.startPickup === 'function') {
                                                                                    item.startPickup(player);
                                                                                } else {
                                                                                    // 兜底：没有动画函数就直接移除
                                                                                    this._release(item);
                                                                                    this.items[i] = null;
                                                                                    this._holes++;
                                                                                }
                                                                            }
                                                                        }
                                                                    }

                                                                    // 推进头指针（跳过前面的空洞）
                                                                    while (this._start < this.items.length && !this.items[this._start]) {
                                                                        this._start++;
                                                                        this._holes = Math.max(0, this._holes - 1);
                                                                    }

                                                                    // 需要时压缩，避免空洞过多导致遍历成本上升
                                                                    this._maybeCompact(false);
                                                                };
                                                            }

                                                            // render：拾取动画期间应用缩放/透明度，同时保留原“快消失闪烁 + 数量显示 + 发光”
                                                            if (typeof DroppedItemManager.prototype.render === 'function') {
                                                                var _oldMgrRender = DroppedItemManager.prototype.render;
                                                                DroppedItemManager.prototype.render = function (ctx, cam, textures, timeOfDay) {
                                                                    // 复制原渲染主干，增加 _pickupAlpha/_pickupScale
                                                                    var ts = CONFIG.TILE_SIZE;
                                                                    var now = (performance && performance.now) ? performance.now() : Date.now();
                                                                    var blinkPhase = Math.floor(now / 200) % 2;

                                                                    for (var i = this._start; i < this.items.length; i++) {
                                                                        var item = this.items[i];
                                                                        if (!item) continue;

                                                                        var sx = item.x - cam.x;
                                                                        var sy = item.y - cam.y;

                                                                        // 浮动效果（拾取动画中关闭 bob）
                                                                        var bob = item._pickup ? 0 : (Math.sin(now * 0.005 + item.bobOffset) * 3);

                                                                        // 闪烁效果（快消失时）
                                                                        if (!item._pickup && item.age > item.maxAge - 5000 && blinkPhase === 0) {
                                                                            continue;
                                                                        }

                                                                        var alpha = (typeof item._pickupAlpha === 'number') ? item._pickupAlpha : 1;
                                                                        var scale = (typeof item._pickupScale === 'number') ? item._pickupScale : 1;

                                                                        ctx.save();
                                                                        ctx.globalAlpha *= alpha;
                                                                        ctx.translate(sx + item.w / 2, sy + item.h / 2 + bob);
                                                                        ctx.rotate(item.rotation || 0);
                                                                        ctx.scale(scale, scale);

                                                                        // 发光效果（用查表避免每帧对象查找）
                                                                        var lightLv = BL ? (BL[item.blockId] | 0) : 0;
                                                                        if (lightLv > 0) {
                                                                            ctx.shadowColor = (BC && BC[item.blockId]) ? BC[item.blockId] : '#fff';
                                                                            ctx.shadowBlur = 15;
                                                                        } else {
                                                                            ctx.shadowColor = '#ffeaa7';
                                                                            ctx.shadowBlur = 8;
                                                                        }

                                                                        // 绘制物品
                                                                        var tex = textures && textures.get ? textures.get(item.blockId) : null;
                                                                        if (tex) {
                                                                            ctx.drawImage(tex, -item.w / 2, -item.h / 2, item.w, item.h);
                                                                        } else {
                                                                            // 后备渲染
                                                                            ctx.fillStyle = (BC && BC[item.blockId]) ? BC[item.blockId] : '#fff';
                                                                            ctx.fillRect(-item.w / 2, -item.h / 2, item.w, item.h);
                                                                        }

                                                                        ctx.shadowBlur = 0;

                                                                        // 显示数量（如果大于1）
                                                                        if (item.count > 1) {
                                                                            ctx.fillStyle = '#ffeaa7';
                                                                            ctx.font = 'bold 8px Arial';
                                                                            ctx.textAlign = 'right';
                                                                            ctx.fillText(String(item.count), item.w / 2, item.h / 2);
                                                                        }

                                                                        ctx.restore();
                                                                    }
                                                                };
                                                            }
                                                        }
                                                    }
                                                })();
                                            }
                                        }); try { __p && __p.apply && __p.apply(); } catch (e) { console.warn('[TU merge] patch apply failed', __p && __p.id, e); }
                                    })();
                                })();



// --- Patch block 8 (from line ~17786) ---
(() => {
                                    const TU = window.TU || {};
                                    (function () {
                                        const __p = ({
                                            id: 'weather_lighting_audio_sync_v1',
                                            order: 50,
                                            description: "天气-光照-音频同步修复（v1）",
                                            apply: () => {
                                                const TU = window.TU || {};
                                                const AudioManager = TU.AudioManager;
                                                const Renderer = TU.Renderer;

                                                // ───────────────────────── WebAudio: real-time rain synth (sync with weather particles)
                                                if (AudioManager && AudioManager.prototype && !AudioManager.prototype.__rainSynthInstalled) {
                                                    AudioManager.prototype.__rainSynthInstalled = true;

                                                    AudioManager.prototype._makeLoopNoiseBuffer = function (seconds) {
                                                        try {
                                                            if (!this.ctx) return null;
                                                            const ctx = this.ctx;
                                                            const sr = ctx.sampleRate || 44100;
                                                            const len = Math.max(1, (sr * (seconds || 2)) | 0);
                                                            const buf = ctx.createBuffer(1, len, sr);
                                                            const d = buf.getChannelData(0);

                                                            // white noise
                                                            for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1);

                                                            // fade-in/out to avoid loop clicks
                                                            const fade = Math.min((sr * 0.02) | 0, (len / 2) | 0);
                                                            for (let i = 0; i < fade; i++) {
                                                                const t = i / fade;
                                                                d[i] *= t;
                                                                d[len - 1 - i] *= t;
                                                            }
                                                            return buf;
                                                        } catch (_) {
                                                            return null;
                                                        }
                                                    };

                                                    AudioManager.prototype._startRainSynth = function () {
                                                        if (!this.ctx) return false;
                                                        const ctx = this.ctx;
                                                        if (ctx.state === 'suspended') return false;

                                                        const st = this._rainSynth || (this._rainSynth = { active: false, dropAcc: 0 });
                                                        if (st.active) return true;

                                                        if (!st.buf) st.buf = this._makeLoopNoiseBuffer(2.0);
                                                        if (!st.buf) return false;

                                                        const src = ctx.createBufferSource();
                                                        src.buffer = st.buf;
                                                        src.loop = true;

                                                        const hp = ctx.createBiquadFilter();
                                                        hp.type = 'highpass';
                                                        hp.frequency.value = 140;

                                                        const lp = ctx.createBiquadFilter();
                                                        lp.type = 'lowpass';
                                                        lp.frequency.value = 4200;

                                                        const gain = ctx.createGain();
                                                        gain.gain.value = 0;

                                                        src.connect(hp);
                                                        hp.connect(lp);
                                                        lp.connect(gain);
                                                        gain.connect(ctx.destination);

                                                        try { src.start(); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                                        st.src = src;
                                                        st.hp = hp;
                                                        st.lp = lp;
                                                        st.gain = gain;
                                                        st.active = true;
                                                        st.dropAcc = 0;

                                                        return true;
                                                    };

                                                    AudioManager.prototype._stopRainSynth = function () {
                                                        const st = this._rainSynth;
                                                        if (!st || !st.active) return;

                                                        st.active = false;

                                                        try {
                                                            const ctx = this.ctx;
                                                            if (ctx && st.gain && st.gain.gain) {
                                                                const now = ctx.currentTime;
                                                                try { st.gain.gain.setTargetAtTime(0, now, 0.08); } catch (_) { st.gain.gain.value = 0; }
                                                            }
                                                        } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                                        const src = st.src;
                                                        const hp = st.hp, lp = st.lp, gain = st.gain;

                                                        st.src = null;
                                                        st.hp = null;
                                                        st.lp = null;
                                                        st.gain = null;

                                                        // 延迟 stop，给淡出留时间
                                                        setTimeout(() => {
                                                            try { if (src) src.stop(); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                            try { if (src) src.disconnect(); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                            try { if (hp) hp.disconnect(); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                            try { if (lp) lp.disconnect(); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                            try { if (gain) gain.disconnect(); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                        }, 520);
                                                    };

                                                    // 主入口：每帧调用（由 Game._updateWeather 驱动）
                                                    AudioManager.prototype.updateWeatherAmbience = function (dtMs, weather) {
                                                        const wType = (weather && weather.type) ? weather.type : 'clear';
                                                        const wInt = (weather && Number.isFinite(weather.intensity)) ? weather.intensity : 0;

                                                        const wantRain = (wInt > 0.06) && (wType === 'rain' || wType === 'thunder');
                                                        const thunder = (wType === 'thunder');

                                                        // 没有交互解锁音频时，ctx 可能不存在；这里不强行创建，等 arm() 的手势触发
                                                        if (!this.ctx || !this.enabled) {
                                                            if (!wantRain) return;
                                                            return;
                                                        }

                                                        const sv = (this.settings && Number.isFinite(this.settings.sfxVolume)) ? this.settings.sfxVolume : 0;
                                                        if (sv <= 0.001) {
                                                            // 音量为 0：确保停掉
                                                            if (this._rainSynth && this._rainSynth.active) this._stopRainSynth();
                                                            return;
                                                        }

                                                        if (!wantRain) {
                                                            if (this._rainSynth && this._rainSynth.active) this._stopRainSynth();
                                                            return;
                                                        }

                                                        if (!this._startRainSynth()) return;

                                                        const st = this._rainSynth;
                                                        if (!st || !st.active || !this.ctx) return;

                                                        const ctx = this.ctx;
                                                        const now = ctx.currentTime;

                                                        // 目标音量：与粒子强度同步（雷雨略更重一些）
                                                        const base = sv * (thunder ? 0.22 : 0.16);
                                                        const targetVol = base * Math.min(1, Math.max(0, wInt));

                                                        try { st.gain.gain.setTargetAtTime(targetVol, now, 0.08); } catch (_) { st.gain.gain.value = targetVol; }

                                                        // 过滤器：雨越大，高频越多；雷雨略加强低频/压抑感
                                                        const hpHz = 110 + wInt * (thunder ? 260 : 200);
                                                        const lpHz = 2600 + wInt * (thunder ? 5200 : 4200);

                                                        try { st.hp.frequency.setTargetAtTime(hpHz, now, 0.08); } catch (_) { st.hp.frequency.value = hpHz; }
                                                        try { st.lp.frequency.setTargetAtTime(lpHz, now, 0.08); } catch (_) { st.lp.frequency.value = lpHz; }

                                                        // 雨点：用短噪声 burst 模拟“打在叶子/地面”的颗粒感（频率与强度同步）
                                                        st.dropAcc = (st.dropAcc || 0) + (dtMs || 0);

                                                        const rate = (thunder ? 3.2 : 2.2) + wInt * (thunder ? 7.0 : 5.0); // 次/秒
                                                        const interval = 1000 / Math.max(0.8, rate);

                                                        let fired = 0;
                                                        while (st.dropAcc >= interval && fired < 4) {
                                                            st.dropAcc -= interval;
                                                            fired++;

                                                            // 避免过“嘈杂”：一定概率跳过
                                                            if (Math.random() < 0.35) continue;

                                                            const dVol = (thunder ? 0.055 : 0.045) + wInt * 0.065;
                                                            const dur = 0.018 + Math.random() * 0.03;
                                                            try { this.noise(dur, dVol); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                        }
                                                    };
                                                }

                                                // ───────────────────────── Renderer: postProcess 色偏叠加（血月/雷雨）
                                                if (Renderer && Renderer.prototype && !Renderer.prototype.__weatherPostTintInstalled) {
                                                    Renderer.prototype.__weatherPostTintInstalled = true;

                                                    const _orig = Renderer.prototype.applyPostFX;

                                                    Renderer.prototype.applyPostFX = function (time, depth01, reducedMotion) {
                                                        const gs = (window.GAME_SETTINGS || {});
                                                        let mode = (typeof gs.__postFxModeEffective === 'number') ? gs.__postFxModeEffective : Number(gs.postFxMode);
                                                        if (!Number.isFinite(mode)) mode = 2;
                                                        if (mode <= 0) return;

                                                        // 先跑原有后期（Bloom/雾化/暗角/颗粒等）
                                                        if (_orig) _orig.call(this, time, depth01, reducedMotion);

                                                        const fx = window.TU_WEATHER_FX;
                                                        if (!fx) return;

                                                        const a = Number(fx.postA) || 0;
                                                        const lightning = Number(fx.lightning) || 0;

                                                        if (a <= 0.001 && lightning <= 0.001) return;

                                                        const ctx = this.ctx;
                                                        const canvas = this.canvas;
                                                        if (!ctx || !canvas) return;

                                                        const wPx = canvas.width | 0;
                                                        const hPx = canvas.height | 0;

                                                        ctx.save();
                                                        ctx.setTransform(1, 0, 0, 1, 0, 0);
                                                        ctx.globalAlpha = 1;

                                                        // 1) 色偏（压抑氛围）
                                                        if (a > 0.001) {
                                                            const r = (fx.postR | 0) & 255;
                                                            const g = (fx.postG | 0) & 255;
                                                            const b = (fx.postB | 0) & 255;
                                                            const mode2 = fx.postMode || 'source-over';

                                                            ctx.globalCompositeOperation = mode2;
                                                            ctx.fillStyle = `rgba(${r},${g},${b},${a})`;
                                                            ctx.fillRect(0, 0, wPx, hPx);
                                                        }

                                                        // 2) 雷雨闪电：短促 screen 叠加 + 轻微径向高光
                                                        if (lightning > 0.001) {
                                                            const f = Math.min(1, Math.max(0, lightning));

                                                            ctx.globalCompositeOperation = 'screen';
                                                            ctx.fillStyle = `rgba(210,230,255,${(0.10 + 0.34 * f).toFixed(3)})`;
                                                            ctx.fillRect(0, 0, wPx, hPx);

                                                            const cx = wPx * 0.5;
                                                            const cy = hPx * 0.45;
                                                            const r0 = Math.min(wPx, hPx) * 0.06;
                                                            const r1 = Math.max(wPx, hPx) * 0.95;

                                                            const g = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
                                                            g.addColorStop(0, `rgba(255,255,255,${(0.18 * f).toFixed(3)})`);
                                                            g.addColorStop(1, 'rgba(255,255,255,0)');

                                                            ctx.fillStyle = g;
                                                            ctx.fillRect(0, 0, wPx, hPx);
                                                        }

                                                        // 恢复
                                                        ctx.globalCompositeOperation = 'source-over';
                                                        try { ctx.imageSmoothingEnabled = false; } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                        ctx.restore();
                                                    };
                                                }

                                                // ───────────────────────── Debug helper (Console)
                                                // 用法示例：
                                                //   TU.forceWeather('thunder', 1, 30000)   // 30 秒雷雨
                                                //   TU.forceWeather('bloodmoon', 1, 30000) // 30 秒血月（夜晚效果更明显）
                                                //   TU.forceWeather('clear', 0, 1)        // 清空天气
                                                if (TU && !TU.forceWeather) {
                                                    TU.forceWeather = function (type, intensity, durationMs) {
                                                        try {
                                                            const g = window.__GAME_INSTANCE__;
                                                            if (!g) return;

                                                            const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
                                                            const dur = Math.max(1, Number(durationMs) || 30000);

                                                            if (!g.weather) {
                                                                g.weather = { type: 'clear', intensity: 0, targetIntensity: 0, nextType: 'clear', nextIntensity: 0, lightning: 0 };
                                                            }

                                                            const w = g.weather;
                                                            const tt = (type || 'clear').toString();
                                                            const ii = (tt === 'clear') ? 0 : Math.min(1, Math.max(0, Number(intensity)));
                                                            w.nextType = tt;
                                                            w.nextIntensity = ii;

                                                            // 若需要换类型：先淡出
                                                            if (w.type !== tt) w.targetIntensity = 0;
                                                            else w.targetIntensity = ii;

                                                            // 延后系统随机决策
                                                            g._weatherNextAt = now + dur;

                                                            // 若强制 clear：直接清空 lightning
                                                            if (tt === 'clear') {
                                                                w.lightning = 0;
                                                                w._lightningNextAt = 0;
                                                            }
                                                        } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    };
                                                }
                                            }
                                        }); try { __p && __p.apply && __p.apply(); } catch (e) { console.warn('[TU merge] patch apply failed', __p && __p.id, e); }
                                    })();
                                })();



// --- Patch block 9 (from line ~18091) ---
(() => {
                                    const TU = window.TU || {};
                                    (function () {
                                        const __p = ({
                                            id: 'weather_canvas_fx_perf_v1',
                                            order: 60,
                                            description: "天气 Canvas 特效与性能优化（v1）",
                                            apply: () => {
                                                'use strict';
                                                const TU = window.TU || (window.TU = {});
                                                const Game = TU.Game;
                                                const Renderer = TU.Renderer;

                                                // ───────────────────────── CSS: add weather overlay canvas + disable expensive CSS filter on #game
                                                try {
                                                    const style = document.createElement('style');
                                                    style.setAttribute('data-tu-patch', 'weather_canvas_fx_perf_v1');
                                                    style.textContent = `
            #weatherfx{
              position: fixed;
              top: 0; left: 0;
              width: 100%; height: 100%;
              pointer-events: none;
              z-index: 55; /* above ambient particles (50), below UI (100) */
            }
            .reduced-motion #weatherfx{ display:none !important; }
            body.weather-on #game{ filter:none !important; }
          `;
                                                    document.head && document.head.appendChild(style);
                                                } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                                // ───────────────────────── Ensure overlay canvas exists
                                                function ensureWeatherCanvas() {
                                                    // DOM-less offscreen canvas: avoid extra overlay layer & DOM reflow
                                                    let c = (window.TU && TU.__weatherfxCanvas) || null;
                                                    if (c) return c;
                                                    c = document.createElement('canvas'); // offscreen (NOT appended)
                                                    c.width = 1; c.height = 1;
                                                    if (window.TU) TU.__weatherfxCanvas = c;
                                                    return c;
                                                }

                                                // ───────────────────────── WeatherCanvasFX: fast rain/snow + lightning on a single canvas
                                                class WeatherCanvasFX {
                                                    constructor(canvas) {
                                                        this.canvas = canvas;
                                                        this.ctx = canvas ? canvas.getContext('2d', { alpha: true }) : null;

                                                        this._wPx = 0;
                                                        this._hPx = 0;
                                                        this._wCss = 0;
                                                        this._hCss = 0;
                                                        this._dpr = 1;

                                                        this._lastNow = 0;
                                                        this._hadFx = false;

                                                        // deterministic-ish RNG (xorshift32) to reduce Math.random usage during generation
                                                        this._seed = 0x12345678;

                                                        // Rain / snow pattern buffers (offscreen)
                                                        this._rain = { tile: null, ctx: null, pattern: null, size: 0, ox: 0, oy: 0 };
                                                        this._snow = { tile: null, ctx: null, pattern: null, size: 0, ox: 0, oy: 0 };

                                                        // Lightning flash gradient cache (depends on resolution only)
                                                        this._flash = { w: 0, h: 0, grad: null };

                                                        // Lightning bolt (reused object + typed array)
                                                        this._bolt = { pts: null, n: 0, life: 0, maxLife: 0 };
                                                        this._prevLightning = 0;
                                                    }

                                                    _rand01() {
                                                        // xorshift32
                                                        let x = this._seed | 0;
                                                        x ^= (x << 13);
                                                        x ^= (x >>> 17);
                                                        x ^= (x << 5);
                                                        this._seed = x | 0;
                                                        return ((x >>> 0) / 4294967296);
                                                    }

                                                    _makeOffscreenCanvas(w, h) {
                                                        try {
                                                            if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
                                                        } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                        const c = document.createElement('canvas');
                                                        c.width = w; c.height = h;
                                                        return c;
                                                    }

                                                    resizeLike(renderer) {
                                                        if (!renderer || !renderer.canvas || !this.canvas || !this.ctx) return;
                                                        const wPx = renderer.canvas.width | 0;
                                                        const hPx = renderer.canvas.height | 0;

                                                        // renderer.w/h are CSS px viewport units used by the game
                                                        const wCss = (renderer.w | 0) || Math.round(window.innerWidth || 0);
                                                        const hCss = (renderer.h | 0) || Math.round(window.innerHeight || 0);

                                                        const dpr = Number(renderer.dpr) || (window.devicePixelRatio || 1);

                                                        const sizeChanged = (this.canvas.width !== wPx) || (this.canvas.height !== hPx);

                                                        if (sizeChanged) {
                                                            this.canvas.width = wPx;
                                                            this.canvas.height = hPx;
                                                            this.canvas.style.width = wCss + 'px';
                                                            this.canvas.style.height = hCss + 'px';

                                                            this._wPx = wPx; this._hPx = hPx;
                                                            this._wCss = wCss; this._hCss = hCss;
                                                            this._dpr = dpr;

                                                            // invalidate caches on resize
                                                            this._rain.pattern = null;
                                                            this._rain.tile = null;
                                                            this._snow.pattern = null;
                                                            this._snow.tile = null;
                                                            this._flash.grad = null;
                                                            this._flash.w = 0; this._flash.h = 0;
                                                        } else {
                                                            this._wPx = wPx; this._hPx = hPx;
                                                            this._wCss = wCss; this._hCss = hCss;
                                                            this._dpr = dpr;
                                                        }

                                                        // Always render in pixel space (identity transform) for predictable pattern scrolling
                                                        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
                                                        // Keep smoothing on for nicer rain streaks; it mainly affects drawImage scaling.
                                                        try { this.ctx.imageSmoothingEnabled = true; } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    }

                                                    _ensureRainPattern() {
                                                        const ctxOut = this.ctx;
                                                        if (!ctxOut) return;

                                                        // Choose tile size by DPR for fewer repeats
                                                        const tile = (this._dpr > 1.25) ? 512 : 256;
                                                        if (this._rain.pattern && this._rain.size === tile) return;

                                                        const c = this._makeOffscreenCanvas(tile, tile);
                                                        const g = c.getContext('2d', { alpha: true });
                                                        if (!g) return;

                                                        // draw rain streaks onto tile (one-time cost)
                                                        g.setTransform(1, 0, 0, 1, 0, 0);
                                                        g.clearRect(0, 0, tile, tile);

                                                        g.lineCap = 'round';
                                                        g.lineJoin = 'round';

                                                        const drops = Math.round((tile * tile) / 2600); // density knob (higher = denser)
                                                        const angle = 12 * Math.PI / 180;
                                                        const sx = Math.sin(angle);
                                                        const cy = Math.cos(angle);

                                                        // two passes: thin + thick for variation
                                                        for (let pass = 0; pass < 2; pass++) {
                                                            g.lineWidth = pass === 0 ? 1 : 2;
                                                            g.strokeStyle = pass === 0 ? 'rgba(180,220,255,0.55)' : 'rgba(180,220,255,0.35)';

                                                            const n = pass === 0 ? drops : Math.round(drops * 0.35);
                                                            for (let i = 0; i < n; i++) {
                                                                const x = this._rand01() * tile;
                                                                const y = this._rand01() * tile;

                                                                const len = (8 + this._rand01() * 22) * (pass === 0 ? 1 : 1.2);
                                                                const dx = sx * len;
                                                                const dy = cy * len;

                                                                const a = pass === 0
                                                                    ? (0.10 + this._rand01() * 0.22)
                                                                    : (0.06 + this._rand01() * 0.16);

                                                                g.globalAlpha = a;
                                                                g.beginPath();
                                                                g.moveTo(x, y);
                                                                g.lineTo(x + dx, y + dy);
                                                                g.stroke();
                                                            }
                                                        }

                                                        g.globalAlpha = 1;

                                                        // pattern is tied to output ctx
                                                        const p = ctxOut.createPattern(c, 'repeat');
                                                        if (!p) return;

                                                        this._rain.tile = c;
                                                        this._rain.ctx = g;
                                                        this._rain.pattern = p;
                                                        this._rain.size = tile;
                                                        this._rain.ox = 0;
                                                        this._rain.oy = 0;
                                                    }

                                                    _ensureSnowPattern() {
                                                        const ctxOut = this.ctx;
                                                        if (!ctxOut) return;

                                                        const tile = (this._dpr > 1.25) ? 384 : 256;
                                                        if (this._snow.pattern && this._snow.size === tile) return;

                                                        const c = this._makeOffscreenCanvas(tile, tile);
                                                        const g = c.getContext('2d', { alpha: true });
                                                        if (!g) return;

                                                        g.setTransform(1, 0, 0, 1, 0, 0);
                                                        g.clearRect(0, 0, tile, tile);

                                                        const flakes = Math.round((tile * tile) / 5200);
                                                        g.fillStyle = 'rgba(255,255,255,0.9)';
                                                        for (let i = 0; i < flakes; i++) {
                                                            const x = this._rand01() * tile;
                                                            const y = this._rand01() * tile;
                                                            const r = 0.8 + this._rand01() * 1.8;
                                                            const a = 0.10 + this._rand01() * 0.35;

                                                            g.globalAlpha = a;
                                                            g.beginPath();
                                                            g.arc(x, y, r, 0, Math.PI * 2);
                                                            g.fill();
                                                        }
                                                        g.globalAlpha = 1;

                                                        const p = ctxOut.createPattern(c, 'repeat');
                                                        if (!p) return;

                                                        this._snow.tile = c;
                                                        this._snow.ctx = g;
                                                        this._snow.pattern = p;
                                                        this._snow.size = tile;
                                                        this._snow.ox = 0;
                                                        this._snow.oy = 0;
                                                    }

                                                    drawRain(intensity, dtMs, isThunder) {
                                                        if (!this.ctx) return;
                                                        this._ensureRainPattern();
                                                        if (!this._rain.pattern) return;

                                                        const ctx = this.ctx;
                                                        const w = this._wPx, h = this._hPx;
                                                        const tile = this._rain.size | 0;

                                                        // Speed in px/s, scaled by DPR for consistent look
                                                        const base = (isThunder ? 1400 : 1100) * this._dpr;
                                                        const speed = base * (0.55 + 0.85 * Math.min(1, Math.max(0, intensity)));

                                                        const dt = (dtMs || 0) / 1000;
                                                        // scroll diagonally to match streak angle
                                                        this._rain.oy = (this._rain.oy + speed * dt) % tile;
                                                        this._rain.ox = (this._rain.ox + speed * 0.18 * dt) % tile;

                                                        const ox = this._rain.ox;
                                                        const oy = this._rain.oy;

                                                        // Density & alpha: draw one or two layers (still just 1–2 fillRect calls)
                                                        const aBase = (0.10 + 0.28 * intensity) * (isThunder ? 1.10 : 1.0);

                                                        ctx.globalCompositeOperation = 'source-over';
                                                        ctx.fillStyle = this._rain.pattern;

                                                        // Far layer (subtle)
                                                        ctx.globalAlpha = aBase * 0.55;
                                                        ctx.setTransform(1, 0, 0, 1, -ox * 0.65, -oy * 0.65);
                                                        ctx.fillRect(0, 0, w + tile, h + tile);

                                                        // Near layer
                                                        ctx.globalAlpha = aBase;
                                                        ctx.setTransform(1, 0, 0, 1, -ox, -oy);
                                                        ctx.fillRect(0, 0, w + tile, h + tile);

                                                        // Reset
                                                        ctx.setTransform(1, 0, 0, 1, 0, 0);
                                                        ctx.globalAlpha = 1;
                                                    }

                                                    drawSnow(intensity, dtMs) {
                                                        if (!this.ctx) return;
                                                        this._ensureSnowPattern();
                                                        if (!this._snow.pattern) return;

                                                        const ctx = this.ctx;
                                                        const w = this._wPx, h = this._hPx;
                                                        const tile = this._snow.size | 0;

                                                        const dt = (dtMs || 0) / 1000;

                                                        // Slow fall + gentle drift
                                                        const fall = (180 + 240 * intensity) * this._dpr;
                                                        const drift = (40 + 80 * intensity) * this._dpr;

                                                        this._snow.oy = (this._snow.oy + fall * dt) % tile;
                                                        this._snow.ox = (this._snow.ox + drift * dt) % tile;

                                                        const ox = this._snow.ox;
                                                        const oy = this._snow.oy;

                                                        const aBase = 0.08 + 0.22 * intensity;

                                                        ctx.globalCompositeOperation = 'source-over';
                                                        ctx.fillStyle = this._snow.pattern;

                                                        // Far layer (less alpha, slower)
                                                        ctx.globalAlpha = aBase * 0.50;
                                                        ctx.setTransform(1, 0, 0, 1, -ox * 0.55, -oy * 0.55);
                                                        ctx.fillRect(0, 0, w + tile, h + tile);

                                                        // Near layer
                                                        ctx.globalAlpha = aBase;
                                                        ctx.setTransform(1, 0, 0, 1, -ox, -oy);
                                                        ctx.fillRect(0, 0, w + tile, h + tile);

                                                        ctx.setTransform(1, 0, 0, 1, 0, 0);
                                                        ctx.globalAlpha = 1;
                                                    }

                                                    _ensureFlashGradient() {
                                                        const ctx = this.ctx;
                                                        if (!ctx) return;

                                                        const w = this._wPx | 0;
                                                        const h = this._hPx | 0;

                                                        if (this._flash.grad && this._flash.w === w && this._flash.h === h) return;

                                                        const cx = w * 0.5;
                                                        const cy = h * 0.45;
                                                        const r0 = Math.min(w, h) * 0.06;
                                                        const r1 = Math.max(w, h) * 0.95;

                                                        const g = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
                                                        g.addColorStop(0, 'rgba(255,255,255,1)');
                                                        g.addColorStop(1, 'rgba(255,255,255,0)');

                                                        this._flash.grad = g;
                                                        this._flash.w = w;
                                                        this._flash.h = h;
                                                    }

                                                    _spawnBolt() {
                                                        const w = this._wPx | 0;
                                                        const h = this._hPx | 0;
                                                        if (w <= 0 || h <= 0) return;

                                                        const segs = 18;
                                                        if (!this._bolt.pts || this._bolt.pts.length !== segs * 2) {
                                                            this._bolt.pts = new Float32Array(segs * 2);
                                                        }

                                                        let x = w * (0.22 + this._rand01() * 0.56);
                                                        let y = -h * 0.05;
                                                        const stepY = (h * 1.08) / (segs - 1);
                                                        let amp = w * 0.10;

                                                        const pts = this._bolt.pts;
                                                        for (let i = 0; i < segs; i++) {
                                                            pts[i * 2] = x;
                                                            pts[i * 2 + 1] = y;

                                                            y += stepY;
                                                            x += (this._rand01() - 0.5) * amp;
                                                            amp *= 0.82;
                                                        }

                                                        this._bolt.n = segs;
                                                        this._bolt.maxLife = 120 + (this._rand01() * 80); // ms
                                                        this._bolt.life = this._bolt.maxLife;
                                                    }

                                                    drawLightning(lightning, dtMs) {
                                                        if (!this.ctx) return;
                                                        const ctx = this.ctx;
                                                        const w = this._wPx, h = this._hPx;

                                                        const f = Math.min(1, Math.max(0, Number(lightning) || 0));
                                                        if (f <= 0.001) return;

                                                        // Rising edge: spawn a visible bolt sometimes
                                                        if (f > 0.75 && this._prevLightning <= 0.12) {
                                                            this._spawnBolt();
                                                        }

                                                        // 1) Flash overlay (cheap): 2 fillRect, cached gradient, no string allocations per frame
                                                        this._ensureFlashGradient();

                                                        ctx.globalCompositeOperation = 'screen';

                                                        // Full-screen cool flash
                                                        ctx.globalAlpha = 0.10 + 0.34 * f;
                                                        ctx.fillStyle = 'rgb(210,230,255)';
                                                        ctx.fillRect(0, 0, w, h);

                                                        // Radial highlight
                                                        if (this._flash.grad) {
                                                            ctx.globalAlpha = 0.18 * f;
                                                            ctx.fillStyle = this._flash.grad;
                                                            ctx.fillRect(0, 0, w, h);
                                                        }

                                                        // 2) Bolt (optional, short-lived)
                                                        if (this._bolt && this._bolt.life > 0 && this._bolt.pts && this._bolt.n >= 2) {
                                                            const dt = Math.max(0, Number(dtMs) || 0);
                                                            this._bolt.life = Math.max(0, this._bolt.life - dt);

                                                            const life01 = this._bolt.maxLife > 0 ? (this._bolt.life / this._bolt.maxLife) : 0;
                                                            if (life01 > 0.001) {
                                                                const pts = this._bolt.pts;
                                                                const n = this._bolt.n;

                                                                ctx.lineCap = 'round';
                                                                ctx.lineJoin = 'round';

                                                                ctx.beginPath();
                                                                ctx.moveTo(pts[0], pts[1]);
                                                                for (let i = 1; i < n; i++) {
                                                                    const j = i * 2;
                                                                    ctx.lineTo(pts[j], pts[j + 1]);
                                                                }

                                                                const s = (this._dpr || 1);

                                                                // Outer glow-ish stroke (no shadowBlur to keep it cheap)
                                                                ctx.globalAlpha = 0.10 * f * life01;
                                                                ctx.strokeStyle = 'rgb(140,190,255)';
                                                                ctx.lineWidth = 5.5 * s;
                                                                ctx.stroke();

                                                                // Core stroke
                                                                ctx.globalAlpha = 0.70 * f * life01;
                                                                ctx.strokeStyle = 'rgb(255,255,255)';
                                                                ctx.lineWidth = 1.8 * s;
                                                                ctx.stroke();
                                                            }
                                                        }

                                                        // reset minimal states
                                                        ctx.globalAlpha = 1;
                                                        ctx.globalCompositeOperation = 'source-over';
                                                    }

                                                    render(weather, renderer) {
                                                        if (!this.ctx || !this.canvas) return;

                                                        // Respect reduced-motion: hide & clear once
                                                        const reduced = !!(document.documentElement && document.documentElement.classList.contains('reduced-motion'));
                                                        if (reduced) {
                                                            if (this._hadFx) {
                                                                this.ctx.setTransform(1, 0, 0, 1, 0, 0);
                                                                this.ctx.clearRect(0, 0, this._wPx || this.canvas.width, this._hPx || this.canvas.height);
                                                                this._hadFx = false;
                                                            }
                                                            return;
                                                        }

                                                        this.resizeLike(renderer);

                                                        const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
                                                        let dtMs = now - (this._lastNow || now);
                                                        if (!Number.isFinite(dtMs)) dtMs = 0;
                                                        if (dtMs < 0) dtMs = 0;
                                                        if (dtMs > 200) dtMs = 200;
                                                        this._lastNow = now;

                                                        const w = weather || {};
                                                        const type = (w.type || 'clear').toString();
                                                        const intensity = Number(w.intensity) || 0;
                                                        const lightning = Number(w.lightning) || 0;

                                                        // If nothing to draw, clear once then stop touching the canvas (saves fill-rate)
                                                        if (intensity <= 0.001 && lightning <= 0.001) {
                                                            if (this._hadFx) {
                                                                this.ctx.setTransform(1, 0, 0, 1, 0, 0);
                                                                this.ctx.clearRect(0, 0, this._wPx, this._hPx);
                                                                this._hadFx = false;
                                                            }
                                                            this._prevLightning = lightning;
                                                            return;
                                                        }

                                                        this._hadFx = true;

                                                        // Clear overlay each frame when active (transparent canvas)
                                                        const ctx = this.ctx;
                                                        ctx.setTransform(1, 0, 0, 1, 0, 0);
                                                        ctx.clearRect(0, 0, this._wPx, this._hPx);

                                                        if ((type === 'rain' || type === 'thunder') && intensity > 0.01) {
                                                            this.drawRain(intensity, dtMs, type === 'thunder');
                                                        } else if (type === 'snow' && intensity > 0.01) {
                                                            this.drawSnow(intensity, dtMs);
                                                        }

                                                        if (lightning > 0.001) {
                                                            this.drawLightning(lightning, dtMs);
                                                        } else if (this._bolt && this._bolt.life > 0) {
                                                            // Let bolt fade out naturally even if lightning param drops fast
                                                            this.drawLightning(Math.max(0, this._prevLightning * 0.8), dtMs);
                                                        }

                                                        this._prevLightning = lightning;
                                                    }
                                                }

                                                TU.WeatherCanvasFX = WeatherCanvasFX;

                                                // ───────────────────────── AmbientParticles: fix missing container + skip rain/snow DOM particles (we draw on canvas)
                                                const AP = TU.AmbientParticles;
                                                if (AP && AP.prototype && !AP.prototype.__weatherCanvasFxInstalled) {
                                                    AP.prototype.__weatherCanvasFxInstalled = true;
                                                    const _oldUpdate = AP.prototype.update;

                                                    AP.prototype.update = function (timeOfDay, weather) {
                                                        // Hotfix: Game 构造时没传 containerId，导致 container 为 null
                                                        if (!this.container) this.container = document.getElementById('ambient-particles');
                                                        if (!this.container) return;

                                                        const w = weather || {};
                                                        const t = w.type;
                                                        const it = Number(w.intensity) || 0;

                                                        // rain/snow/thunder：改为 canvas 绘制，DOM 粒子直接关闭，避免大量节点/动画导致卡顿 + GC
                                                        if ((t === 'rain' || t === 'snow' || t === 'thunder') && it > 0.05) {
                                                            if (this.mode !== 'none' || (this.particles && this.particles.length)) {
                                                                try { this._clearAll(); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                            }
                                                            this.mode = 'none';
                                                            return;
                                                        }

                                                        return _oldUpdate.call(this, timeOfDay, weather);
                                                    };
                                                }

                                                // ───────────────────────── Weather color grading: move rain/snow tone into Canvas PostFX tint (offscreen pipeline)
                                                // We keep the original weather system, but override the post tint params after its update.
                                                if (Game && Game.prototype && !Game.prototype.__weatherCanvasFxPostTint) {
                                                    Game.prototype.__weatherCanvasFxPostTint = true;
                                                    const _oldWeather = Game.prototype._updateWeather;

                                                    if (typeof _oldWeather === 'function') {
                                                        Game.prototype._updateWeather = function (dtMs) {
                                                            _oldWeather.call(this, dtMs);

                                                            const w = this.weather || {};
                                                            const fx = window.TU_WEATHER_FX || (window.TU_WEATHER_FX = {});

                                                            // Only override for rain/snow (thunder/bloodmoon already managed by the original patch)
                                                            if (w && w.intensity > 0.06) {
                                                                if (w.type === 'rain') {
                                                                    // Slight cool/dim, like wet weather; multiply darkens and shifts
                                                                    fx.postMode = 'multiply';
                                                                    fx.postR = 110;
                                                                    fx.postG = 125;
                                                                    fx.postB = 155;
                                                                    fx.postA = Math.min(0.22, 0.05 + 0.14 * w.intensity);
                                                                } else if (w.type === 'snow') {
                                                                    // Slight cool brightening; screen lightens gently
                                                                    fx.postMode = 'screen';
                                                                    fx.postR = 210;
                                                                    fx.postG = 228;
                                                                    fx.postB = 255;
                                                                    fx.postA = Math.min(0.20, 0.04 + 0.12 * w.intensity);
                                                                }
                                                            }
                                                        };
                                                    }
                                                }

                                                // ───────────────────────── Renderer: optimize weather tint + lightning flash overlay to reduce allocations & state churn
                                                if (Renderer && Renderer.prototype && !Renderer.prototype.__weatherPostTintOptimizedV2) {
                                                    Renderer.prototype.__weatherPostTintOptimizedV2 = true;

                                                    const prev = Renderer.prototype.applyPostFX;

                                                    Renderer.prototype.applyPostFX = function (time, depth01, reducedMotion) {
                                                        // Respect postFxMode like original wrapper
                                                        const gs = (window.GAME_SETTINGS || {});
                                                        let mode = (typeof gs.__postFxModeEffective === 'number') ? gs.__postFxModeEffective : Number(gs.postFxMode);
                                                        if (!Number.isFinite(mode)) mode = 2;

                                                        const fx = window.TU_WEATHER_FX;
                                                        let a = 0, lightning = 0, r = 0, g = 0, b = 0, comp = 'source-over';

                                                        if (fx) {
                                                            a = Number(fx.postA) || 0;
                                                            lightning = Number(fx.lightning) || 0;
                                                            r = (fx.postR | 0) & 255;
                                                            g = (fx.postG | 0) & 255;
                                                            b = (fx.postB | 0) & 255;
                                                            comp = fx.postMode || 'source-over';
                                                        }

                                                        // Temporarily disable the older weather wrapper (so we don't double-apply)
                                                        let restoreA = null, restoreL = null;
                                                        if (fx && (a > 0.001 || lightning > 0.001)) {
                                                            restoreA = fx.postA;
                                                            restoreL = fx.lightning;
                                                            fx.postA = 0;
                                                            fx.lightning = 0;
                                                        }

                                                        // Run original postFX pipeline
                                                        if (prev) prev.call(this, time, depth01, reducedMotion);

                                                        // Restore fx params for the rest of the game
                                                        if (fx && restoreA !== null) {
                                                            fx.postA = restoreA;
                                                            fx.lightning = restoreL;
                                                        }

                                                        // If postFx is off, keep behavior consistent (no extra tint)
                                                        if (mode <= 0) return;

                                                        if (a <= 0.001 && lightning <= 0.001) return;

                                                        const ctx = this.ctx;
                                                        const canvas = this.canvas;
                                                        if (!ctx || !canvas) return;

                                                        const wPx = canvas.width | 0;
                                                        const hPx = canvas.height | 0;

                                                        // Cache to avoid per-frame string/gradient allocations
                                                        const cache = this._weatherPostCache || (this._weatherPostCache = {});
                                                        if (cache.w !== wPx || cache.h !== hPx) {
                                                            cache.w = wPx; cache.h = hPx;

                                                            // lightning radial gradient (alpha handled via globalAlpha)
                                                            const cx = wPx * 0.5;
                                                            const cy = hPx * 0.45;
                                                            const r0 = Math.min(wPx, hPx) * 0.06;
                                                            const r1 = Math.max(wPx, hPx) * 0.95;
                                                            const lg = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
                                                            lg.addColorStop(0, 'rgba(255,255,255,1)');
                                                            lg.addColorStop(1, 'rgba(255,255,255,0)');
                                                            cache.lg = lg;
                                                        }

                                                        // tint color string cache
                                                        if (cache.r !== r || cache.g !== g || cache.b !== b) {
                                                            cache.r = r; cache.g = g; cache.b = b;
                                                            cache.tintRGB = `rgb(${r},${g},${b})`;
                                                        }

                                                        ctx.save();
                                                        ctx.setTransform(1, 0, 0, 1, 0, 0);

                                                        // 1) Color tint overlay (use globalAlpha + rgb() to avoid rgba() string churn)
                                                        if (a > 0.001) {
                                                            ctx.globalCompositeOperation = comp;
                                                            ctx.globalAlpha = a;
                                                            ctx.fillStyle = cache.tintRGB || 'rgb(0,0,0)';
                                                            ctx.fillRect(0, 0, wPx, hPx);
                                                        }

                                                        // 2) Lightning flash (screen + cached gradient)
                                                        if (lightning > 0.001) {
                                                            const f = Math.min(1, Math.max(0, lightning));

                                                            ctx.globalCompositeOperation = 'screen';

                                                            // Fullscreen flash
                                                            ctx.globalAlpha = 0.10 + 0.34 * f;
                                                            ctx.fillStyle = 'rgb(210,230,255)';
                                                            ctx.fillRect(0, 0, wPx, hPx);

                                                            // Radial highlight
                                                            if (cache.lg) {
                                                                ctx.globalAlpha = 0.18 * f;
                                                                ctx.fillStyle = cache.lg;
                                                                ctx.fillRect(0, 0, wPx, hPx);
                                                            }
                                                        }

                                                        // Reset
                                                        ctx.globalAlpha = 1;
                                                        ctx.globalCompositeOperation = 'source-over';
                                                        try { ctx.imageSmoothingEnabled = false; } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                        ctx.restore();
                                                    };
                                                }

                                                // ───────────────────────── Game.render: draw weather overlay after main render/postFX (keeps rain cheap, avoids DOM particles)
                                                if (Game && Game.prototype && !Game.prototype.__weatherCanvasFxRenderInstalled) {
                                                    Game.prototype.__weatherCanvasFxRenderInstalled = true;

                                                    const _oldRender = Game.prototype.render;

                                                    Game.prototype.render = function () {
                                                        _oldRender.call(this);

                                                        // Lazy init overlay
                                                        if (!this._weatherCanvasFx) {
                                                            try {
                                                                const c = ensureWeatherCanvas();
                                                                this._weatherCanvasFx = new TU.WeatherCanvasFX(c);
                                                            } catch (_) {
                                                                this._weatherCanvasFx = null;
                                                            }
                                                        }

                                                        if (!this._weatherCanvasFx) return;

                                                        // Render overlay
                                                        try {
                                                            this._weatherCanvasFx.render(this.weather, this.renderer);

                                                            try {
                                                                const __c = this._weatherCanvasFx && this._weatherCanvasFx.canvas;
                                                                const __r = this.renderer;
                                                                if (__c && __r && __r.ctx) __r.ctx.drawImage(__c, 0, 0, __r.w, __r.h);
                                                            } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                        } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    };
                                                }
                                            }
                                        }); try { __p && __p.apply && __p.apply(); } catch (e) { console.warn('[TU merge] patch apply failed', __p && __p.id, e); }
                                    })();
                                })();



// --- Patch block 10 (from line ~18817) ---
(() => {
                                    const TU = window.TU || {};
                                    (function () {
                                        const __p = ({
                                            id: 'tu_experience_optimizations_v3',
                                            order: 70,
                                            description: "体验优化（v3）",
                                            apply: () => {
                                                const TU = window.TU || {};
                                                const Game = TU.Game;
                                                const InputManager = TU.InputManager;
                                                const AudioManager = TU.AudioManager;

                                                // ───────────────────────── 1) Dispatch tu:gameReady after init completes ─────────────────────────
                                                if (Game && Game.prototype && !Game.prototype.__tuGameReadyEvent) {
                                                    Game.prototype.__tuGameReadyEvent = true;
                                                    const _init = Game.prototype.init;
                                                    if (typeof _init === 'function') {
                                                        Game.prototype.init = async function (...args) {
                                                            const r = await _init.apply(this, args);
                                                            try {
                                                                document.dispatchEvent(new CustomEvent('tu:gameReady', { detail: { game: this } }));
                                                            } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                            return r;
                                                        };
                                                    }
                                                }

                                                // ───────────────────────── 2) Input safety + mouse wheel hotbar (desktop QoL) ─────────────────────────
                                                if (InputManager && InputManager.prototype && !InputManager.prototype.__tuInputSafety) {
                                                    InputManager.prototype.__tuInputSafety = true;
                                                    const _bind = InputManager.prototype.bind;

                                                    InputManager.prototype.bind = function (...args) {
                                                        if (typeof _bind === 'function') _bind.apply(this, args);

                                                        if (this.__tuExtraBound) return;
                                                        this.__tuExtraBound = true;

                                                        const game = this.game;

                                                        const resetKeys = () => {
                                                            if (!game || !game.input) return;
                                                            game.input.left = false;
                                                            game.input.right = false;
                                                            game.input.jump = false;
                                                            game.input.sprint = false;
                                                        };
                                                        const resetMouseButtons = () => {
                                                            if (!game || !game.input) return;
                                                            game.input.mouseLeft = false;
                                                            game.input.mouseRight = false;
                                                        };
                                                        const resetAll = () => { resetKeys(); resetMouseButtons(); };

                                                        // Window blur/tab switch: avoid “stuck key/button”
                                                        window.addEventListener('blur', resetAll, { passive: true });
                                                        document.addEventListener('visibilitychange', () => { if (document.hidden) resetAll(); }, { passive: true });

                                                        // Mouse leaves canvas: clear mouse buttons to avoid “stuck mining/placing”
                                                        if (game && game.canvas) {
                                                            game.canvas.addEventListener('mouseleave', resetMouseButtons, { passive: true });
                                                        }
                                                        // Mouse up anywhere: clear buttons even if released outside canvas
                                                        window.addEventListener('mouseup', resetMouseButtons, { passive: true });

                                                        // Mouse wheel: switch hotbar slot (1..9)
                                                        const onWheel = (e) => {
                                                            if (e.ctrlKey) return; // allow browser zoom / trackpad pinch
                                                            const g = game || window.__GAME_INSTANCE__;
                                                            if (!g || !g.ui || !g.player) return;

                                                            // If UI modal open, do nothing
                                                            const modal = (g.inventoryUI && g.inventoryUI.isOpen) ||
                                                                (g.crafting && g.crafting.isOpen) ||
                                                                g.paused || g._inputBlocked;
                                                            if (modal) return;

                                                            const dx = Number(e.deltaX) || 0;
                                                            const dy = Number(e.deltaY) || 0;
                                                            const delta = (Math.abs(dy) >= Math.abs(dx)) ? dy : dx;

                                                            // Ignore tiny noise
                                                            if (!delta || Math.abs(delta) < 1) return;

                                                            e.preventDefault();

                                                            const dir = delta > 0 ? 1 : -1;
                                                            const size = 9;

                                                            const cur = (Number.isFinite(g.player.selectedSlot) ? g.player.selectedSlot : 0) | 0;
                                                            const next = (cur + dir + size) % size;
                                                            try { g.ui.selectSlot(next); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                        };

                                                        if (game && game.canvas && !game.canvas.__tuWheelBound) {
                                                            game.canvas.__tuWheelBound = true;
                                                            game.canvas.addEventListener('wheel', onWheel, { passive: false });
                                                        }
                                                    };
                                                }

                                                // ───────────────────────── 3) Low-power CSS: reduce expensive UI effects ─────────────────────────
                                                const ensureLowPowerCSS = () => {
                                                    if (document.getElementById('tu-low-power-css')) return;
                                                    const style = document.createElement('style');
                                                    style.id = 'tu-low-power-css';
                                                    style.textContent = `
            /* Low power mode: reduce expensive backdrop-filter / shadows / animations */
            html.low-power *, html.low-power *::before, html.low-power *::after {
              backdrop-filter: none !important;
              -webkit-backdrop-filter: none !important;
              box-shadow: none !important;
              text-shadow: none !important;
            }
            html.low-power .shimmer,
            html.low-power .pulse,
            html.low-power .sparkle,
            html.low-power .floating,
            html.low-power .glow {
              animation: none !important;
            }
            html.low-power #ambient-particles {
              opacity: 0.5 !important;
              filter: none !important;
            }
          `;
                                                    document.head.appendChild(style);
                                                };

                                                if (Game && Game.prototype && !Game.prototype.__tuLowPowerCssHook) {
                                                    Game.prototype.__tuLowPowerCssHook = true;
                                                    ensureLowPowerCSS();

                                                    const _setQuality = Game.prototype._setQuality;
                                                    if (typeof _setQuality === 'function') {
                                                        Game.prototype._setQuality = function (level) {
                                                            const r = _setQuality.call(this, level);
                                                            try {
                                                                document.documentElement.classList.toggle('low-power', level === 'low');
                                                            } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                            return r;
                                                        };
                                                    }
                                                }

                                                // ───────────────────────── 4) Weather ambience audio: enable flag fix + suspend on hidden ─────────────────────────
                                                if (AudioManager && AudioManager.prototype && !AudioManager.prototype.__tuAudioVisPatch) {
                                                    AudioManager.prototype.__tuAudioVisPatch = true;

                                                    // Fix: updateWeatherAmbience uses this.enabled, but base AudioManager doesn't define it
                                                    if (typeof AudioManager.prototype.updateWeatherAmbience === 'function') {
                                                        const _ua = AudioManager.prototype.updateWeatherAmbience;
                                                        AudioManager.prototype.updateWeatherAmbience = function (dtMs, weather) {
                                                            if (typeof this.enabled === 'undefined') this.enabled = true;
                                                            return _ua.call(this, dtMs, weather);
                                                        };
                                                    }

                                                    // Battery saver: suspend audio context when hidden
                                                    const suspendAudio = () => {
                                                        const g = window.__GAME_INSTANCE__;
                                                        const audio = g && g.audio;
                                                        const ctx = audio && audio.ctx;
                                                        if (!ctx) return;
                                                        try { if (ctx.state === 'running') ctx.suspend().catch(() => { }); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    };
                                                    const resumeAudio = () => {
                                                        const g = window.__GAME_INSTANCE__;
                                                        const audio = g && g.audio;
                                                        const ctx = audio && audio.ctx;
                                                        if (!ctx) return;
                                                        try { if (ctx.state === 'suspended') ctx.resume().catch(() => { }); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    };

                                                    document.addEventListener('visibilitychange', () => {
                                                        if (document.hidden) suspendAudio();
                                                        else resumeAudio();
                                                    }, { passive: true });

                                                    // pagehide: always suspend (best-effort)
                                                    window.addEventListener('pagehide', suspendAudio, { passive: true });
                                                }
                                            }
                                        }); try { __p && __p.apply && __p.apply(); } catch (e) { console.warn('[TU merge] patch apply failed', __p && __p.id, e); }
                                    })();
                                })();



// --- Patch block 11 (from line ~19008) ---
(() => {
                                    const TU = window.TU || {};
                                    (function () {
                                        const __p = ({
                                            id: 'v9_biomes_mines_dynamic_water_pumps_clouds_reverb',
                                            order: 80,
                                            description: "v9 生物群系/矿洞/动态水泵/云层/混响",
                                            apply: () => {
                                                'use strict';
                                                const TU = window.TU || (window.TU = {});
                                                const CFG = (typeof CONFIG !== 'undefined') ? CONFIG : (TU.CONFIG || { TILE_SIZE: 16 });
                                                const BLOCK = (typeof window.BLOCK !== 'undefined') ? window.BLOCK : (TU.BLOCK || {});
                                                const BD = (typeof window.BLOCK_DATA !== 'undefined') ? window.BLOCK_DATA : (TU.BLOCK_DATA || {});
                                                const SOLID = (typeof window.BLOCK_SOLID !== 'undefined') ? window.BLOCK_SOLID : (TU.BLOCK_SOLID || new Uint8Array(256));
                                                const LIQ = (typeof window.BLOCK_LIQUID !== 'undefined') ? window.BLOCK_LIQUID : (TU.BLOCK_LIQUID || new Uint8Array(256));
                                                const TRANSP = (typeof window.BLOCK_TRANSPARENT !== 'undefined') ? window.BLOCK_TRANSPARENT : (TU.BLOCK_TRANSPARENT || new Uint8Array(256));
                                                const WALK = (typeof window.BLOCK_WALKABLE !== 'undefined') ? window.BLOCK_WALKABLE : (TU.BLOCK_WALKABLE || new Uint8Array(256));
                                                const BL = (typeof window.BLOCK_LIGHT !== 'undefined') ? window.BLOCK_LIGHT : null;
                                                const BH = (typeof window.BLOCK_HARDNESS !== 'undefined') ? window.BLOCK_HARDNESS : null;
                                                const BC = (typeof window.BLOCK_COLOR !== 'undefined') ? window.BLOCK_COLOR : null;
                                                const SD = (typeof window.SUN_DECAY !== 'undefined') ? window.SUN_DECAY : null;

                                                const Game = (typeof window.Game !== 'undefined') ? window.Game : (TU.Game || null);
                                                const Renderer = TU.Renderer || window.Renderer || null;
                                                const AudioManager = TU.AudioManager || window.AudioManager || null;
                                                const WorldGenerator = TU.WorldGenerator || window.WorldGenerator || null;

                                                // ─────────────────────────────────────────────────────────────
                                                // 0) Biome utilities (3 bands: forest/desert/snow)
                                                // ─────────────────────────────────────────────────────────────
                                                const Biomes = TU.Biomes || (TU.Biomes = {});
                                                Biomes.bandAt = function (worldW, x) {
                                                    const t = worldW > 0 ? (x / worldW) : 0.5;
                                                    if (t < 0.34) return 'forest';
                                                    if (t < 0.68) return 'desert';
                                                    return 'snow';
                                                };

                                                // ─────────────────────────────────────────────────────────────
                                                // 1) Add Pump + Pressure Plate blocks (logic compatible)
                                                // ─────────────────────────────────────────────────────────────
                                                const IDS = TU.LOGIC_BLOCKS || (TU.LOGIC_BLOCKS = {});
                                                function allocId(start) {
                                                    try {
                                                        const used = new Set();
                                                        if (BLOCK && typeof BLOCK === 'object') {
                                                            for (const k in BLOCK) used.add(BLOCK[k] | 0);
                                                        }
                                                        for (let id = start; id < 255; id++) {
                                                            if (BD[id] || used.has(id)) continue;
                                                            return id;
                                                        }
                                                    } catch { }
                                                    return start;
                                                }

                                                if (!IDS.PUMP_IN) IDS.PUMP_IN = allocId(206);
                                                if (!IDS.PUMP_OUT) IDS.PUMP_OUT = allocId((IDS.PUMP_IN | 0) + 1);
                                                if (!IDS.PLATE_OFF) IDS.PLATE_OFF = allocId((IDS.PUMP_OUT | 0) + 1);
                                                if (!IDS.PLATE_ON) IDS.PLATE_ON = allocId((IDS.PLATE_OFF | 0) + 1);

                                                function addBlock(id, def) {
                                                    try { BD[id] = def; } catch { }
                                                    try { SOLID[id] = def.solid ? 1 : 0; } catch { }
                                                    try { TRANSP[id] = def.transparent ? 1 : 0; } catch { }
                                                    try { LIQ[id] = def.liquid ? 1 : 0; } catch { }
                                                    try { if (BL) BL[id] = def.light ? (def.light | 0) : 0; } catch { }
                                                    try { if (BH) BH[id] = def.hardness ? +def.hardness : 0; } catch { }
                                                    try { if (BC) BC[id] = def.color; } catch { }
                                                    try { if (WALK) WALK[id] = def.solid ? 0 : 1; } catch { }
                                                    try {
                                                        if (SD) {
                                                            const AIR = (BLOCK && BLOCK.AIR !== undefined) ? BLOCK.AIR : 0;
                                                            let v = 0;
                                                            if (def.solid && !def.transparent) v = 3;
                                                            else if (def.transparent && id !== AIR) v = 1;
                                                            SD[id] = v;
                                                        }
                                                    } catch { }
                                                }

                                                try {
                                                    if (!BD[IDS.PUMP_IN]) {
                                                        addBlock(IDS.PUMP_IN, { name: '泵(入水口)', solid: true, transparent: false, liquid: false, light: 0, hardness: 1.2, color: '#3b3f46' });
                                                        addBlock(IDS.PUMP_OUT, { name: '泵(出水口)', solid: true, transparent: false, liquid: false, light: 0, hardness: 1.2, color: '#3b3f46' });
                                                        addBlock(IDS.PLATE_OFF, { name: '压力板', solid: false, transparent: true, liquid: false, light: 0, hardness: 0.3, color: '#a37c57' });
                                                        addBlock(IDS.PLATE_ON, { name: '压力板(触发)', solid: false, transparent: true, liquid: false, light: 0, hardness: 0.3, color: '#d6a77a' });
                                                    }
                                                } catch (e) { console.warn('pump/plate block register failed', e); }

                                                // Pixel art for pump/plate (optional)
                                                try {
                                                    if (typeof TextureGenerator !== 'undefined' && TextureGenerator.prototype && !TextureGenerator.prototype.__pumpPlatePixV1) {
                                                        TextureGenerator.prototype.__pumpPlatePixV1 = true;
                                                        const _old = TextureGenerator.prototype._drawPixelArt;
                                                        TextureGenerator.prototype._drawPixelArt = function (ctx, id, data) {
                                                            const s = (CFG && CFG.TILE_SIZE) ? CFG.TILE_SIZE : 16;
                                                            if (id === IDS.PUMP_IN || id === IDS.PUMP_OUT) {
                                                                ctx.fillStyle = '#2b2f36'; ctx.fillRect(0, 0, s, s);
                                                                ctx.fillStyle = '#4a4f59'; ctx.fillRect(2, 2, s - 4, s - 4);
                                                                ctx.fillStyle = '#0f1115'; ctx.fillRect(4, 4, s - 8, s - 8);
                                                                ctx.fillStyle = (id === IDS.PUMP_IN) ? '#42a5f5' : '#64dd17';
                                                                ctx.fillRect(6, 6, 4, 4);
                                                                ctx.fillStyle = '#cfd8dc';
                                                                ctx.fillRect(11, 5, 2, 7);
                                                                ctx.fillRect(5, 11, 7, 2);
                                                                return;
                                                            }
                                                            if (id === IDS.PLATE_OFF || id === IDS.PLATE_ON) {
                                                                ctx.fillStyle = '#00000000'; ctx.clearRect(0, 0, s, s);
                                                                ctx.fillStyle = (id === IDS.PLATE_ON) ? '#d6a77a' : '#a37c57';
                                                                ctx.fillRect(2, s - 4, s - 4, 2);
                                                                ctx.fillStyle = '#00000033';
                                                                ctx.fillRect(2, s - 3, s - 4, 1);
                                                                return;
                                                            }
                                                            return _old.call(this, ctx, id, data);
                                                        };
                                                    }
                                                } catch { }

                                                // ─────────────────────────────────────────────────────────────
                                                // 2) WorldGenerator: 3-biome bands + biome sky palette + temple styles + multi-layer mines
                                                // ─────────────────────────────────────────────────────────────
                                                function fillEnclosedWalls(tiles, walls, x0, y0, w, h, wallId) {
                                                    try {
                                                        const WW = tiles.length | 0;
                                                        const HH = (tiles[0] ? tiles[0].length : 0) | 0;
                                                        if (!WW || !HH) return;

                                                        const x1 = Math.min(WW - 1, x0 + w - 1);
                                                        const y1 = Math.min(HH - 1, y0 + h - 1);
                                                        x0 = Math.max(0, x0); y0 = Math.max(0, y0);
                                                        if (x1 <= x0 || y1 <= y0) return;

                                                        const bw = (x1 - x0 + 1) | 0;
                                                        const bh = (y1 - y0 + 1) | 0;
                                                        const mark = new Uint8Array(bw * bh);

                                                        const qx = [];
                                                        const qy = [];
                                                        const push = (xx, yy) => {
                                                            const ix = xx - x0, iy = yy - y0;
                                                            const k = ix + iy * bw;
                                                            if (mark[k]) return;
                                                            if (tiles[xx][yy] !== BLOCK.AIR) return;
                                                            mark[k] = 1;
                                                            qx.push(xx); qy.push(yy);
                                                        };

                                                        // Seed from boundary: "outside air"
                                                        for (let x = x0; x <= x1; x++) { push(x, y0); push(x, y1); }
                                                        for (let y = y0; y <= y1; y++) { push(x0, y); push(x1, y); }

                                                        while (qx.length) {
                                                            const xx = qx.pop();
                                                            const yy = qy.pop();
                                                            if (xx > x0) push(xx - 1, yy);
                                                            if (xx < x1) push(xx + 1, yy);
                                                            if (yy > y0) push(xx, yy - 1);
                                                            if (yy < y1) push(xx, yy + 1);
                                                        }

                                                        // Fill enclosed air that is NOT connected to outside air
                                                        for (let yy = y0; yy <= y1; yy++) {
                                                            for (let xx = x0; xx <= x1; xx++) {
                                                                if (tiles[xx][yy] !== BLOCK.AIR) continue;
                                                                const ix = xx - x0, iy = yy - y0;
                                                                const k = ix + iy * bw;
                                                                if (!mark[k]) walls[xx][yy] = wallId & 255;
                                                            }
                                                        }
                                                    } catch { }
                                                }

                                                if (WorldGenerator && WorldGenerator.prototype) {
                                                    // 2.1 Biome: override to 3 bands, with slightly wavy borders
                                                    WorldGenerator.prototype._biome = function (x) {
                                                        const w = this.w | 0;
                                                        let t = w > 0 ? x / w : 0.5;
                                                        // Wavy boundaries (stable per seed) – keeps bands readable but not "cut by knife"
                                                        let n = 0;
                                                        try { n = this.biomeNoise ? this.biomeNoise.fbm(x * 0.006, 0, 2) : 0; } catch { }
                                                        t += n * 0.03;
                                                        if (t < 0.34) return 'forest';
                                                        if (t < 0.68) return 'desert';
                                                        return 'snow';
                                                    };

                                                    // 2.2 Biome-specific surface & subsurface blocks
                                                    WorldGenerator.prototype._getSurfaceBlock = function (biome) {
                                                        if (biome === 'snow') return BLOCK.SNOW_GRASS;
                                                        if (biome === 'desert') return BLOCK.SAND;
                                                        return BLOCK.GRASS;
                                                    };
                                                    WorldGenerator.prototype._getSubSurfaceBlock = function (biome) {
                                                        if (biome === 'snow') return Math.random() > 0.78 ? BLOCK.ICE : BLOCK.SNOW;
                                                        if (biome === 'desert') return Math.random() > 0.68 ? BLOCK.SANDSTONE : BLOCK.SAND;
                                                        return BLOCK.DIRT;
                                                    };

                                                    // 2.3 Biome-tinted underground composition (keeps original noise but nudges materials)
                                                    const _oldUG = WorldGenerator.prototype._getUndergroundBlock;
                                                    WorldGenerator.prototype._getUndergroundBlock = function (x, y, layer) {
                                                        const biome = this._biome(x);
                                                        const base = _oldUG ? _oldUG.call(this, x, y, layer) : BLOCK.STONE;
                                                        if (biome === 'desert') {
                                                            if (layer === 'upper') return (Math.random() > 0.65) ? BLOCK.SANDSTONE : (Math.random() > 0.8 ? BLOCK.LIMESTONE : base);
                                                            if (layer === 'middle') return (Math.random() > 0.55) ? BLOCK.SANDSTONE : (Math.random() > 0.75 ? BLOCK.GRANITE : base);
                                                            return (Math.random() > 0.6) ? BLOCK.BASALT : base;
                                                        }
                                                        if (biome === 'snow') {
                                                            if (layer === 'upper') return (Math.random() > 0.82) ? BLOCK.ICE : base;
                                                            if (layer === 'middle') return (Math.random() > 0.7) ? BLOCK.GRANITE : (Math.random() > 0.86 ? BLOCK.ICE : base);
                                                            return (Math.random() > 0.78) ? BLOCK.OBSIDIAN : base;
                                                        }
                                                        return base;
                                                    };

                                                    // 2.4 Temple styles by depth (brick / marble / granite / hell)
                                                    WorldGenerator.prototype._placeTemple = function (tiles, walls, x, y) {
                                                        const w = 14 + ((Math.random() * 10) | 0);
                                                        const h = 9 + ((Math.random() * 6) | 0);

                                                        const WW = this.w | 0, HH = this.h | 0;
                                                        const depth01 = HH > 0 ? (y / HH) : 0.6;
                                                        const biome = this._biome(x);

                                                        let shell = BLOCK.BRICK;
                                                        let accent = BLOCK.COBBLESTONE;
                                                        let wallId = 2;

                                                        if (depth01 < 0.58) {
                                                            shell = (biome === 'desert') ? BLOCK.SANDSTONE : (Math.random() > 0.5 ? BLOCK.BRICK : BLOCK.COBBLESTONE);
                                                            accent = BLOCK.PLANKS;
                                                            wallId = 1;
                                                        } else if (depth01 < 0.78) {
                                                            shell = BLOCK.MARBLE;
                                                            accent = (biome === 'desert') ? BLOCK.SANDSTONE : BLOCK.BRICK;
                                                            wallId = 2;
                                                        } else if (depth01 < 0.90) {
                                                            shell = BLOCK.GRANITE;
                                                            accent = BLOCK.SLATE;
                                                            wallId = 2;
                                                        } else {
                                                            shell = BLOCK.OBSIDIAN;
                                                            accent = BLOCK.BASALT;
                                                            wallId = 3;
                                                        }

                                                        const tlx = x, tly = y;
                                                        for (let dx = 0; dx < w; dx++) {
                                                            for (let dy = 0; dy < h; dy++) {
                                                                const tx = tlx + dx, ty = tly + dy;
                                                                if (tx < 1 || tx >= WW - 1 || ty < 1 || ty >= HH - 1) continue;

                                                                const border = (dx === 0 || dx === w - 1 || dy === 0 || dy === h - 1);
                                                                const pillar = ((dx === 3 || dx === w - 4) && dy > 1 && dy < h - 2);
                                                                const cornice = (dy === 1 && (dx % 3 === 0));
                                                                if (border || pillar) tiles[tx][ty] = shell;
                                                                else if (cornice && Math.random() > 0.4) tiles[tx][ty] = accent;
                                                                else { tiles[tx][ty] = BLOCK.AIR; walls[tx][ty] = wallId; }
                                                            }
                                                        }

                                                        // Inner details by style
                                                        const cx = tlx + (w >> 1);
                                                        const cy = tly + h - 2;

                                                        if (cx > 1 && cx < WW - 1 && cy > 1 && cy < HH - 1) {
                                                            tiles[cx][cy] = BLOCK.TREASURE_CHEST;
                                                            if (tly + 1 < HH) tiles[cx][tly + 1] = BLOCK.LANTERN;

                                                            // ornaments
                                                            const gem = (depth01 < 0.78) ? BLOCK.CRYSTAL : (depth01 < 0.90 ? BLOCK.AMETHYST : BLOCK.OBSIDIAN);
                                                            for (let i = 0; i < 6; i++) {
                                                                const ox = cx + ((i % 3) - 1) * 2;
                                                                const oy = cy - 1 - ((i / 3) | 0);
                                                                if (ox > 1 && ox < WW - 1 && oy > 1 && oy < HH - 1 && tiles[ox][oy] === BLOCK.AIR) tiles[ox][oy] = gem;
                                                            }
                                                        }

                                                        // Auto-fill background walls in enclosed interior (for "indoor" checks)
                                                        fillEnclosedWalls(tiles, walls, tlx, tly, w, h, wallId);

                                                        // Light cobwebs near ceiling (only shallow styles)
                                                        if (depth01 < 0.85) {
                                                            const webN = 3 + ((Math.random() * 5) | 0);
                                                            for (let i = 0; i < webN; i++) {
                                                                const wx = tlx + 1 + ((Math.random() * (w - 2)) | 0);
                                                                const wy = tly + 1 + ((Math.random() * 3) | 0);
                                                                if (wx > 0 && wx < WW && wy > 0 && wy < HH && tiles[wx][wy] === BLOCK.AIR) tiles[wx][wy] = BLOCK.SPIDER_WEB;
                                                            }
                                                        }
                                                    };

                                                    // 2.5 Multi-layer mines (connected tunnels, rooms, shafts)
                                                    WorldGenerator.prototype._generateMultiLayerMines = function (tiles, walls) {
                                                        const WW = this.w | 0, HH = this.h | 0;
                                                        const levels = 3 + ((Math.random() * 2) | 0); // 3-4
                                                        const y0 = (HH * 0.42) | 0;
                                                        const yStep = (HH * 0.10) | 0;

                                                        const carve = (x, y, r, wallId) => {
                                                            for (let dx = -r; dx <= r; dx++) {
                                                                for (let dy = -r; dy <= r; dy++) {
                                                                    if ((dx * dx + dy * dy) > (r * r + 0.4)) continue;
                                                                    const xx = x + dx, yy = y + dy;
                                                                    if (xx < 2 || xx >= WW - 2 || yy < 2 || yy >= HH - 2) continue;
                                                                    tiles[xx][yy] = BLOCK.AIR;
                                                                    walls[xx][yy] = wallId & 255;
                                                                }
                                                            }
                                                        };

                                                        const placeSupport = (x, y, wallId) => {
                                                            // 3-high tunnel supports: |-| with occasional torch
                                                            for (let dy = -1; dy <= 1; dy++) {
                                                                const yy = y + dy;
                                                                if (yy < 2 || yy >= HH - 2) continue;
                                                                if (x - 1 > 1) tiles[x - 1][yy] = BLOCK.PLANKS;
                                                                if (x + 1 < WW - 2) tiles[x + 1][yy] = BLOCK.PLANKS;
                                                            }
                                                            if (y - 2 > 1) tiles[x][y - 2] = BLOCK.PLANKS;
                                                            if (Math.random() > 0.6 && x - 2 > 1 && y > 2) tiles[x - 2][y] = BLOCK.TORCH;
                                                            // make interior count as "indoors"
                                                            if (walls[x][y] === 0) walls[x][y] = wallId & 255;
                                                        };

                                                        const placeRoom = (rx, ry, wallId) => {
                                                            const rw = 9 + ((Math.random() * 6) | 0);
                                                            const rh = 6 + ((Math.random() * 4) | 0);
                                                            const tlx = rx - (rw >> 1);
                                                            const tly = ry - (rh >> 1);
                                                            if (tlx < 3 || tly < 3 || tlx + rw >= WW - 3 || tly + rh >= HH - 3) return;
                                                            for (let dx = 0; dx < rw; dx++) {
                                                                for (let dy = 0; dy < rh; dy++) {
                                                                    const x = tlx + dx, y = tly + dy;
                                                                    const border = (dx === 0 || dx === rw - 1 || dy === 0 || dy === rh - 1);
                                                                    if (border) tiles[x][y] = (Math.random() > 0.5) ? BLOCK.PLANKS : BLOCK.COBBLESTONE;
                                                                    else { tiles[x][y] = BLOCK.AIR; walls[x][y] = wallId & 255; }
                                                                }
                                                            }
                                                            fillEnclosedWalls(tiles, walls, tlx, tly, rw, rh, wallId);
                                                            // Decor: lantern + chest by depth
                                                            if (rx > 2 && ry > 2 && rx < WW - 2 && ry < HH - 2) {
                                                                tiles[rx][tly + 1] = BLOCK.LANTERN;
                                                                if (Math.random() > 0.45) tiles[tlx + rw - 2][tly + rh - 2] = BLOCK.TREASURE_CHEST;
                                                            }
                                                        };

                                                        // Build each level as a wiggly horizontal backbone
                                                        const wallId = 1;
                                                        for (let lv = 0; lv < levels; lv++) {
                                                            let y = y0 + lv * yStep + ((Math.random() * 10) | 0) - 5;
                                                            y = Math.max((HH * 0.34) | 0, Math.min((HH * 0.86) | 0, y));

                                                            let x = 20 + ((Math.random() * 20) | 0);
                                                            const xEnd = WW - 20 - ((Math.random() * 20) | 0);

                                                            let seg = 0;
                                                            while (x < xEnd) {
                                                                // carve tunnel
                                                                carve(x, y, 1, wallId);
                                                                carve(x, y - 1, 1, wallId);
                                                                carve(x, y + 1, 1, wallId);

                                                                // gentle vertical drift
                                                                if ((seg % 7) === 0) {
                                                                    const drift = (Math.random() < 0.5 ? -1 : 1);
                                                                    const ny = y + drift;
                                                                    if (ny > (HH * 0.30) && ny < (HH * 0.88)) y = ny;
                                                                }

                                                                // supports
                                                                if ((seg % 10) === 0) placeSupport(x, y, wallId);

                                                                // rooms
                                                                if ((seg % 38) === 0 && Math.random() > 0.35) placeRoom(x + 6, y, wallId);

                                                                x++;
                                                                seg++;
                                                            }
                                                        }

                                                        // Connect levels with shafts (vertical connectors)
                                                        const shaftN = 4 + ((Math.random() * 5) | 0);
                                                        for (let i = 0; i < shaftN; i++) {
                                                            const sx = 30 + ((Math.random() * (WW - 60)) | 0);
                                                            const top = y0 + ((Math.random() * 10) | 0);
                                                            const bot = y0 + (levels - 1) * yStep + ((Math.random() * 10) | 0);
                                                            const yA = Math.min(top, bot), yB = Math.max(top, bot);
                                                            for (let y = yA; y <= yB; y++) {
                                                                carve(sx, y, 1, wallId);
                                                                // platforms every few tiles
                                                                if ((y % 8) === 0) {
                                                                    if (sx - 1 > 1) tiles[sx - 1][y] = BLOCK.PLANKS;
                                                                    if (sx + 1 < WW - 2) tiles[sx + 1][y] = BLOCK.PLANKS;
                                                                }
                                                                if ((y % 12) === 0 && Math.random() > 0.5) tiles[sx][y] = BLOCK.TORCH;
                                                            }
                                                        }
                                                    };

                                                    // 2.6 Hook mines into structure pass
                                                    if (!WorldGenerator.prototype.__mineV9Hooked) {
                                                        WorldGenerator.prototype.__mineV9Hooked = true;
                                                        const _oldStructures = WorldGenerator.prototype._structures;
                                                        WorldGenerator.prototype._structures = function (tiles, walls) {
                                                            if (_oldStructures) _oldStructures.call(this, tiles, walls);
                                                            try { this._generateMultiLayerMines(tiles, walls); } catch (e) { console.warn('mine gen failed', e); }
                                                        };
                                                    }

                                                    // 2.7 Extend StructureLibrary with mine pieces (pattern based, compatible with ruin_shrine descriptor)
                                                    try {
                                                        const lib = TU.Structures;
                                                        if (lib && !TU.__mineDescsAddedV9) {
                                                            TU.__mineDescsAddedV9 = true;
                                                            lib.ensureLoaded && lib.ensureLoaded();
                                                            const extra = [
                                                                {
                                                                    id: 'mine_room_small',
                                                                    tags: ['mine', 'room'],
                                                                    weight: 3,
                                                                    depth: [0.40, 0.82],
                                                                    anchor: [0.5, 0.5],
                                                                    placement: { mode: 'underground', minSolidRatio: 0.40, defaultWall: 1 },
                                                                    pattern: [
                                                                        "###########",
                                                                        "#.........#",
                                                                        "#..t...t..#",
                                                                        "#....C....#",
                                                                        "#.........#",
                                                                        "#..t...t..#",
                                                                        "###########"
                                                                    ],
                                                                    legend: {
                                                                        "#": { tile: "PLANKS", replace: "any" },
                                                                        ".": { tile: "AIR", wall: 1, replace: "any" },
                                                                        "t": { tile: "TORCH", replace: "any" },
                                                                        "C": { tile: "TREASURE_CHEST", replace: "any" }
                                                                    },
                                                                    connectors: [
                                                                        { x: 0, y: 3, dir: "left", len: 14, carve: true, wall: 1 },
                                                                        { x: 10, y: 3, dir: "right", len: 14, carve: true, wall: 1 },
                                                                        { x: 5, y: 6, dir: "down", len: 10, carve: true, wall: 1 }
                                                                    ]
                                                                },
                                                                {
                                                                    id: 'mine_junction',
                                                                    tags: ['mine', 'junction'],
                                                                    weight: 2,
                                                                    depth: [0.45, 0.88],
                                                                    anchor: [0.5, 0.5],
                                                                    placement: { mode: 'underground', minSolidRatio: 0.40, defaultWall: 1 },
                                                                    pattern: [
                                                                        "#####",
                                                                        "#...#",
                                                                        "#...#",
                                                                        "#...#",
                                                                        "#####"
                                                                    ],
                                                                    legend: {
                                                                        "#": { tile: "COBBLESTONE", replace: "any" },
                                                                        ".": { tile: "AIR", wall: 1, replace: "any" }
                                                                    },
                                                                    connectors: [
                                                                        { x: 0, y: 2, dir: "left", len: 18, carve: true, wall: 1 },
                                                                        { x: 4, y: 2, dir: "right", len: 18, carve: true, wall: 1 },
                                                                        { x: 2, y: 0, dir: "up", len: 10, carve: true, wall: 1 },
                                                                        { x: 2, y: 4, dir: "down", len: 10, carve: true, wall: 1 }
                                                                    ]
                                                                }
                                                            ];
                                                            lib.loadFromArray && lib.loadFromArray(extra, { replace: false });
                                                        }
                                                    } catch { }
                                                }

                                                // ─────────────────────────────────────────────────────────────
                                                // 3) Treasure chest: depth-based loot table (on break)
                                                // ─────────────────────────────────────────────────────────────
                                                if (Game && Game.prototype && !Game.prototype.__chestLootV9) {
                                                    Game.prototype.__chestLootV9 = true;

                                                    Game.prototype._rollChestLoot = function (depth01) {
                                                        const d = Math.max(0, Math.min(1, +depth01 || 0));
                                                        const picks = [];
                                                        const add = (id, cMin, cMax, chance = 1) => {
                                                            if (Math.random() > chance) return;
                                                            const c = (cMin === cMax) ? cMin : (cMin + ((Math.random() * (cMax - cMin + 1)) | 0));
                                                            if (c > 0) picks.push([id, c]);
                                                        };

                                                        // Tier thresholds
                                                        if (d < 0.36) {
                                                            add(BLOCK.TORCH, 6, 14, 1);
                                                            add(BLOCK.WOOD, 10, 30, 0.85);
                                                            add(BLOCK.COPPER_ORE || BLOCK.STONE, 6, 18, 0.75);
                                                            add(BLOCK.IRON_ORE || BLOCK.STONE, 4, 12, 0.55);
                                                        } else if (d < 0.62) {
                                                            add(BLOCK.TORCH, 8, 18, 1);
                                                            add(BLOCK.IRON_ORE || BLOCK.STONE, 10, 24, 0.85);
                                                            add(BLOCK.SILVER_ORE || BLOCK.IRON_ORE || BLOCK.STONE, 6, 16, 0.6);
                                                            add(BLOCK.GOLD_ORE || BLOCK.SILVER_ORE || BLOCK.STONE, 3, 10, 0.45);
                                                            add(BLOCK.LIFE_CRYSTAL || BLOCK.CRYSTAL, 1, 1, 0.18);
                                                        } else if (d < 0.86) {
                                                            add(BLOCK.TORCH, 10, 20, 1);
                                                            add(BLOCK.GOLD_ORE || BLOCK.SILVER_ORE || BLOCK.STONE, 8, 22, 0.8);
                                                            add(BLOCK.DIAMOND_ORE || BLOCK.RUBY_ORE || BLOCK.CRYSTAL, 1, 3, 0.35);
                                                            add(BLOCK.MANA_CRYSTAL || BLOCK.AMETHYST || BLOCK.CRYSTAL, 1, 2, 0.25);
                                                            add(BLOCK.CRYSTAL, 2, 6, 0.55);
                                                        } else {
                                                            add(BLOCK.HELLSTONE || BLOCK.BASALT || BLOCK.STONE, 10, 26, 0.85);
                                                            add(BLOCK.OBSIDIAN || BLOCK.BASALT, 8, 20, 0.75);
                                                            add(BLOCK.DIAMOND_ORE || BLOCK.CRYSTAL, 2, 4, 0.35);
                                                            add(BLOCK.LAVA || BLOCK.OBSIDIAN, 1, 1, 0.10);
                                                        }

                                                        // Small bonus: building supplies
                                                        add(BLOCK.PLANKS || BLOCK.WOOD, 6, 16, 0.45);
                                                        add(BLOCK.LANTERN, 1, 1, 0.15);

                                                        // De-dup (merge same ids)
                                                        const m = new Map();
                                                        for (const [id, c] of picks) m.set(id, (m.get(id) || 0) + c);
                                                        return Array.from(m.entries());
                                                    };

                                                    Game.prototype._spawnTreasureChestLoot = function (tileX, tileY, px, py) {
                                                        try {
                                                            const ts = CFG.TILE_SIZE || 16;
                                                            const depth01 = (this.world && this.world.h) ? (tileY / this.world.h) : 0.5;
                                                            const drops = this._rollChestLoot(depth01);

                                                            // Drop the chest itself
                                                            this.droppedItems && this.droppedItems.spawn(px, py, BLOCK.TREASURE_CHEST, 1);

                                                            // Scatter loot a bit so pickups feel good
                                                            for (let i = 0; i < drops.length; i++) {
                                                                const [id, count] = drops[i];
                                                                const sx = px + ((Math.random() * 18) - 9);
                                                                const sy = py + ((Math.random() * 10) - 5);
                                                                this.droppedItems && this.droppedItems.spawn(sx, sy, id, count);
                                                            }

                                                            // Feedback
                                                            try { this.audio && this.audio.play('pickup'); } catch { }
                                                            try { this.particles && this.particles.emit(tileX * ts + 8, tileY * ts + 8, { color: '#ffd166', count: 18, speed: 3.5, up: true, glow: true }); } catch { }
                                                        } catch (e) {
                                                            // Fallback: at least drop chest block
                                                            try { this.droppedItems && this.droppedItems.spawn(px, py, BLOCK.TREASURE_CHEST, 1); } catch { }
                                                        }
                                                    };
                                                }

                                                // ─────────────────────────────────────────────────────────────
                                                // 4) Dynamic Water v2 + U-tube pressure: upgrade TileLogicEngine worker + idle fallback
                                                // ─────────────────────────────────────────────────────────────
                                                function buildTileLogicWorkerSourceV9() {
                                                    // Keep message protocol identical to v12, but improve fluid + add plate/pump awareness in logic scan.
                                                    // NOTE: This string is intentionally "plain JS" (no template interpolations).
                                                    return `/* TileLogic Worker v12+ (v9 fluids) */
      (() => {
        let W = 0, H = 0;
        let tiles = null;
        let water = null;
        let solid = null;

        let AIR = 0, WATER = 27;
        let IDS = null;

        const region = { x0: 0, y0: 0, x1: -1, y1: -1, set: false };
        let lastRegionKey = '';
        let perfLevel = 'high';
        const MAX = 8;

        const waterQ = [];
        let waterMark = null;
        const logicQ = [];
        let logicMark = null;

        function idx(x, y) { return x * H + y; }

        function inRegionIndex(i) {
          if (!region.set) return false;
          const x = (i / H) | 0;
          const y = i - x * H;
          return (x >= region.x0 && x <= region.x1 && y >= region.y0 && y <= region.y1);
        }

        function isWire(id)   { return id === IDS.WIRE_OFF || id === IDS.WIRE_ON; }
        function isSwitch(id) { return id === IDS.SWITCH_OFF || id === IDS.SWITCH_ON || id === IDS.PLATE_OFF || id === IDS.PLATE_ON; }
        function isSource(id) { return id === IDS.SWITCH_ON || id === IDS.PLATE_ON; }
        function isLamp(id)   { return id === IDS.LAMP_OFF || id === IDS.LAMP_ON; }
        function isPump(id)   { return id === IDS.PUMP_IN || id === IDS.PUMP_OUT; }
        function isConductor(id) { return isWire(id) || isSwitch(id) || isPump(id); }

        function canWaterEnterTile(id) { return id === AIR || id === WATER; }

        function scheduleWater(i) {
          if (!waterMark) return;
          if (!inRegionIndex(i)) return;
          if (waterMark[i]) return;
          waterMark[i] = 1;
          waterQ.push(i);
        }

        function scheduleWaterAround(x, y) {
          if (x < 0 || y < 0 || x >= W || y >= H) return;
          scheduleWater(idx(x, y));
          if (x > 0) scheduleWater(idx(x - 1, y));
          if (x + 1 < W) scheduleWater(idx(x + 1, y));
          if (y > 0) scheduleWater(idx(x, y - 1));
          if (y + 1 < H) scheduleWater(idx(x, y + 1));
        }

        function scheduleLogic(i) {
          if (!logicMark) return;
          if (!inRegionIndex(i)) return;
          if (logicMark[i]) return;
          logicMark[i] = 1;
          logicQ.push(i);
        }

        function scheduleLogicAround(x, y) {
          if (x < 0 || y < 0 || x >= W || y >= H) return;
          scheduleLogic(idx(x, y));
          if (x > 0) scheduleLogic(idx(x - 1, y));
          if (x + 1 < W) scheduleLogic(idx(x + 1, y));
          if (y > 0) scheduleLogic(idx(x, y - 1));
          if (y + 1 < H) scheduleLogic(idx(x, y + 1));
        }

        function setTile(i, newId, changes) {
          const old = tiles[i];
          if (old === newId) return false;
          tiles[i] = newId;
          changes.push(i, old, newId);
          const x = (i / H) | 0;
          const y = i - x * H;
          scheduleWaterAround(x, y);
          scheduleLogicAround(x, y);
          return true;
        }

        function ensureWaterTile(i, changes) {
          if (water[i] > 0) {
            if (tiles[i] !== WATER) setTile(i, WATER, changes);
          } else {
            if (tiles[i] === WATER) setTile(i, AIR, changes);
          }
        }

        // Dynamic water with smoothing + limited pressure-up (U-tube-ish)
        function waterTick(i, changes) {
          waterMark[i] = 0;
          if (!inRegionIndex(i)) return;

          let a = water[i] | 0;
          if (a <= 0) return;

          const tid = tiles[i];
          if (tid !== WATER && tid !== AIR) { water[i] = 0; return; }

          const x = (i / H) | 0;
          const y = i - x * H;

          // Snapshot neighbors (avoid directional bias)
          const down = (y + 1 < H) ? (i + 1) : -1;
          const up   = (y > 0) ? (i - 1) : -1;
          const left = (x > 0) ? (i - H) : -1;
          const right= (x + 1 < W) ? (i + H) : -1;

          // 1) Down flow (strong)
          if (down !== -1 && canWaterEnterTile(tiles[down])) {
            const b = water[down] | 0;
            const space = MAX - b;
            if (space > 0) {
              const mv = (a < space) ? a : space;
              water[i] = a - mv;
              water[down] = b + mv;
              a = water[i] | 0;

              ensureWaterTile(i, changes);
              ensureWaterTile(down, changes);

              scheduleWater(down);
              scheduleWater(i);
              scheduleWaterAround(x, y);
              scheduleWaterAround(x, y + 1);
            }
          }
          if (a <= 0) return;

          // 2) Horizontal smoothing (simultaneous-ish)
          let a0 = a;
          let mvL = 0, mvR = 0;

          if (left !== -1 && canWaterEnterTile(tiles[left])) {
            const b = water[left] | 0;
            const diff = a0 - b;
            if (diff > 1) {
              mvL = (diff / 3) | 0; // gentler than half, smoother
              if (mvL < 1) mvL = 1;
              const space = MAX - b;
              if (mvL > space) mvL = space;
            }
          }
          if (right !== -1 && canWaterEnterTile(tiles[right])) {
            const b = water[right] | 0;
            const diff = a0 - b;
            if (diff > 1) {
              mvR = (diff / 3) | 0;
              if (mvR < 1) mvR = 1;
              const space = MAX - b;
              if (mvR > space) mvR = space;
            }
          }

          // Cap total move to available water
          const tot = mvL + mvR;
          if (tot > a0) {
            // scale down proportionally
            mvL = ((mvL * a0) / tot) | 0;
            mvR = a0 - mvL;
          }

          if (mvL > 0 && left !== -1) {
            water[i] = (water[i] | 0) - mvL;
            water[left] = (water[left] | 0) + mvL;
            ensureWaterTile(i, changes);
            ensureWaterTile(left, changes);
            scheduleWater(left); scheduleWater(i);
          }
          if (mvR > 0 && right !== -1) {
            water[i] = (water[i] | 0) - mvR;
            water[right] = (water[right] | 0) + mvR;
            ensureWaterTile(i, changes);
            ensureWaterTile(right, changes);
            scheduleWater(right); scheduleWater(i);
          }

          a = water[i] | 0;
          if (a <= 0) return;

          // 3) Pressure-up (limited): if fully pressurized and blocked below, allow a tiny move upward
          if (up !== -1 && canWaterEnterTile(tiles[up])) {
            const ub = water[up] | 0;
            const belowBlocked = (down === -1) || !canWaterEnterTile(tiles[down]) || (water[down] | 0) >= MAX;
            if (belowBlocked && a >= MAX && ub + 1 < a && ub < MAX) {
              water[i] = (water[i] | 0) - 1;
              water[up] = ub + 1;
              ensureWaterTile(i, changes);
              ensureWaterTile(up, changes);
              scheduleWater(up); scheduleWater(i);
            }
          }
        }

        // Logic: same as v12, but treat pressure plate as switch/source and pumps as conductors (for connectivity)
        let vis = null;
        let stamp = 1;
        function ensureVis() {
          const N = W * H;
          if (!vis || vis.length !== N) vis = new Uint32Array(N);
        }

        function lampShouldOn(iLamp) {
          const x = (iLamp / H) | 0;
          const y = iLamp - x * H;
          if (x > 0) { const t = tiles[iLamp - H]; if (t === IDS.WIRE_ON || t === IDS.SWITCH_ON || t === IDS.PLATE_ON) return true; }
          if (x + 1 < W) { const t = tiles[iLamp + H]; if (t === IDS.WIRE_ON || t === IDS.SWITCH_ON || t === IDS.PLATE_ON) return true; }
          if (y > 0) { const t = tiles[iLamp - 1]; if (t === IDS.WIRE_ON || t === IDS.SWITCH_ON || t === IDS.PLATE_ON) return true; }
          if (y + 1 < H) { const t = tiles[iLamp + 1]; if (t === IDS.WIRE_ON || t === IDS.SWITCH_ON || t === IDS.PLATE_ON) return true; }
          return false;
        }

        function updateLampAt(iLamp, changes) {
          const t = tiles[iLamp];
          if (!(t === IDS.LAMP_OFF || t === IDS.LAMP_ON)) return;
          const want = lampShouldOn(iLamp) ? IDS.LAMP_ON : IDS.LAMP_OFF;
          if (t !== want) setTile(iLamp, want, changes);
        }

        function logicRecomputeFromSeed(seed, changes) {
          logicMark[seed] = 0;

          ensureVis();
          stamp = (stamp + 1) >>> 0;
          if (stamp === 0) { stamp = 1; vis.fill(0); }

          const starts = [];
          const sid = tiles[seed];
          if (isConductor(sid) || isLamp(sid)) starts.push(seed);
          else {
            const x = (seed / H) | 0;
            const y = seed - x * H;
            if (x > 0) { const n = seed - H; if (isConductor(tiles[n]) || isLamp(tiles[n])) starts.push(n); }
            if (x + 1 < W) { const n = seed + H; if (isConductor(tiles[n]) || isLamp(tiles[n])) starts.push(n); }
            if (y > 0) { const n = seed - 1; if (isConductor(tiles[n]) || isLamp(tiles[n])) starts.push(n); }
            if (y + 1 < H) { const n = seed + 1; if (isConductor(tiles[n]) || isLamp(tiles[n])) starts.push(n); }
          }
          if (!starts.length) return;

          const q = [];
          const comp = [];
          let powered = false;

          for (let si = 0; si < starts.length; si++) {
            const s = starts[si];
            if (vis[s] === stamp) continue;
            vis[s] = stamp;
            q.push(s);

            while (q.length) {
              const i = q.pop();
              const t = tiles[i];
              if (!(isConductor(t) || isLamp(t))) continue;

              comp.push(i);
              if (isSource(t)) powered = true;

              const x = (i / H) | 0;
              const y = i - x * H;

              if (x > 0) { const n = i - H; if (vis[n] !== stamp && (isConductor(tiles[n]) || isLamp(tiles[n]))) { vis[n] = stamp; q.push(n); } }
              if (x + 1 < W) { const n = i + H; if (vis[n] !== stamp && (isConductor(tiles[n]) || isLamp(tiles[n]))) { vis[n] = stamp; q.push(n); } }
              if (y > 0) { const n = i - 1; if (vis[n] !== stamp && (isConductor(tiles[n]) || isLamp(tiles[n]))) { vis[n] = stamp; q.push(n); } }
              if (y + 1 < H) { const n = i + 1; if (vis[n] !== stamp && (isConductor(tiles[n]) || isLamp(tiles[n]))) { vis[n] = stamp; q.push(n); } }

              if (comp.length > 14000) break;
            }
            if (comp.length > 14000) break;
          }

          const wantWire = powered ? IDS.WIRE_ON : IDS.WIRE_OFF;
          for (let i = 0; i < comp.length; i++) {
            const p = comp[i];
            const t = tiles[p];
            if (isWire(t) && t !== wantWire) setTile(p, wantWire, changes);
            if (isLamp(t)) updateLampAt(p, changes);
          }
        }

        function primeRegionWork() {
          if (!region.set) return;
          for (let x = region.x0; x <= region.x1; x++) {
            const base = x * H;
            for (let y = region.y0; y <= region.y1; y++) {
              const i = base + y;
              if (water[i] > 0) scheduleWater(i);
              const t = tiles[i];
              if (t === IDS.SWITCH_ON || t === IDS.PLATE_ON || isWire(t) || isLamp(t) || isPump(t)) scheduleLogic(i);
            }
          }
        }

        // Optional: pump tick inside region (small budget), teleports 1 water unit between linked pumps along wires
        const pumpQ = [];
        const pumpMark = new Uint8Array(1);
        let pumpAcc = 0;

        function schedulePumpInRegion() {
          if (!region.set) return;
          pumpQ.length = 0;
          for (let x = region.x0; x <= region.x1; x++) {
            const base = x * H;
            for (let y = region.y0; y <= region.y1; y++) {
              const i = base + y;
              if (tiles[i] === IDS.PUMP_IN) pumpQ.push(i);
            }
          }
        }

        function pumpPowered(iPump) {
          const x = (iPump / H) | 0;
          const y = iPump - x * H;
          if (x > 0) { const t = tiles[iPump - H]; if (t === IDS.WIRE_ON || t === IDS.SWITCH_ON || t === IDS.PLATE_ON) return true; }
          if (x + 1 < W) { const t = tiles[iPump + H]; if (t === IDS.WIRE_ON || t === IDS.SWITCH_ON || t === IDS.PLATE_ON) return true; }
          if (y > 0) { const t = tiles[iPump - 1]; if (t === IDS.WIRE_ON || t === IDS.SWITCH_ON || t === IDS.PLATE_ON) return true; }
          if (y + 1 < H) { const t = tiles[iPump + 1]; if (t === IDS.WIRE_ON || t === IDS.SWITCH_ON || t === IDS.PLATE_ON) return true; }
          return false;
        }

        function findPumpOut(iSeed, maxNodes) {
          ensureVis();
          stamp = (stamp + 1) >>> 0;
          if (stamp === 0) { stamp = 1; vis.fill(0); }

          const q = [iSeed];
          vis[iSeed] = stamp;

          let found = -1;
          let nodes = 0;

          while (q.length && nodes < maxNodes) {
            const i = q.pop();
            nodes++;

            const t = tiles[i];
            if (t === IDS.PUMP_OUT) { found = i; break; }

            const x = (i / H) | 0;
            const y = i - x * H;

            // Traverse conductors (wire/switch/plate/pumps)
            const tryN = (n) => {
              if (n < 0 || n >= W * H) return;
              if (vis[n] === stamp) return;
              const tt = tiles[n];
              if (!isConductor(tt)) return;
              vis[n] = stamp;
              q.push(n);
            };

            if (x > 0) tryN(i - H);
            if (x + 1 < W) tryN(i + H);
            if (y > 0) tryN(i - 1);
            if (y + 1 < H) tryN(i + 1);
          }

          return found;
        }

        function pumpTransfer(iIn, iOut, changes) {
          const xi = (iIn / H) | 0;
          const yi = iIn - xi * H;
          const xo = (iOut / H) | 0;
          const yo = iOut - xo * H;

          // intake neighbor preference: below, left, right, up
          const nIn = [];
          if (yi + 1 < H) nIn.push(iIn + 1);
          if (xi > 0) nIn.push(iIn - H);
          if (xi + 1 < W) nIn.push(iIn + H);
          if (yi > 0) nIn.push(iIn - 1);

          let took = 0;
          for (let k = 0; k < nIn.length && took < 2; k++) {
            const n = nIn[k];
            if (!canWaterEnterTile(tiles[n])) continue;
            const a = water[n] | 0;
            if (a <= 0) continue;
            water[n] = a - 1;
            took++;
            ensureWaterTile(n, changes);
            scheduleWater(n);
          }
          if (took <= 0) return;

          // output neighbor preference: above, right, left, down
          const nOut = [];
          if (yo > 0) nOut.push(iOut - 1);
          if (xo + 1 < W) nOut.push(iOut + H);
          if (xo > 0) nOut.push(iOut - H);
          if (yo + 1 < H) nOut.push(iOut + 1);

          for (let t = 0; t < took; t++) {
            let placed = false;
            for (let k = 0; k < nOut.length; k++) {
              const n = nOut[k];
              if (!canWaterEnterTile(tiles[n])) continue;
              const b = water[n] | 0;
              if (b >= MAX) continue;
              water[n] = b + 1;
              ensureWaterTile(n, changes);
              scheduleWater(n);
              placed = true;
              break;
            }
            if (!placed) break;
          }
        }

        function step() {
          const changes = [];

          const waterBudget = (perfLevel === 'low') ? 420 : 1100;
          for (let ops = 0; ops < waterBudget && waterQ.length; ops++) {
            waterTick(waterQ.pop(), changes);
          }

          const logicBudget = 1;
          for (let ops = 0; ops < logicBudget && logicQ.length; ops++) {
            logicRecomputeFromSeed(logicQ.pop(), changes);
          }

          // Pump budget (light): run once every ~6 ticks
          pumpAcc = (pumpAcc + 1) | 0;
          if ((pumpAcc % 6) === 0) {
            if (!pumpQ.length) schedulePumpInRegion();
            const pumpBudget = (perfLevel === 'low') ? 1 : 2;
            for (let p = 0; p < pumpBudget && pumpQ.length; p++) {
              const iIn = pumpQ.pop();
              if (!pumpPowered(iIn)) continue;
              const out = findPumpOut(iIn, 9000);
              if (out !== -1) pumpTransfer(iIn, out, changes);
            }
          }

          if (changes.length) {
            const buf = new Int32Array(changes);
            postMessage({ type: 'changes', buf: buf.buffer }, [buf.buffer]);
          }

          const tickMs = (perfLevel === 'low') ? 55 : 35;
          setTimeout(step, tickMs);
        }

        onmessage = (e) => {
          const m = e.data;
          if (!m || !m.type) return;

          switch (m.type) {
            case 'init': {
              W = m.w | 0;
              H = m.h | 0;
              IDS = m.ids || {};
              AIR = (m.blocks && (m.blocks.AIR | 0) >= 0) ? (m.blocks.AIR | 0) : 0;
              WATER = (m.blocks && (m.blocks.WATER | 0) >= 0) ? (m.blocks.WATER | 0) : 27;

              tiles = new Uint8Array(m.tiles);
              solid = new Uint8Array(m.solid);

              const N = W * H;
              water = new Uint8Array(N);
              waterMark = new Uint8Array(N);
              logicMark = new Uint8Array(N);
              ensureVis();

              for (let i = 0; i < N; i++) if (tiles[i] === WATER) water[i] = MAX;

              step();
              break;
            }

            case 'tileWrite': {
              if (!tiles) return;
              const x = m.x | 0;
              const y = m.y | 0;
              if (x < 0 || y < 0 || x >= W || y >= H) return;

              const i = idx(x, y);
              const newId = m.id | 0;
              const oldId = tiles[i];
              tiles[i] = newId;

              if (newId === WATER) {
                water[i] = MAX;
                scheduleWaterAround(x, y);
              } else if (oldId === WATER && newId !== WATER) {
                water[i] = 0;
                scheduleWaterAround(x, y);
              }

              scheduleLogicAround(x, y);
              break;
            }

            case 'region': {
              const cx = m.cx | 0, cy = m.cy | 0;
              const rx = m.rx | 0, ry = m.ry | 0;

              const x0 = Math.max(0, cx - rx);
              const x1 = Math.min(W - 1, cx + rx);
              const y0 = Math.max(0, cy - ry);
              const y1 = Math.min(H - 1, cy + ry);

              const key = x0 + ',' + y0 + ',' + x1 + ',' + y1;
              if (key !== lastRegionKey) {
                lastRegionKey = key;
                region.x0 = x0; region.x1 = x1; region.y0 = y0; region.y1 = y1; region.set = true;
                primeRegionWork();
                schedulePumpInRegion();
              } else {
                region.set = true;
              }
              break;
            }

            case 'perf': {
              perfLevel = m.level || 'high';
              break;
            }
          }
        };
      })();`;
                                                }

                                                try {
                                                    const TileLogicEngine = TU.TileLogicEngine;
                                                    if (TileLogicEngine && !TileLogicEngine.__workerV9Installed) {
                                                        TileLogicEngine.__workerV9Installed = true;
                                                        TileLogicEngine._workerSource = buildTileLogicWorkerSourceV9;

                                                        // Upgrade running instance (if any)
                                                        const g = window.__GAME_INSTANCE__;
                                                        if (g && g.tileLogic && g.tileLogic.worker) {
                                                            try { g.tileLogic.worker.terminate(); } catch { }
                                                            g.tileLogic.worker = null;
                                                            try { g.tileLogic._initWorker && g.tileLogic._initWorker(); } catch { }
                                                        }
                                                    }
                                                } catch (e) {
                                                    console.warn('TileLogicEngine upgrade failed', e);
                                                }

                                                // ─────────────────────────────────────────────────────────────
                                                // 5) Light propagation: stronger shadowing for solid opaque blocks
                                                // ─────────────────────────────────────────────────────────────
                                                if (Game && Game.prototype && !Game.prototype.__shadowLightV9) {
                                                    Game.prototype.__shadowLightV9 = true;

                                                    // ═══════════════════ 光照传播优化 ═══════════════════
                                                    // 注意：OptimizedLighting 定义在此但未被实际使用
                                                    // 实际使用的是 Game.prototype._spreadLight 的下方实现
                                                    const OptimizedLighting = {
                                                        MAX_DEPTH: 15,
                                                        _lightQueue: new Int16Array(10000),
                                                        _queueHead: 0,
                                                        _queueTail: 0,

                                                        spreadLight(world, sx, sy, level) {
                                                            if (!world || !world.w || !world.h) return;
                                                            const w = world.w | 0, h = world.h | 0;
                                                            if (level <= 0 || level > this.MAX_DEPTH) return;

                                                            this._queueHead = 0;
                                                            this._queueTail = 0;

                                                            // 使用队列替代递归
                                                            this._enqueue(sx, sy, level);

                                                            let iterations = 0;
                                                            const MAX_ITERATIONS = 5000;

                                                            while (this._queueHead < this._queueTail && iterations < MAX_ITERATIONS) {
                                                                iterations++;

                                                                const x = this._lightQueue[this._queueHead++];
                                                                const y = this._lightQueue[this._queueHead++];
                                                                const l = this._lightQueue[this._queueHead++];

                                                                if (l <= 0 || x < 0 || x >= w || y < 0 || y >= h) continue;

                                                                const colLight = world.light[x];
                                                                if (!colLight) continue;
                                                                const current = colLight[y] || 0;
                                                                if (l <= current) continue;

                                                                colLight[y] = l;

                                                                const nl = l - 1;
                                                                if (nl > 0) {
                                                                    // 检查四个方向
                                                                    const colTiles = world.tiles[x];
                                                                    const block = colTiles ? colTiles[y] : 0;
                                                                    const attenuation = (BLOCK_DATA[block] && BLOCK_DATA[block].lightAttenuation) || 1;
                                                                    const nextLevel = nl - attenuation + 1;

                                                                    if (nextLevel > 0) {
                                                                        this._enqueue(x - 1, y, nextLevel);
                                                                        this._enqueue(x + 1, y, nextLevel);
                                                                        // 防御性边界检查
                                                                        if (y - 1 >= 0 && y - 1 < h) {
                                                                            this._enqueue(x, y - 1, nextLevel);
                                                                        }
                                                                        if (y + 1 >= 0 && y + 1 < h) {
                                                                            this._enqueue(x, y + 1, nextLevel);
                                                                        }
                                                                    }
                                                                }
                                                            }
                                                        },

                                                        _enqueue(x, y, l) {
                                                            if (this._queueTail >= this._lightQueue.length - 3) return;
                                                            this._lightQueue[this._queueTail++] = x;
                                                            this._lightQueue[this._queueTail++] = y;
                                                            this._lightQueue[this._queueTail++] = l;
                                                        }
                                                    };

                                                    Game.prototype._spreadLight = function (sx, sy, level) {
                                                        const world = this.world;
                                                        if (!world) return;
                                                        const w = world.w | 0, h = world.h | 0;
                                                        const tiles = world.tiles;
                                                        const light = world.light;

                                                        if (!this._lightVisited || this._lightVisited.length !== w * h) {
                                                            this._lightVisited = new Uint32Array(w * h);
                                                            this._lightVisitMark = 1;
                                                        }

                                                        let mark = (this._lightVisitMark + 1) >>> 0;
                                                        if (mark === 0) { this._lightVisited.fill(0); mark = 1; }
                                                        this._lightVisitMark = mark;

                                                        const visited = this._lightVisited;
                                                        const qx = this._lightQx || (this._lightQx = []); const qy = this._lightQy || (this._lightQy = []); const ql = this._lightQl || (this._lightQl = []);
                                                        qx.length = 0; qy.length = 0; ql.length = 0;
                                                        let head = 0;

                                                        qx.push(sx); qy.push(sy); ql.push(level);

                                                        while (head < qx.length) {
                                                            const x = qx[head];
                                                            const y = qy[head];
                                                            const l = ql[head];
                                                            head++;

                                                            if (l <= 0 || x < 0 || x >= w || y < 0 || y >= h) continue;
                                                            const idx = x + y * w;
                                                            if (visited[idx] === mark) continue;
                                                            visited[idx] = mark;

                                                            const colLight = light[x];
                                                            if (l > colLight[y]) colLight[y] = l;

                                                            const id = tiles[x][y] | 0;
                                                            let decay = 1;
                                                            if (SOLID[id]) decay += (TRANSP[id] ? 1 : 4);         // opaque blocks cast strong shadows
                                                            else if (LIQ[id]) decay += 2;                         // liquids attenuate a bit
                                                            else decay += 0;

                                                            const nl = l - decay;
                                                            if (nl > 0) {
                                                                qx.push(x - 1, x + 1, x, x);
                                                                qy.push(y, y, y - 1, y + 1);
                                                                ql.push(nl, nl, nl, nl);
                                                            }
                                                        }
                                                    };
                                                }

                                                // ─────────────────────────────────────────────────────────────
                                                // 6) Underwater filter + deeper animated fog (applyPostFX)
                                                // ─────────────────────────────────────────────────────────────
                                                if (Renderer && Renderer.prototype && !Renderer.prototype.__underwaterFogV9) {
                                                    Renderer.prototype.__underwaterFogV9 = true;

                                                    const prev = Renderer.prototype.applyPostFX;
                                                    Renderer.prototype._ensureFogNoise = function () {
                                                        const size = 96;
                                                        if (this._fogNoise && this._fogNoise.width === size) return;
                                                        const c = document.createElement('canvas');
                                                        c.width = c.height = size;
                                                        const ctx = c.getContext('2d', { alpha: true });
                                                        const img = ctx.createImageData(size, size);
                                                        for (let i = 0; i < img.data.length; i += 4) {
                                                            const v = (Math.random() * 255) | 0;
                                                            img.data[i] = v;
                                                            img.data[i + 1] = v;
                                                            img.data[i + 2] = v;
                                                            img.data[i + 3] = 255;
                                                        }
                                                        ctx.putImageData(img, 0, 0);
                                                        this._fogNoise = c;
                                                    };

                                                    Renderer.prototype.applyPostFX = function (time, depth01, reducedMotion) {
                                                        if (prev) prev.call(this, time, depth01, reducedMotion);

                                                        const ctx = this.ctx;
                                                        const canvas = this.canvas;
                                                        if (!ctx || !canvas) return;

                                                        const wPx = canvas.width | 0;
                                                        const hPx = canvas.height | 0;

                                                        // Animated deep fog (add motion/noise so it feels alive)
                                                        const d = Math.max(0, Math.min(1, +depth01 || 0));
                                                        const deep = Math.max(0, (d - 0.55) / 0.45);
                                                        if (deep > 0.01) {
                                                            this._ensureFogNoise();
                                                            const n = this._fogNoise;
                                                            const t = performance.now() * 0.00004;
                                                            const ox = ((t * 80) % n.width) | 0;
                                                            const oy = ((t * 55) % n.height) | 0;

                                                            ctx.save();
                                                            ctx.setTransform(1, 0, 0, 1, 0, 0);
                                                            ctx.globalCompositeOperation = 'multiply';
                                                            ctx.globalAlpha = Math.min(0.22, 0.06 + deep * 0.18);

                                                            // tint base
                                                            ctx.fillStyle = `rgba(30, 40, 55, ${Math.min(0.28, 0.08 + deep * 0.20)})`;
                                                            ctx.fillRect(0, 0, wPx, hPx);

                                                            // noise overlay (scaled up)
                                                            ctx.globalCompositeOperation = 'overlay';
                                                            ctx.globalAlpha = Math.min(0.14, 0.04 + deep * 0.10);
                                                            for (let y = -1; y <= 1; y++) {
                                                                for (let x = -1; x <= 1; x++) {
                                                                    ctx.drawImage(n, ox, oy, n.width - ox, n.height - oy, x * (wPx / 2), y * (hPx / 2), wPx / 2, hPx / 2);
                                                                }
                                                            }
                                                            ctx.restore();
                                                        }

                                                        // Underwater overlay
                                                        try {
                                                            const g = window.__GAME_INSTANCE__;
                                                            const p = g && g.player;
                                                            const world = g && g.world;
                                                            const ts = (CFG && CFG.TILE_SIZE) ? CFG.TILE_SIZE : 16;
                                                            if (p && world && world.tiles) {
                                                                const tx = ((p.x + p.w * 0.5) / ts) | 0;
                                                                const ty = ((p.y + p.h * 0.6) / ts) | 0;
                                                                const inW = (tx >= 0 && ty >= 0 && tx < world.w && ty < world.h) ? (world.tiles[tx][ty] === BLOCK.WATER) : false;
                                                                if (inW) {
                                                                    ctx.save();
                                                                    ctx.setTransform(1, 0, 0, 1, 0, 0);
                                                                    ctx.globalCompositeOperation = 'screen';
                                                                    ctx.globalAlpha = 0.14;
                                                                    ctx.fillStyle = 'rgba(90, 170, 255, 1)';
                                                                    ctx.fillRect(0, 0, wPx, hPx);
                                                                    ctx.globalAlpha = 0.08;
                                                                    const g2 = ctx.createLinearGradient(0, 0, 0, hPx);
                                                                    g2.addColorStop(0, 'rgba(120,200,255,0.0)');
                                                                    g2.addColorStop(1, 'rgba(40,110,220,0.9)');
                                                                    ctx.fillStyle = g2;
                                                                    ctx.fillRect(0, 0, wPx, hPx);
                                                                    ctx.restore();
                                                                }
                                                            }
                                                        } catch { }
                                                    };
                                                }

                                                // ─────────────────────────────────────────────────────────────
                                                // 7) Sky: biome-tinted gradients + cloud layer (Renderer.renderSky)
                                                // ─────────────────────────────────────────────────────────────
                                                if (Renderer && Renderer.prototype && !Renderer.prototype.__cloudBiomeSkyV9) {
                                                    Renderer.prototype.__cloudBiomeSkyV9 = true;

                                                    // Palette per biome + time bucket
                                                    const SKY = {
                                                        forest: {
                                                            0: ['#0c0c1e', '#1a1a2e', '#16213e'],
                                                            1: ['#1a1a2e', '#3b2855', '#ff7b7b'],
                                                            2: ['#74b9ff', '#81ecec', '#dfe6e9'],
                                                            3: ['#6c5ce7', '#ff8fab', '#ffeaa7']
                                                        },
                                                        desert: {
                                                            0: ['#0b1022', '#1a1a2e', '#2b2a3a'],
                                                            1: ['#2b1d2f', '#7a3a2d', '#ffb37b'],
                                                            2: ['#ffcc80', '#ffd180', '#fff3e0'],
                                                            3: ['#ff8a65', '#ffb74d', '#ffeaa7']
                                                        },
                                                        snow: {
                                                            0: ['#08131f', '#102a43', '#0b1b2b'],
                                                            1: ['#16213e', '#3a6ea5', '#b3e5fc'],
                                                            2: ['#b3e5fc', '#e3f2fd', '#ffffff'],
                                                            3: ['#4f6d7a', '#9ad1d4', '#fff1c1']
                                                        }
                                                    };

                                                    // Override gradient cache: bucket + biome
                                                    Renderer.prototype._ensureSkyGradient = function (bucket) {
                                                        const biome = this._skyBiome || 'forest';
                                                        const key = biome + '|' + bucket + '|' + (this.h | 0);

                                                        const map = this._skyGradMap || (this._skyGradMap = Object.create(null));
                                                        if (map[key]) { this._skyGrad = map[key]; this._skyBucket = bucket; this._skyGradH = this.h; return; }

                                                        const ctx = this.ctx;
                                                        const colors = (SKY[biome] && SKY[biome][bucket]) ? SKY[biome][bucket] : SKY.forest[bucket];
                                                        const grad = ctx.createLinearGradient(0, 0, 0, this.h * 0.7);
                                                        grad.addColorStop(0, colors[0]);
                                                        grad.addColorStop(0.5, colors[1]);
                                                        grad.addColorStop(1, colors[2]);
                                                        map[key] = grad;
                                                        this._skyGrad = grad;
                                                        this._skyBucket = bucket;
                                                        this._skyGradH = this.h;
                                                    };

                                                    const prevSky = Renderer.prototype.renderSky;
                                                    Renderer.prototype._ensureClouds = function () {
                                                        const want = (this.lowPower ? 8 : 16);
                                                        if (this._clouds && this._clouds.length === want) return;
                                                        const arr = [];
                                                        const w = Math.max(1, this.w | 0);
                                                        const h = Math.max(1, (this.h * 0.55) | 0);

                                                        for (let i = 0; i < want; i++) {
                                                            const seed = i * 9973;
                                                            arr.push({
                                                                x: (seed * 17) % w,
                                                                y: 20 + ((seed * 31) % h),
                                                                s: 0.6 + ((seed % 100) / 100) * 1.2,
                                                                sp: 8 + (seed % 13),
                                                                p: seed * 0.017
                                                            });
                                                        }
                                                        this._clouds = arr;
                                                    };

                                                    function cloudColor(time, biome) {
                                                        // interpolate between day and night-ish tints
                                                        const night = (typeof Utils !== 'undefined' && Utils.nightFactor) ? Utils.nightFactor(time) : ((time < 0.2 || time > 0.8) ? 1 : 0);
                                                        if (biome === 'desert') return night > 0.5 ? 'rgba(140,160,190,0.45)' : 'rgba(255,245,230,0.55)';
                                                        if (biome === 'snow') return night > 0.5 ? 'rgba(120,160,200,0.40)' : 'rgba(255,255,255,0.60)';
                                                        return night > 0.5 ? 'rgba(130,150,190,0.42)' : 'rgba(255,255,255,0.52)';
                                                    }

                                                    Renderer.prototype.renderSky = function (cam, time) {
                                                        // determine biome from camera center tile
                                                        try {
                                                            const g = window.__GAME_INSTANCE__;
                                                            const world = g && g.world;
                                                            const ts = (CFG && CFG.TILE_SIZE) ? CFG.TILE_SIZE : 16;
                                                            if (world && world.w) {
                                                                const centerTileX = ((cam.x + this.w * 0.5) / ts) | 0;
                                                                this._skyBiome = Biomes.bandAt(world.w, centerTileX);
                                                            } else {
                                                                this._skyBiome = 'forest';
                                                            }
                                                        } catch { this._skyBiome = 'forest'; }

                                                        if (prevSky) prevSky.call(this, cam, time);

                                                        // cloud layer
                                                        try {
                                                            this._ensureClouds();
                                                            const ctx = this.ctx;
                                                            const biome = this._skyBiome || 'forest';
                                                            const cCol = cloudColor(time, biome);
                                                            const t = performance.now() * 0.001;

                                                            ctx.save();
                                                            ctx.globalCompositeOperation = 'screen';
                                                            ctx.fillStyle = cCol;

                                                            for (let i = 0; i < this._clouds.length; i++) {
                                                                const c = this._clouds[i];
                                                                const speed = (c.sp * 0.35);
                                                                const px = (c.x + (t * speed) + cam.x * 0.08) % (this.w + 240);
                                                                const x = px - 120;
                                                                const y = c.y + Math.sin(t * 0.2 + c.p) * 6;

                                                                const s = 44 * c.s;
                                                                const h = 18 * c.s;

                                                                ctx.globalAlpha = 0.18 + (i % 3) * 0.06;
                                                                // puffy blobs (cheap: rect+arc)
                                                                ctx.beginPath();
                                                                ctx.ellipse(x, y, s, h, 0, 0, Math.PI * 2);
                                                                ctx.ellipse(x + s * 0.6, y + 3, s * 0.85, h * 0.95, 0, 0, Math.PI * 2);
                                                                ctx.ellipse(x - s * 0.6, y + 2, s * 0.72, h * 0.9, 0, 0, Math.PI * 2);
                                                                ctx.fill();
                                                            }
                                                            ctx.restore();
                                                        } catch { }
                                                    };
                                                }

                                                // ─────────────────────────────────────────────────────────────
                                                // 8) Pressure plates + Pumps (Game logic, cross-region capable)
                                                // ─────────────────────────────────────────────────────────────
                                                if (Game && Game.prototype && !Game.prototype.__machinesV9) {
                                                    Game.prototype.__machinesV9 = true;

                                                    Game.prototype._indexMachines = function () {
                                                        const world = this.world;
                                                        if (!world || !world.tiles) return;
                                                        const w = world.w | 0, h = world.h | 0;
                                                        const pumpsIn = [];
                                                        const pumpsOut = [];
                                                        const plates = [];

                                                        for (let x = 0; x < w; x++) {
                                                            const col = world.tiles[x];
                                                            for (let y = 0; y < h; y++) {
                                                                const id = col[y];
                                                                if (id === IDS.PUMP_IN) pumpsIn.push([x, y]);
                                                                else if (id === IDS.PUMP_OUT) pumpsOut.push([x, y]);
                                                                else if (id === IDS.PLATE_OFF || id === IDS.PLATE_ON) plates.push([x, y]);
                                                            }
                                                        }
                                                        this._machines = { pumpsIn, pumpsOut, plates };
                                                    };

                                                    Game.prototype._writeTileFast = function (x, y, id, persist) {
                                                        const world = this.world;
                                                        if (!world || !world.tiles) return;
                                                        if (x < 0 || y < 0 || x >= world.w || y >= world.h) return;
                                                        const old = world.tiles[x][y];
                                                        if (old === id) return;

                                                        world.tiles[x][y] = id;

                                                        // notify tilelogic worker (fluids + logic)
                                                        try { this.tileLogic && this.tileLogic.notifyTileWrite && this.tileLogic.notifyTileWrite(x, y, id); } catch { }
                                                        try { this.renderer && this.renderer.invalidateTile && this.renderer.invalidateTile(x, y); } catch { }
                                                        try { if (persist && this.saveSystem && this.saveSystem.markTile) this.saveSystem.markTile(x, y, id); } catch { }
                                                    };

                                                    Game.prototype._ensureMachineItems = function () {
                                                        try {
                                                            const inv = this.player && this.player.inventory;
                                                            if (!inv || !inv.push) return;
                                                            const has = (id) => inv.some(it => it && it.id === id);
                                                            if (!has(IDS.PUMP_IN)) inv.push({ id: IDS.PUMP_IN, name: '泵(入水口)', count: 4 });
                                                            if (!has(IDS.PUMP_OUT)) inv.push({ id: IDS.PUMP_OUT, name: '泵(出水口)', count: 4 });
                                                            if (!has(IDS.PLATE_OFF)) inv.push({ id: IDS.PLATE_OFF, name: '压力板', count: 8 });
                                                            this._deferHotbarUpdate && this._deferHotbarUpdate();
                                                        } catch { }
                                                    };

                                                    // Patch init: index machines + starter items
                                                    const _init = Game.prototype.init;
                                                    Game.prototype.init = async function () {
                                                        const r = await _init.call(this);
                                                        try { this._indexMachines(); } catch { }
                                                        try { this._ensureMachineItems(); } catch { }
                                                        return r;
                                                    };

                                                    // Pressure plate collision
                                                    Game.prototype._updatePressurePlates = function () {
                                                        const world = this.world;
                                                        const m = this._machines;
                                                        if (!world || !m || !m.plates || !m.plates.length) return;

                                                        const ts = (CFG && CFG.TILE_SIZE) ? CFG.TILE_SIZE : 16;

                                                        // collect pressed positions this frame
                                                        const pressed = this._platePressed || (this._platePressed = new Set());
                                                        const next = new Set();

                                                        const markPlateUnder = (ent) => {
                                                            if (!ent) return;
                                                            const cx = (ent.x + ent.w * 0.5);
                                                            const fy = (ent.y + ent.h + 1);
                                                            const tx = (cx / ts) | 0;
                                                            const ty = (fy / ts) | 0;
                                                            if (tx < 0 || ty < 0 || tx >= world.w || ty >= world.h) return;
                                                            const id = world.tiles[tx][ty];
                                                            if (id === IDS.PLATE_OFF || id === IDS.PLATE_ON) {
                                                                next.add(tx + ',' + ty);
                                                            }
                                                        };

                                                        // player
                                                        markPlateUnder(this.player);

                                                        // mobs/enemies if present
                                                        try {
                                                            const ents = this.entities || this.mobs || this.enemies;
                                                            if (Array.isArray(ents)) for (let i = 0; i < ents.length; i++) markPlateUnder(ents[i]);
                                                        } catch { }

                                                        // Apply state changes (ON for pressed, OFF for released)
                                                        next.forEach((k) => {
                                                            if (pressed.has(k)) return;
                                                            pressed.add(k);
                                                            const [x, y] = k.split(',').map(n => n | 0);
                                                            this._writeTileFast(x, y, IDS.PLATE_ON, false);
                                                        });

                                                        pressed.forEach((k) => {
                                                            if (next.has(k)) return;
                                                            pressed.delete(k);
                                                            const [x, y] = k.split(',').map(n => n | 0);
                                                            this._writeTileFast(x, y, IDS.PLATE_OFF, false);
                                                        });
                                                    };

                                                    // Pump simulation (cross-region): moves water between PUMP_IN and PUMP_OUT on same wire network
                                                    Game.prototype._pumpSim = function (dtMs) {
                                                        const world = this.world;
                                                        if (!world || !world.tiles) return;
                                                        const ts = (CFG && CFG.TILE_SIZE) ? CFG.TILE_SIZE : 16;
                                                        const m = this._machines;
                                                        if (!m || !m.pumpsIn || !m.pumpsOut) return;
                                                        if (!m.pumpsIn.length || !m.pumpsOut.length) return;

                                                        this._pumpAcc = (this._pumpAcc || 0) + (dtMs || 0);
                                                        if (this._pumpAcc < 220) return;
                                                        this._pumpAcc = 0;

                                                        const w = world.w | 0, h = world.h | 0;
                                                        const tiles = world.tiles;

                                                        // Visited marks for BFS
                                                        if (!this._pumpVisited || this._pumpVisited.length !== w * h) {
                                                            this._pumpVisited = new Uint32Array(w * h);
                                                            this._pumpStamp = 1;
                                                        }
                                                        let stamp = (this._pumpStamp + 1) >>> 0;
                                                        if (stamp === 0) { this._pumpVisited.fill(0); stamp = 1; }
                                                        this._pumpStamp = stamp;
                                                        const vis = this._pumpVisited;

                                                        const isWire = (id) => (id === IDS.WIRE_OFF || id === IDS.WIRE_ON);
                                                        const isSwitch = (id) => (id === IDS.SWITCH_OFF || id === IDS.SWITCH_ON || id === IDS.PLATE_OFF || id === IDS.PLATE_ON);
                                                        const isPump = (id) => (id === IDS.PUMP_IN || id === IDS.PUMP_OUT);
                                                        const isConductor = (id) => isWire(id) || isSwitch(id) || isPump(id);
                                                        const isPoweredSource = (id) => (id === IDS.SWITCH_ON || id === IDS.PLATE_ON);

                                                        const pickNeighborWater = (x, y) => {
                                                            // prefer below
                                                            const neigh = [[x, y + 1], [x - 1, y], [x + 1, y], [x, y - 1]];
                                                            for (let i = 0; i < neigh.length; i++) {
                                                                const nx = neigh[i][0], ny = neigh[i][1];
                                                                if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
                                                                if (tiles[nx][ny] === BLOCK.WATER) return [nx, ny];
                                                            }
                                                            return null;
                                                        };
                                                        const pickNeighborOutput = (x, y) => {
                                                            const neigh = [[x, y - 1], [x + 1, y], [x - 1, y], [x, y + 1]];
                                                            for (let i = 0; i < neigh.length; i++) {
                                                                const nx = neigh[i][0], ny = neigh[i][1];
                                                                if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
                                                                const id = tiles[nx][ny];
                                                                if (id === BLOCK.AIR) return [nx, ny];
                                                            }
                                                            return null;
                                                        };

                                                        // Process a small number of pumps per tick to keep fps stable
                                                        const budget = (this._perf && this._perf.level === 'low') ? 1 : 3;

                                                        for (let pi = 0, done = 0; pi < m.pumpsIn.length && done < budget; pi++) {
                                                            const [sx, sy] = m.pumpsIn[pi];
                                                            if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
                                                            if (tiles[sx][sy] !== IDS.PUMP_IN) continue;

                                                            // BFS wire network
                                                            const qx = [sx], qy = [sy];
                                                            const out = [];
                                                            let powered = false;
                                                            let nodes = 0;

                                                            const mark = (x, y) => { vis[x + y * w] = stamp; };

                                                            mark(sx, sy);

                                                            while (qx.length && nodes < 24000) {
                                                                const x = qx.pop();
                                                                const y = qy.pop();
                                                                nodes++;

                                                                const id = tiles[x][y];
                                                                if (isPoweredSource(id)) powered = true;
                                                                if (id === IDS.PUMP_OUT) out.push([x, y]);

                                                                const push = (nx, ny) => {
                                                                    if (nx < 0 || ny < 0 || nx >= w || ny >= h) return;
                                                                    const k = nx + ny * w;
                                                                    if (vis[k] === stamp) return;
                                                                    const tid = tiles[nx][ny];
                                                                    if (!isConductor(tid)) return;
                                                                    vis[k] = stamp;
                                                                    qx.push(nx); qy.push(ny);
                                                                };

                                                                push(x - 1, y); push(x + 1, y); push(x, y - 1); push(x, y + 1);
                                                            }

                                                            if (!powered || !out.length) continue;

                                                            // intake -> output water teleport
                                                            const inN = pickNeighborWater(sx, sy);
                                                            if (!inN) continue;

                                                            // pick a deterministic output (round-robin)
                                                            const rr = (this._pumpRR || 0) % out.length;
                                                            this._pumpRR = (rr + 1) | 0;
                                                            const [ox, oy] = out[rr];

                                                            const outN = pickNeighborOutput(ox, oy);
                                                            if (!outN) continue;

                                                            // move one tile of water (coarse, region independent)
                                                            this._writeTileFast(inN[0], inN[1], BLOCK.AIR, false);
                                                            this._writeTileFast(outN[0], outN[1], BLOCK.WATER, false);

                                                            done++;
                                                        }
                                                    };

                                                    const _update = Game.prototype.update;
                                                    Game.prototype.update = function (dt) {
                                                        // 防御性参数检查
                                                        if (typeof dt !== 'number' || dt < 0 || dt > 1000) {
                                                            console.warn(`[Game.update] Invalid dt: ${dt}, using default`);
                                                            dt = 16.67;
                                                        }

                                                        const r = _update.call(this, dt);
                                                        try {
                                                            if (!this._machines) this._indexMachines();
                                                            this._updatePressurePlates();
                                                            this._pumpSim(dt);
                                                            // Cave ambience for audio (depth-based)
                                                            if (this.audio && this.audio.setEnvironment) {
                                                                const ts = (CFG && CFG.TILE_SIZE) ? CFG.TILE_SIZE : 16;
                                                                const d01 = Utils.clamp((this.player.y + this.player.h * 0.6) / (this.world.h * ts), 0, 1);
                                                                // crude enclosure check: solid above head
                                                                const tx = ((this.player.x + this.player.w * 0.5) / ts) | 0;
                                                                const ty = ((this.player.y + 2) / ts) | 0;
                                                                const enclosed = (tx >= 0 && ty >= 0 && tx < this.world.w && ty < this.world.h) ? (SOLID[this.world.tiles[tx][ty]] ? 1 : 0) : 0;
                                                                this.audio.setEnvironment(d01, enclosed);
                                                            }
                                                        } catch { }
                                                        return r;
                                                    };

                                                    // Keep machine index fresh on tile changes (best-effort)
                                                    try {
                                                        const SS = window.SaveSystem;
                                                        if (SS && SS.prototype && !SS.prototype.__machineIndexPatchedV9) {
                                                            SS.prototype.__machineIndexPatchedV9 = true;
                                                            const _mark = SS.prototype.markTile;
                                                            SS.prototype.markTile = function (x, y, newId) {
                                                                const r = _mark.call(this, x, y, newId);
                                                                try {
                                                                    const g = this.game;
                                                                    if (!g) return r;
                                                                    if (!g._machines) return r;
                                                                    // Minimal: invalidate index when machine blocks changed
                                                                    if (newId === IDS.PUMP_IN || newId === IDS.PUMP_OUT || newId === IDS.PLATE_OFF || newId === IDS.PLATE_ON) g._machines = null;
                                                                } catch { }
                                                                return r;
                                                            };
                                                        }
                                                    } catch { }
                                                }

                                                // ─────────────────────────────────────────────────────────────
                                                // 9) Audio: cave reverb/echo for mining and ambience
                                                // ─────────────────────────────────────────────────────────────
                                                if (AudioManager && AudioManager.prototype && !AudioManager.prototype.__caveReverbV9) {
                                                    AudioManager.prototype.__caveReverbV9 = true;

                                                    AudioManager.prototype._ensureCaveFx = function () {
                                                        if (!this.ctx || this._caveFx) return;
                                                        const ctx = this.ctx;

                                                        const inGain = ctx.createGain();
                                                        const dry = ctx.createGain();
                                                        const wet = ctx.createGain();

                                                        const delay = ctx.createDelay(0.35);
                                                        delay.delayTime.value = 0.12;

                                                        const fb = ctx.createGain();
                                                        fb.gain.value = 0.28;

                                                        const lp = ctx.createBiquadFilter();
                                                        lp.type = 'lowpass';
                                                        lp.frequency.value = 1800;

                                                        inGain.connect(dry);
                                                        dry.connect(ctx.destination);

                                                        inGain.connect(delay);
                                                        delay.connect(lp);
                                                        lp.connect(wet);
                                                        wet.connect(ctx.destination);

                                                        lp.connect(fb);
                                                        fb.connect(delay);

                                                        dry.gain.value = 1;
                                                        wet.gain.value = 0;

                                                        this._caveFx = { inGain, dry, wet, delay, fb, lp };
                                                    };

                                                    AudioManager.prototype.setEnvironment = function (depth01, enclosed01) {
                                                        if (!this.ctx) return;
                                                        this._ensureCaveFx();
                                                        const fx = this._caveFx;
                                                        if (!fx) return;

                                                        const d = Math.max(0, Math.min(1, +depth01 || 0));
                                                        const e = Math.max(0, Math.min(1, +enclosed01 || 0));
                                                        const cave = Math.max(0, (d - 0.42) / 0.55) * (0.65 + 0.35 * e);
                                                        this._caveAmt = cave;

                                                        const now = this.ctx.currentTime;
                                                        try { fx.wet.gain.setTargetAtTime(Math.min(0.55, cave * 0.55), now, 0.08); } catch { fx.wet.gain.value = Math.min(0.55, cave * 0.55); }
                                                        try { fx.dry.gain.setTargetAtTime(1 - Math.min(0.25, cave * 0.25), now, 0.08); } catch { fx.dry.gain.value = 1 - Math.min(0.25, cave * 0.25); }
                                                        try { fx.delay.delayTime.setTargetAtTime(0.09 + cave * 0.08, now, 0.08); } catch { fx.delay.delayTime.value = 0.09 + cave * 0.08; }
                                                        try { fx.fb.gain.setTargetAtTime(0.18 + cave * 0.18, now, 0.08); } catch { fx.fb.gain.value = 0.18 + cave * 0.18; }
                                                        try { fx.lp.frequency.setTargetAtTime(2200 - cave * 900, now, 0.08); } catch { fx.lp.frequency.value = 2200 - cave * 900; }
                                                    };

                                                    // Allow beep/noise to route through a destination node
                                                    const _beep = AudioManager.prototype.beep;
                                                    AudioManager.prototype.beep = function (freq, dur, type, vol, dest) {
                                                        if (!this.ctx) return;
                                                        const out = dest || (this._caveFx ? this._caveFx.inGain : null) || this.ctx.destination;
                                                        // re-implement lightly (avoid calling old which always connects destination)
                                                        const v = (this.settings.sfxVolume || 0) * (vol || 1);
                                                        if (v <= 0.0001) return;

                                                        const o = this.ctx.createOscillator();
                                                        o.type = type || 'sine';
                                                        o.frequency.value = freq || 440;

                                                        const g = this.ctx.createGain();
                                                        const now = this.ctx.currentTime;
                                                        g.gain.setValueAtTime(0.0001, now);
                                                        g.gain.exponentialRampToValueAtTime(v, now + 0.01);
                                                        g.gain.exponentialRampToValueAtTime(0.0001, now + (dur || 0.06));

                                                        o.connect(g);
                                                        g.connect(out);

                                                        o.start(now);
                                                        o.stop(now + (dur || 0.06) + 0.02);
                                                    };

                                                    AudioManager.prototype.noise = function (dur, vol, dest) {
                                                        if (!this.ctx || !this._noiseBuf) return;
                                                        const out = dest || (this._caveFx ? this._caveFx.inGain : null) || this.ctx.destination;
                                                        const v = (this.settings.sfxVolume || 0) * (vol || 1);
                                                        if (v <= 0.0001) return;

                                                        const src = this.ctx.createBufferSource();
                                                        src.buffer = this._noiseBuf;

                                                        const g = this.ctx.createGain();
                                                        const now = this.ctx.currentTime;
                                                        g.gain.setValueAtTime(0.0001, now);
                                                        g.gain.exponentialRampToValueAtTime(v, now + 0.01);
                                                        g.gain.exponentialRampToValueAtTime(0.0001, now + (dur || 0.08));

                                                        src.connect(g);
                                                        g.connect(out);

                                                        src.start(now);
                                                        src.stop(now + (dur || 0.08) + 0.02);
                                                    };

                                                    // Patch play: mining gets subtle echo underground
                                                    const _play = AudioManager.prototype.play;
                                                    AudioManager.prototype.play = function (kind) {
                                                        if (!this.ctx) { try { return _play.call(this, kind); } catch { return; } }
                                                        const cave = (this._caveAmt || 0);
                                                        const dest = (cave > 0.05 && this._caveFx) ? this._caveFx.inGain : this.ctx.destination;

                                                        switch (kind) {
                                                            case 'mine':
                                                                this.noise(0.06, 0.9, dest);
                                                                this.beep(220, 0.05, 'triangle', 0.35, dest);
                                                                if (cave > 0.35) this.noise(0.03, 0.28, dest); // extra slapback
                                                                break;
                                                            default:
                                                                try { _play.call(this, kind); } catch { }
                                                        }
                                                    };
                                                }
                                            }
                                        }); try { __p && __p.apply && __p.apply(); } catch (e) { console.warn('[TU merge] patch apply failed', __p && __p.id, e); }
                                    })();
                                })();



// --- Patch block 12 (from line ~20878) ---
(() => {
                                    const TU = window.TU || {};
                                    const IDS = TU.LOGIC_BLOCKS || {};
                                    const Dim = window.DroppedItemManager || TU.DroppedItemManager;
                                    if (!Dim || !Dim.prototype || Dim.prototype.__logicDropNormalizeV9) return;
                                    Dim.prototype.__logicDropNormalizeV9 = true;

                                    const prev = Dim.prototype.spawn;
                                    if (typeof prev !== 'function') return;
                                    Dim.prototype.spawn = function (x, y, blockId, count) {
                                        try {
                                            if (blockId === IDS.WIRE_ON) blockId = IDS.WIRE_OFF;
                                            if (blockId === IDS.SWITCH_ON) blockId = IDS.SWITCH_OFF;
                                            if (blockId === IDS.LAMP_ON) blockId = IDS.LAMP_OFF;
                                            if (blockId === IDS.PLATE_ON) blockId = IDS.PLATE_OFF;
                                        } catch { }
                                        return prev.call(this, x, y, blockId, count);
                                    };
                                })();



// --- Patch block 13 (from line ~20901) ---
(() => {
                                    const TU = window.TU || {};
                                    (function () {
                                        const __p = ({
                                            id: 'tu_weather_rain_visible_fix_v1',
                                            order: 90,
                                            description: "雨滴可见性修复（v1）",
                                            apply: () => {
                                                'use strict';
                                                const TU = window.TU || {};
                                                const W = TU.WeatherCanvasFX;
                                                if (!W || !W.prototype) return;
                                                if ((window.TU && window.TU.PatchManager) ? !window.TU.PatchManager.once('tu_weather_rain_visible_fix_v1', null) : W.prototype.__tu_weather_rain_visible_fix_v1) return;

                                                // 1) Ensure the weather overlay canvas is NOT hidden (some builds hid it under reduced-motion)
                                                try {
                                                    const st = document.createElement('style');
                                                    st.setAttribute('data-tu-patch', 'tu_weather_rain_visible_fix_v1');
                                                    st.textContent = `
            #weatherfx{ display:block !important; opacity:1 !important; }
            .reduced-motion #weatherfx{ display:block !important; opacity:1 !important; }
          `;
                                                    document.head && document.head.appendChild(st);
                                                } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                                // Helper: get 2D ctx with maximum compatibility (some browsers return null when passing options)
                                                function get2dCtx(canvas) {
                                                    if (!canvas || !canvas.getContext) return null;
                                                    try {
                                                        return canvas.getContext('2d', { alpha: true }) || canvas.getContext('2d', { willReadFrequently: true });
                                                    } catch (e) {
                                                        try { return canvas.getContext('2d', { willReadFrequently: true }); } catch (_) { return null; }
                                                    }
                                                }

                                                // 2) Ensure WeatherCanvasFX always has a valid ctx (fallback to getContext('2d', { willReadFrequently: true }) without options)
                                                if (!W.prototype._ensure2d) {
                                                    W.prototype._ensure2d = function () {
                                                        if (this.ctx) return true;
                                                        this.ctx = get2dCtx(this.canvas);
                                                        if (this.ctx) {
                                                            try { this.ctx.imageSmoothingEnabled = false; } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                        }
                                                        return !!this.ctx;
                                                    };
                                                }

                                                // 3) More robust pattern builders (use ctx fallback on OffscreenCanvas / old WebViews)
                                                const _mk = (typeof W.prototype._makeOffscreenCanvas === 'function')
                                                    ? W.prototype._makeOffscreenCanvas
                                                    : function (w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

                                                W.prototype._ensureRainPattern = function () {
                                                    if (!this._ensure2d || !this._ensure2d()) return;
                                                    const ctxOut = this.ctx;
                                                    if (!ctxOut) return;

                                                    const tile = (this._dpr > 1.25) ? 512 : 256;
                                                    if (this._rain && this._rain.pattern && this._rain.size === tile) return;

                                                    const c = _mk.call(this, tile, tile);
                                                    const g = get2dCtx(c);
                                                    if (!g) return;

                                                    g.setTransform(1, 0, 0, 1, 0, 0);
                                                    g.clearRect(0, 0, tile, tile);

                                                    // Draw diagonal rain streaks (one-time cost)
                                                    const rand = (typeof this._rand01 === 'function') ? () => this._rand01() : () => Math.random();
                                                    const count = Math.max(220, (tile === 512 ? 420 : 260));
                                                    g.lineCap = 'round';

                                                    for (let i = 0; i < count; i++) {
                                                        const x = rand() * tile;
                                                        const y = rand() * tile;
                                                        const len = 18 + rand() * 46;
                                                        const lw = 0.55 + rand() * 0.95;

                                                        // Around 78deg (down-right)
                                                        const ang = (Math.PI / 180) * (74 + rand() * 10);
                                                        const dx = Math.cos(ang) * len;
                                                        const dy = Math.sin(ang) * len;

                                                        const grad = g.createLinearGradient(x, y, x + dx, y + dy);
                                                        grad.addColorStop(0.00, 'rgba(180,220,255,0.00)');
                                                        grad.addColorStop(0.55, 'rgba(180,220,255,0.20)');
                                                        grad.addColorStop(1.00, 'rgba(180,220,255,0.85)');

                                                        g.strokeStyle = grad;
                                                        g.lineWidth = lw;
                                                        g.beginPath();
                                                        g.moveTo(x, y);
                                                        g.lineTo(x + dx, y + dy);
                                                        g.stroke();
                                                    }

                                                    let p = null;
                                                    try { p = ctxOut.createPattern(c, 'repeat'); } catch (_) { p = null; }
                                                    if (!p) return;

                                                    this._rain = this._rain || { tile: null, ctx: null, pattern: null, size: 0, ox: 0, oy: 0 };
                                                    this._rain.tile = c;
                                                    this._rain.ctx = g;
                                                    this._rain.pattern = p;
                                                    this._rain.size = tile;
                                                    this._rain.ox = 0;
                                                    this._rain.oy = 0;
                                                };

                                                W.prototype._ensureSnowPattern = function () {
                                                    if (!this._ensure2d || !this._ensure2d()) return;
                                                    const ctxOut = this.ctx;
                                                    if (!ctxOut) return;

                                                    const tile = (this._dpr > 1.25) ? 512 : 256;
                                                    if (this._snow && this._snow.pattern && this._snow.size === tile) return;

                                                    const c = _mk.call(this, tile, tile);
                                                    const g = get2dCtx(c);
                                                    if (!g) return;

                                                    g.setTransform(1, 0, 0, 1, 0, 0);
                                                    g.clearRect(0, 0, tile, tile);

                                                    const rand = (typeof this._rand01 === 'function') ? () => this._rand01() : () => Math.random();
                                                    const count = Math.max(160, (tile === 512 ? 320 : 220));

                                                    for (let i = 0; i < count; i++) {
                                                        const x = rand() * tile;
                                                        const y = rand() * tile;
                                                        const r = 0.6 + rand() * 1.8;

                                                        // soft snow dot
                                                        const grad = g.createRadialGradient(x, y, 0, x, y, r);
                                                        grad.addColorStop(0.00, 'rgba(255,255,255,0.85)');
                                                        grad.addColorStop(1.00, 'rgba(255,255,255,0.00)');

                                                        g.fillStyle = grad;
                                                        g.beginPath();
                                                        g.arc(x, y, r, 0, Math.PI * 2);
                                                        g.fill();
                                                    }

                                                    let p = null;
                                                    try { p = ctxOut.createPattern(c, 'repeat'); } catch (_) { p = null; }
                                                    if (!p) return;

                                                    this._snow = this._snow || { tile: null, ctx: null, pattern: null, size: 0, ox: 0, oy: 0 };
                                                    this._snow.tile = c;
                                                    this._snow.ctx = g;
                                                    this._snow.pattern = p;
                                                    this._snow.size = tile;
                                                    this._snow.ox = 0;
                                                    this._snow.oy = 0;
                                                };

                                                // 4) Fallback draw (if pattern creation fails on some devices)
                                                W.prototype._drawRainFallback = function (intensity, dtMs, isThunder) {
                                                    if (!this._ensure2d || !this._ensure2d()) return;
                                                    const ctx = this.ctx;
                                                    if (!ctx) return;

                                                    const w = this._wPx || (this.canvas ? this.canvas.width : 0);
                                                    const h = this._hPx || (this.canvas ? this.canvas.height : 0);
                                                    if (!w || !h) return;

                                                    const rand = (typeof this._rand01 === 'function') ? () => this._rand01() : () => Math.random();
                                                    const dt = (dtMs || 0) / 1000;
                                                    const speed = (isThunder ? 1600 : 1250) * (0.55 + 0.85 * Math.min(1, Math.max(0, intensity))) * (this._dpr || 1);

                                                    // Advance a rolling offset so rain "moves"
                                                    this._rain = this._rain || { ox: 0, oy: 0 };
                                                    this._rain.oy = (this._rain.oy + speed * dt) % (h + 1);
                                                    this._rain.ox = (this._rain.ox + speed * 0.18 * dt) % (w + 1);

                                                    const n = Math.max(60, Math.min(240, (80 + intensity * 220) | 0));
                                                    const alpha = (0.08 + 0.22 * intensity) * (isThunder ? 1.10 : 1.0);

                                                    ctx.save();
                                                    ctx.globalCompositeOperation = 'source-over';
                                                    ctx.globalAlpha = alpha;
                                                    ctx.strokeStyle = 'rgba(190,225,255,0.9)';
                                                    ctx.lineCap = 'round';

                                                    for (let i = 0; i < n; i++) {
                                                        const x = ((rand() * (w + 200)) - 100 + (this._rain.ox || 0)) % (w + 200) - 100;
                                                        const y = ((rand() * (h + 200)) - 100 + (this._rain.oy || 0)) % (h + 200) - 100;

                                                        const len = 10 + rand() * 22;
                                                        const lw = 0.7 + rand() * 1.1;
                                                        const dx = len * 0.30;
                                                        const dy = len * 1.00;

                                                        ctx.lineWidth = lw;
                                                        ctx.beginPath();
                                                        ctx.moveTo(x, y);
                                                        ctx.lineTo(x + dx, y + dy);
                                                        ctx.stroke();
                                                    }
                                                    ctx.restore();
                                                };

                                                W.prototype._drawSnowFallback = function (intensity, dtMs) {
                                                    if (!this._ensure2d || !this._ensure2d()) return;
                                                    const ctx = this.ctx;
                                                    if (!ctx) return;

                                                    const w = this._wPx || (this.canvas ? this.canvas.width : 0);
                                                    const h = this._hPx || (this.canvas ? this.canvas.height : 0);
                                                    if (!w || !h) return;

                                                    const rand = (typeof this._rand01 === 'function') ? () => this._rand01() : () => Math.random();
                                                    const dt = (dtMs || 0) / 1000;

                                                    this._snow = this._snow || { ox: 0, oy: 0 };
                                                    const speed = 280 * (0.35 + 0.8 * Math.min(1, Math.max(0, intensity))) * (this._dpr || 1);
                                                    this._snow.oy = (this._snow.oy + speed * dt) % (h + 1);
                                                    this._snow.ox = (this._snow.ox + speed * 0.12 * dt) % (w + 1);

                                                    const n = Math.max(40, Math.min(180, (60 + intensity * 180) | 0));
                                                    const alpha = 0.10 + 0.25 * intensity;

                                                    ctx.save();
                                                    ctx.globalCompositeOperation = 'source-over';
                                                    ctx.globalAlpha = alpha;
                                                    ctx.fillStyle = 'rgba(255,255,255,0.95)';

                                                    for (let i = 0; i < n; i++) {
                                                        const x = ((rand() * (w + 200)) - 100 + (this._snow.ox || 0)) % (w + 200) - 100;
                                                        const y = ((rand() * (h + 200)) - 100 + (this._snow.oy || 0)) % (h + 200) - 100;
                                                        const r = 0.7 + rand() * 1.9;
                                                        ctx.beginPath();
                                                        ctx.arc(x, y, r, 0, Math.PI * 2);
                                                        ctx.fill();
                                                    }
                                                    ctx.restore();
                                                };

                                                // 5) Wrap drawRain/drawSnow: if the pattern path fails, use fallback so "只有声音没画面" never happens
                                                const _origDrawRain = W.prototype.drawRain;
                                                W.prototype.drawRain = function (intensity, dtMs, isThunder) {
                                                    if (!this._ensure2d || !this._ensure2d()) return;
                                                    try { if (typeof _origDrawRain === 'function') _origDrawRain.call(this, intensity, dtMs, isThunder); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    if (!this._rain || !this._rain.pattern) {
                                                        try { this._drawRainFallback(intensity, dtMs, isThunder); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    }
                                                };

                                                const _origDrawSnow = W.prototype.drawSnow;
                                                W.prototype.drawSnow = function (intensity, dtMs) {
                                                    if (!this._ensure2d || !this._ensure2d()) return;
                                                    try { if (typeof _origDrawSnow === 'function') _origDrawSnow.call(this, intensity, dtMs); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    if (!this._snow || !this._snow.pattern) {
                                                        try { this._drawSnowFallback(intensity, dtMs); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    }
                                                };

                                                // 6) Override render: do NOT early-return just because of reduced-motion; instead render with slower motion.
                                                W.prototype.render = function (weather, renderer) {
                                                    if (!this.canvas) return;
                                                    if (!this._ensure2d || !this._ensure2d()) return;

                                                    const reduced = !!(document.documentElement && document.documentElement.classList.contains('reduced-motion'));
                                                    const motionScale = reduced ? 0.15 : 1.0;
                                                    const densityScale = reduced ? 0.75 : 1.0;

                                                    // Keep size synced to main renderer
                                                    try { this.resizeLike(renderer); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                                    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
                                                    let dtMs = now - (this._lastNow || now);
                                                    if (!Number.isFinite(dtMs)) dtMs = 0;
                                                    if (dtMs < 0) dtMs = 0;
                                                    if (dtMs > 200) dtMs = 200;
                                                    this._lastNow = now;
                                                    dtMs *= motionScale;

                                                    const w = weather || {};
                                                    const type = (w.type || 'clear').toString();
                                                    const intensity = (Number(w.intensity) || 0) * densityScale;
                                                    const lightning = Number(w.lightning) || 0;

                                                    // If nothing to draw, clear once then stop touching the canvas
                                                    if (intensity <= 0.001 && lightning <= 0.001) {
                                                        if (this._hadFx) {
                                                            const ctx = this.ctx;
                                                            ctx.setTransform(1, 0, 0, 1, 0, 0);
                                                            ctx.clearRect(0, 0, (this._wPx || this.canvas.width), (this._hPx || this.canvas.height));
                                                            this._hadFx = false;
                                                        }
                                                        this._prevLightning = lightning;
                                                        return;
                                                    }

                                                    this._hadFx = true;

                                                    const ctx = this.ctx;
                                                    const wPx = this._wPx || this.canvas.width;
                                                    const hPx = this._hPx || this.canvas.height;

                                                    // Clear overlay each frame when active (transparent canvas)
                                                    ctx.setTransform(1, 0, 0, 1, 0, 0);
                                                    ctx.clearRect(0, 0, wPx, hPx);

                                                    if ((type === 'rain' || type === 'thunder') && intensity > 0.01) {
                                                        this.drawRain(intensity, dtMs, type === 'thunder');
                                                    } else if (type === 'snow' && intensity > 0.01) {
                                                        this.drawSnow(intensity, dtMs);
                                                    }

                                                    if (lightning > 0.001) {
                                                        this.drawLightning(lightning, dtMs);
                                                    } else if (this._bolt && this._bolt.life > 0) {
                                                        // Let bolt fade out naturally even if lightning param drops fast
                                                        this.drawLightning(Math.max(0, this._prevLightning * 0.8), dtMs);
                                                    }

                                                    this._prevLightning = lightning;
                                                };
                                            }
                                        }); try { __p && __p.apply && __p.apply(); } catch (e) { console.warn('[TU merge] patch apply failed', __p && __p.id, e); }
                                    })();
                                })();



// --- Patch block 14 (from line ~21228) ---
(() => {
                                    const TU = window.TU || {};
                                    (function () {
                                        const __p = ({
                                            id: 'tu_acid_rain_hazard_v1',
                                            order: 100,
                                            description: "酸雨危害机制（v1）",
                                            apply: () => {
                                                'use strict';
                                                if (window.__TU_ACID_RAIN_HAZARD_V1__) return;
                                                window.__TU_ACID_RAIN_HAZARD_V1__ = true;

                                                const TU = window.TU || {};
                                                const Game = TU.Game;
                                                const Player = TU.Player;
                                                const UIManager = TU.UIManager;
                                                const WeatherCanvasFX = TU.WeatherCanvasFX;

                                                if (!Game || !Game.prototype) return;

                                                const ACID_CHANCE = 0.30;          // 30% chance when rain starts
                                                const ACID_MIN_INTENSITY = 0.06;   // below this, no damage / no strong effects
                                                const SHELTER_CHECK_MS = 120;      // shelter raycast throttling
                                                const DMG_INTERVAL_MIN = 250;      // ms
                                                const DMG_INTERVAL_MAX = 1050;     // ms

                                                // ───────────────────────── CSS & overlay element ─────────────────────────
                                                function ensureStyle() {
                                                    try {
                                                        if (document.getElementById('tu-acid-rain-style')) return;
                                                        const st = document.createElement('style');
                                                        st.id = 'tu-acid-rain-style';
                                                        st.textContent = `
              /* Acid rain damage flash overlay */
              #damage-flash{
                position: fixed;
                inset: 0;
                pointer-events: none;
                z-index: 80; /* above weatherfx (55), below UI (100) */
                opacity: 0;
                background: radial-gradient(circle at 50% 45%,
                  rgba(255, 90, 90, 0.22),
                  rgba(0, 0, 0, 0)
                );
                mix-blend-mode: screen;
              }
              #damage-flash.acid{
                background: radial-gradient(circle at 50% 45%,
                  rgba(0, 255, 140, 0.20),
                  rgba(0, 0, 0, 0)
                );
              }
              #damage-flash.flash{
                animation: tuDamageFlash 0.28s ease-out 1;
              }
              @keyframes tuDamageFlash{
                0%{ opacity: 0; }
                28%{ opacity: 1; }
                100%{ opacity: 0; }
              }

              /* Health bar feedback when taking damage */
              .stat-bar.hurt-acid{
                animation: tuHurtShake 0.28s ease-out 1;
                border-color: rgba(0, 255, 140, 0.55) !important;
                box-shadow: 0 0 0 2px rgba(0, 255, 140, 0.25), var(--shadow);
              }
              .stat-bar.hurt-acid .fill{
                filter: brightness(1.25) saturate(1.35);
              }
              @keyframes tuHurtShake{
                0%{ transform: translateX(0) scale(1); }
                25%{ transform: translateX(-2px) scale(1.06); }
                55%{ transform: translateX(2px) scale(1.04); }
                100%{ transform: translateX(0) scale(1); }
              }
            `;
                                                        document.head && document.head.appendChild(st);
                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                }

                                                function ensureDamageFlashEl() {
                                                    try {
                                                        let el = document.getElementById('damage-flash');
                                                        if (el) return el;
                                                        el = document.createElement('div');
                                                        el.id = 'damage-flash';
                                                        document.body && document.body.appendChild(el);
                                                        return el;
                                                    } catch (_) {
                                                        return null;
                                                    }
                                                }

                                                ensureStyle();
                                                const damageFlashEl = ensureDamageFlashEl();

                                                // ───────────────────────── UI: flash damage feedback ─────────────────────────
                                                if (UIManager && UIManager.prototype && !UIManager.prototype.flashDamage) {
                                                    UIManager.prototype.flashDamage = function (kind) {
                                                        try {
                                                            const isAcid = (kind === 'acid' || kind === 'acidRain');
                                                            const bar = this.healthFillEl && this.healthFillEl.closest ? this.healthFillEl.closest('.stat-bar') : null;
                                                            if (bar) {
                                                                // restart animation
                                                                bar.classList.remove('hurt-acid');
                                                                if (isAcid) {
                                                                    // force reflow once (only on damage, not per-frame)
                                                                    void bar.offsetWidth;
                                                                    bar.classList.add('hurt-acid');
                                                                }
                                                            }
                                                        } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    };
                                                }

                                                // ───────────────────────── Player: simple hurt flash (render overlay) ─────────────────────────
                                                if (Player && Player.prototype && !Player.prototype.__tuAcidRainHurtFlash) {
                                                    Player.prototype.__tuAcidRainHurtFlash = true;

                                                    const _update = Player.prototype.update;
                                                    if (typeof _update === 'function') {
                                                        Player.prototype.update = function (input, world, dt) {
                                                            // 防御性参数检查
                                                            if (!world) {
                                                                console.warn('[Player.update] World not provided');
                                                                return;
                                                            }
                                                            if (typeof dt !== 'number' || dt <= 0) {
                                                                console.warn(`[Player.update] Invalid dt: ${dt}`);
                                                                dt = 16.67;
                                                            }

                                                            _update.call(this, input, world, dt);
                                                            const d = Math.min(50, Math.max(0, Number(dt) || 0));
                                                            if (this._hurtFlashMs > 0) {
                                                                this._hurtFlashMs = Math.max(0, this._hurtFlashMs - d);
                                                            }
                                                        };
                                                    }

                                                    const _render = Player.prototype.render;
                                                    if (typeof _render === 'function') {
                                                        Player.prototype.render = function (ctx, cam) {
                                                            _render.call(this, ctx, cam);
                                                            const ms = Number(this._hurtFlashMs) || 0;
                                                            if (ms <= 0 || !ctx || !cam) return;

                                                            const t = Math.min(1, ms / 240);
                                                            const sx = Math.floor(this.x - cam.x);
                                                            const sy = Math.floor(this.y - cam.y);

                                                            ctx.save();
                                                            try { ctx.setTransform(1, 0, 0, 1, 0, 0); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                            ctx.globalAlpha = 0.28 * t;
                                                            ctx.globalCompositeOperation = 'screen';
                                                            ctx.fillStyle = (this._hurtKind === 'acid') ? 'rgba(0,255,140,0.75)' : 'rgba(255,90,90,0.75)';
                                                            // slightly larger than hitbox for visibility
                                                            ctx.fillRect(sx - 2, sy - 2, (this.w | 0) + 4, (this.h | 0) + 4);
                                                            ctx.globalAlpha = 1;
                                                            ctx.globalCompositeOperation = 'source-over';
                                                            ctx.restore();
                                                        };
                                                    }
                                                }

                                                // ───────────────────────── WeatherCanvasFX: green rain variant when acid ─────────────────────────
                                                if (WeatherCanvasFX && WeatherCanvasFX.prototype && !WeatherCanvasFX.prototype.__tuAcidRainGreen) {
                                                    WeatherCanvasFX.prototype.__tuAcidRainGreen = true;

                                                    // Helper: robust ctx getter (some browsers dislike passing options)
                                                    function get2dCtx(canvas) {
                                                        if (!canvas || !canvas.getContext) return null;
                                                        try { return canvas.getContext('2d', { alpha: true }) || canvas.getContext('2d', { willReadFrequently: true }); } catch (e) {
                                                            try { return canvas.getContext('2d', { willReadFrequently: true }); } catch (_) { return null; }
                                                        }
                                                    }

                                                    // Ensure acid rain pattern cache slot exists
                                                    function acidSlot(self) {
                                                        if (!self._rainAcid) self._rainAcid = { tile: null, ctx: null, pattern: null, size: 0, ox: 0, oy: 0 };
                                                        return self._rainAcid;
                                                    }

                                                    // Invalidate acid cache on resize (pattern is ctx-bound)
                                                    const _resizeLike = WeatherCanvasFX.prototype.resizeLike;
                                                    if (typeof _resizeLike === 'function') {
                                                        WeatherCanvasFX.prototype.resizeLike = function (renderer) {
                                                            const oldW = this.canvas ? this.canvas.width : 0;
                                                            const oldH = this.canvas ? this.canvas.height : 0;
                                                            _resizeLike.call(this, renderer);
                                                            const nw = this.canvas ? this.canvas.width : 0;
                                                            const nh = this.canvas ? this.canvas.height : 0;
                                                            if (nw !== oldW || nh !== oldH) {
                                                                const s = acidSlot(this);
                                                                s.pattern = null; s.tile = null; s.size = 0; s.ox = 0; s.oy = 0;
                                                            }
                                                        };
                                                    }

                                                    // Build a green rain pattern (same performance profile as normal rain)
                                                    WeatherCanvasFX.prototype._ensureAcidRainPattern = function () {
                                                        // If the fixed patch installed _ensure2d, use it (it also restores ctx on old browsers)
                                                        if (typeof this._ensure2d === 'function') {
                                                            if (!this._ensure2d()) return;
                                                        }
                                                        const ctxOut = this.ctx;
                                                        if (!ctxOut) return;

                                                        const tile = (this._dpr > 1.25) ? 512 : 256;
                                                        const slot = acidSlot(this);
                                                        if (slot.pattern && slot.size === tile) return;

                                                        const mk = (typeof this._makeOffscreenCanvas === 'function')
                                                            ? (w, h) => this._makeOffscreenCanvas(w, h)
                                                            : (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

                                                        const c = mk(tile, tile);
                                                        const g = get2dCtx(c);
                                                        if (!g) return;

                                                        g.setTransform(1, 0, 0, 1, 0, 0);
                                                        g.clearRect(0, 0, tile, tile);

                                                        // Use deterministic RNG if available
                                                        const rand = (typeof this._rand01 === 'function') ? () => this._rand01() : () => Math.random();
                                                        const count = Math.max(220, (tile === 512 ? 420 : 260));

                                                        g.lineCap = 'round';

                                                        // Draw diagonal streaks with green gradient (one-time cost)
                                                        for (let i = 0; i < count; i++) {
                                                            const x = rand() * tile;
                                                            const y = rand() * tile;
                                                            const len = 18 + rand() * 46;
                                                            const lw = 0.55 + rand() * 0.95;

                                                            const ang = (Math.PI / 180) * (74 + rand() * 10);
                                                            const dx = Math.cos(ang) * len;
                                                            const dy = Math.sin(ang) * len;

                                                            const grad = g.createLinearGradient(x, y, x + dx, y + dy);
                                                            grad.addColorStop(0.00, 'rgba(0,255,140,0.00)');
                                                            grad.addColorStop(0.55, 'rgba(0,255,140,0.22)');
                                                            grad.addColorStop(1.00, 'rgba(0,255,140,0.85)');

                                                            g.strokeStyle = grad;
                                                            g.lineWidth = lw;
                                                            g.beginPath();
                                                            g.moveTo(x, y);
                                                            g.lineTo(x + dx, y + dy);
                                                            g.stroke();
                                                        }

                                                        let p = null;
                                                        try { p = ctxOut.createPattern(c, 'repeat'); } catch (_) { p = null; }
                                                        if (!p) return;

                                                        slot.tile = c;
                                                        slot.ctx = g;
                                                        slot.pattern = p;
                                                        slot.size = tile;
                                                        slot.ox = 0;
                                                        slot.oy = 0;
                                                    };

                                                    // Use acid pattern when the render wrapper marked it as acid rain
                                                    const _render = WeatherCanvasFX.prototype.render;
                                                    if (typeof _render === 'function') {
                                                        WeatherCanvasFX.prototype.render = function (weather, renderer) {
                                                            this._tuIsAcidRain = !!(weather && weather.acid);
                                                            return _render.call(this, weather, renderer);
                                                        };
                                                    }

                                                    // Override drawRain to optionally use acid pattern (no extra draw calls)
                                                    const _drawRain = WeatherCanvasFX.prototype.drawRain;
                                                    WeatherCanvasFX.prototype.drawRain = function (intensity, dtMs, isThunder) {
                                                        const useAcid = !!this._tuIsAcidRain;
                                                        if (!this.ctx) return;

                                                        if (useAcid) this._ensureAcidRainPattern();
                                                        else if (typeof this._ensureRainPattern === 'function') this._ensureRainPattern();

                                                        const rain = useAcid ? acidSlot(this) : this._rain;
                                                        if (!rain || !rain.pattern) {
                                                            // fallback to original if something went wrong
                                                            if (!useAcid && typeof _drawRain === 'function') return _drawRain.call(this, intensity, dtMs, isThunder);
                                                            return;
                                                        }

                                                        const ctx = this.ctx;
                                                        const w = this._wPx, h = this._hPx;
                                                        const tile = rain.size | 0;
                                                        if (!tile) return;

                                                        const it = Math.min(1, Math.max(0, Number(intensity) || 0));
                                                        const base = ((isThunder ? 1400 : 1100) * (this._dpr || 1));
                                                        const speed = base * (0.55 + 0.85 * it);

                                                        const dt = (Number(dtMs) || 0) / 1000;
                                                        rain.oy = (rain.oy + speed * dt) % tile;
                                                        rain.ox = (rain.ox + speed * 0.18 * dt) % tile;

                                                        const ox = rain.ox;
                                                        const oy = rain.oy;

                                                        const aBase = (0.10 + 0.28 * it) * (isThunder ? 1.10 : 1.0);

                                                        ctx.globalCompositeOperation = 'source-over';
                                                        ctx.fillStyle = rain.pattern;

                                                        // Far layer
                                                        ctx.globalAlpha = aBase * 0.55;
                                                        ctx.setTransform(1, 0, 0, 1, -ox * 0.65, -oy * 0.65);
                                                        ctx.fillRect(0, 0, w + tile, h + tile);

                                                        // Near layer
                                                        ctx.globalAlpha = aBase;
                                                        ctx.setTransform(1, 0, 0, 1, -ox, -oy);
                                                        ctx.fillRect(0, 0, w + tile, h + tile);

                                                        ctx.setTransform(1, 0, 0, 1, 0, 0);
                                                        ctx.globalAlpha = 1;
                                                    };
                                                }

                                                // ───────────────────────── Weather logic: decide acid rain (30%) when rain starts ─────────────────────────
                                                if (!Game.prototype.__tuAcidRainWeatherLogic) {
                                                    Game.prototype.__tuAcidRainWeatherLogic = true;

                                                    const _updateWeather = Game.prototype._updateWeather;
                                                    if (typeof _updateWeather === 'function') {
                                                        Game.prototype._updateWeather = function (dtMs) {
                                                            _updateWeather.call(this, dtMs);

                                                            const w = this.weather;
                                                            if (!w) return;

                                                            const inRainDomain = (w.type === 'rain' || w.type === 'thunder');
                                                            const wasInRain = !!this._tuWasInRainDomain;

                                                            if (inRainDomain && !wasInRain) {
                                                                // New rain event => roll acid chance
                                                                let r = Math.random();
                                                                try {
                                                                    const rng = this._weatherRng;
                                                                    if (typeof rng === 'function') r = rng();
                                                                } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                                                w.acid = (r < ACID_CHANCE);

                                                                if (w.acid) {
                                                                    try { if (typeof Toast !== 'undefined' && Toast && Toast.show) Toast.show('☣️ 酸雨降临！躲到遮挡物下避免伤害', 1800); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                                }
                                                            } else if (!inRainDomain) {
                                                                w.acid = false;
                                                            } else {
                                                                // staying in rain domain => keep previous
                                                                if (typeof w.acid !== 'boolean') w.acid = !!this._tuAcidWasOn;
                                                            }

                                                            this._tuWasInRainDomain = inRainDomain;
                                                            this._tuAcidWasOn = !!w.acid;

                                                            // Optional: let CSS react if you want (debug / future UI)
                                                            try { document.body && document.body.classList.toggle('weather-acid', inRainDomain && !!w.acid); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                        };
                                                    }
                                                }

                                                // ───────────────────────── Acid rain damage (only if exposed to sky) ─────────────────────────
                                                function isSolid(blockId) {
                                                    try {
                                                        if (typeof BLOCK_SOLID !== 'undefined' && BLOCK_SOLID && BLOCK_SOLID[blockId]) return true;
                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    try {
                                                        const bs = TU && TU.BLOCK_SOLID;
                                                        if (bs && bs[blockId]) return true;
                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    return false;
                                                }

                                                // Blocks that count as "cover" even if not solid (platforms, leaves, etc.)
                                                const __TU_RAIN_COVER_IDS__ = (() => {
                                                    try {
                                                        if (typeof BLOCK !== 'undefined' && BLOCK) {
                                                            return new Set([
                                                                BLOCK.LEAVES, BLOCK.PALM_LEAVES, BLOCK.CHERRY_LEAVES, BLOCK.PINE_LEAVES,
                                                                BLOCK.LIVING_LEAF, BLOCK.MAHOGANY_LEAVES,
                                                                BLOCK.PLATFORMS_WOOD, BLOCK.PLATFORMS_STONE, BLOCK.PLATFORMS_METAL
                                                            ]);
                                                        }
                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    return null;
                                                })();

                                                function blocksRain(id) {
                                                    if (isSolid(id)) return true;
                                                    const set = __TU_RAIN_COVER_IDS__;
                                                    if (set && set.has(id)) return true;

                                                    // Fallback: match by Chinese block name ("叶" / "平台")
                                                    try {
                                                        if (typeof BLOCK_META !== 'undefined' && BLOCK_META && BLOCK_META[id] && BLOCK_META[id].name) {
                                                            const n = BLOCK_META[id].name;
                                                            if (n.indexOf('叶') !== -1 || n.indexOf('平台') !== -1) return true;
                                                        }
                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    return false;
                                                }

                                                function isShelteredFromRain(game) {
                                                    const world = game && game.world;
                                                    const p = game && game.player;
                                                    const ts = (typeof CONFIG !== 'undefined' && CONFIG && CONFIG.TILE_SIZE) ? CONFIG.TILE_SIZE : 16;
                                                    if (!world || !world.tiles || !p) return true;

                                                    const tiles = world.tiles;
                                                    const wW = world.w || tiles.length || 0;
                                                    if (wW <= 0) return true;

                                                    const AIR = (typeof BLOCK !== 'undefined' && BLOCK && typeof BLOCK.AIR !== 'undefined') ? BLOCK.AIR : 0;

                                                    const left = Math.floor(p.x / ts);
                                                    const right = Math.floor((p.x + p.w - 1) / ts);
                                                    const topY = Math.floor(p.y / ts) - 1;

                                                    if (topY <= 0) return false; // head is at/above top => exposed

                                                    // Rain can hit if ANY column above the player's width is open to sky
                                                    for (let tx = left; tx <= right; tx++) {
                                                        if (tx < 0 || tx >= wW) continue;
                                                        const col = tiles[tx];
                                                        if (!col) continue;

                                                        let blocked = false;
                                                        for (let ty = topY; ty >= 0; ty--) {
                                                            const id = col[ty];
                                                            if (id !== AIR && blocksRain(id)) { blocked = true; break; }
                                                        }
                                                        if (!blocked) return false;
                                                    }
                                                    return true;
                                                }

                                                function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

                                                function ensureFlash(game, kind) {
                                                    const el = (game && game._tuDamageFlashEl) || damageFlashEl || document.getElementById('damage-flash');
                                                    if (!el) return;
                                                    try {
                                                        if (game) game._tuDamageFlashEl = el;
                                                        el.classList.toggle('acid', kind === 'acid' || kind === 'acidRain');
                                                        el.classList.remove('flash');
                                                        void el.offsetWidth;
                                                        el.classList.add('flash');
                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                }

                                                function applyDamage(game, amount, kind) {
                                                    const p = game && game.player;
                                                    if (!p) return;

                                                    const dmg = Math.max(0, amount | 0);
                                                    if (!dmg) return;

                                                    // Apply damage
                                                    p.health = Math.max(0, (p.health | 0) - dmg);

                                                    // Feedback (UI + flash + haptic)
                                                    p._hurtFlashMs = 240;
                                                    p._hurtKind = (kind === 'acidRain') ? 'acid' : (kind || 'acid');

                                                    try { if (game.ui && typeof game.ui.flashDamage === 'function') game.ui.flashDamage(p._hurtKind); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    ensureFlash(game, p._hurtKind);
                                                    try { if (typeof game._haptic === 'function') game._haptic(8); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                                    // Death / respawn (simple)
                                                    if (p.health <= 0) {
                                                        try { if (typeof Toast !== 'undefined' && Toast && Toast.show) Toast.show('💀 你被酸雨腐蚀了…', 1500); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                        p.health = p.maxHealth | 0;
                                                        if (game._tuSpawnPoint) {
                                                            p.x = game._tuSpawnPoint.x;
                                                            p.y = game._tuSpawnPoint.y;
                                                        }
                                                        p.vx = 0; p.vy = 0;
                                                    }
                                                }

                                                // Store spawn point after init
                                                if (!Game.prototype.__tuAcidRainSpawnPoint) {
                                                    Game.prototype.__tuAcidRainSpawnPoint = true;
                                                    const _init = Game.prototype.init;
                                                    if (typeof _init === 'function') {
                                                        Game.prototype.init = async function (...args) {
                                                            const r = await _init.apply(this, args);
                                                            try {
                                                                if (this.player && (this._tuSpawnPoint == null)) {
                                                                    this._tuSpawnPoint = { x: this.player.x, y: this.player.y };
                                                                }
                                                            } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                            return r;
                                                        };
                                                    }
                                                }

                                                // Damage tick in update
                                                if (!Game.prototype.__tuAcidRainDamageTick) {
                                                    Game.prototype.__tuAcidRainDamageTick = true;

                                                    Game.prototype._tuUpdateAcidRainDamage = function (dtMs) {
                                                        const w = this.weather;
                                                        const p = this.player;
                                                        if (!w || !p) return false;

                                                        const inRainDomain = (w.type === 'rain' || w.type === 'thunder');
                                                        const acid = !!w.acid;
                                                        const it = clamp01(Number(w.intensity) || 0);

                                                        if (!inRainDomain || !acid || it < ACID_MIN_INTENSITY) {
                                                            this._tuAcidDmgAcc = 0;
                                                            this._tuShelterAcc = 0;
                                                            this._tuSheltered = true;
                                                            return false;
                                                        }

                                                        // Shelter check (throttled)
                                                        this._tuShelterAcc = (this._tuShelterAcc || 0) + (Number(dtMs) || 0);
                                                        if (this._tuShelterAcc >= SHELTER_CHECK_MS || this._tuSheltered === undefined) {
                                                            this._tuShelterAcc = 0;
                                                            this._tuSheltered = isShelteredFromRain(this);
                                                        }

                                                        if (this._tuSheltered) {
                                                            this._tuAcidDmgAcc = 0; // don't "bank" damage while protected
                                                            return false;
                                                        }

                                                        // Damage interval scales with intensity
                                                        const interval = Math.max(DMG_INTERVAL_MIN, Math.min(DMG_INTERVAL_MAX, DMG_INTERVAL_MAX - 650 * it));
                                                        this._tuAcidDmgAcc = (this._tuAcidDmgAcc || 0) + (Number(dtMs) || 0);

                                                        let didDamage = false;
                                                        while (this._tuAcidDmgAcc >= interval) {
                                                            this._tuAcidDmgAcc -= interval;
                                                            const dmg = 1 + (it > 0.82 ? 1 : 0);
                                                            applyDamage(this, dmg, 'acidRain');
                                                            didDamage = true;
                                                        }
                                                        return didDamage;
                                                    };

                                                    const _update = Game.prototype.update;
                                                    if (typeof _update === 'function') {
                                                        Game.prototype.update = function (dt) {
                                                            _update.call(this, dt);
                                                            try {
                                                                const d = Math.min(50, Math.max(0, Number(dt) || 0));
                                                                const did = this._tuUpdateAcidRainDamage(d);
                                                                // Ensure UI reflects health change immediately (only when damage happened)
                                                                if (did && this.ui && typeof this.ui.updateStats === 'function') this.ui.updateStats();
                                                            } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                        };
                                                    }
                                                }
                                            }
                                        }); try { __p && __p.apply && __p.apply(); } catch (e) { console.warn('[TU merge] patch apply failed', __p && __p.id, e); }
                                    })();
                                })();



// --- Patch block 15 (from line ~22780) ---
(() => {
                                    // 防止 toast 无限刷屏
                                    let lastAt = 0;
                                    let lastMsg = '';
                                    const safeToast = (msg) => {
                                        const now = Date.now();
                                        const m = String(msg || '未知错误');
                                        if (m === lastMsg && (now - lastAt) < 1500) return;
                                        lastAt = now;
                                        lastMsg = m;
                                        try { if (typeof Toast !== 'undefined' && Toast && Toast.show) Toast.show(m, 2600); }
                                        catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                    };

                                    window.addEventListener('error', (ev) => {
                                        try {
                                            const msg = ev && ev.message ? ev.message : '运行时错误';
                                            safeToast('⚠️ ' + msg);
                                            // 打印更完整的堆栈，方便排查
                                            if (ev && ev.error) console.error(ev.error);
                                            else console.error(ev);
                                        } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                    });

                                    window.addEventListener('unhandledrejection', (ev) => {
                                        try {
                                            const r = ev && ev.reason;
                                            const msg = (r && (r.message || r.toString())) || '未处理的异步错误';
                                            safeToast('⚠️ ' + msg);
                                            console.error(r || ev);
                                        } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                    });
                                })();



// --- Patch block 16 (from line ~22817) ---
(() => {
                                    'use strict';
                                    const TU = window.TU = window.TU || {};

                                    // ------------------------------------------------------------
                                    // Lightweight Profiler (default OFF)
                                    // ------------------------------------------------------------
                                    const Profiler = TU.Profiler = TU.Profiler || (function () {
                                        const P = {
                                            enabled: false,
                                            frame: 0,
                                            _lastUI: 0,
                                            _uiInterval: 250, // ms
                                            _now: (typeof performance !== 'undefined' && performance.now) ? () => performance.now() : () => Date.now(),
                                            _m: Object.create(null),
                                            _c: Object.create(null),
                                            _extra: Object.create(null),
                                            ui: null,

                                            beginFrame() {
                                                this.frame = (this.frame + 1) | 0;
                                                this._m.renderWorld = 0;
                                                this._m.updateLight = 0;
                                                this._m.workerApply = 0;
                                                this._c.renderWorld = 0;
                                                this._c.updateLight = 0;
                                                this._c.workerApply = 0;
                                                this._extra.workerChanges = 0;
                                            },

                                            add(name, dt, countInc = 1, extraKey = null, extraVal = 0) {
                                                if (!this.enabled) return;
                                                this._m[name] = (this._m[name] || 0) + dt;
                                                this._c[name] = (this._c[name] || 0) + countInc;
                                                if (extraKey) this._extra[extraKey] = (this._extra[extraKey] || 0) + extraVal;
                                            },

                                            ensureUI() {
                                                if (this.ui) return this.ui;
                                                const div = document.createElement('div');
                                                div.id = 'tu-profiler';
                                                div.style.cssText = [
                                                    'position:fixed',
                                                    'left:8px',
                                                    'top:8px',
                                                    'z-index:9999',
                                                    'padding:6px 8px',
                                                    'background:rgba(0,0,0,0.55)',
                                                    'color:#e8f0ff',
                                                    'font:12px/1.25 ui-monospace,Menlo,Consolas,monospace',
                                                    'border:1px solid rgba(255,255,255,0.18)',
                                                    'border-radius:6px',
                                                    'pointer-events:none',
                                                    'white-space:pre',
                                                    'image-rendering:pixelated'
                                                ].join(';');
                                                div.textContent = 'Profiler ON';
                                                document.body.appendChild(div);
                                                this.ui = div;
                                                return div;
                                            },

                                            setEnabled(v) {
                                                this.enabled = !!v;
                                                try {
                                                    if (this.enabled) this.ensureUI().style.display = 'block';
                                                    else if (this.ui) this.ui.style.display = 'none';
                                                    try { localStorage.setItem('tu_profiler_enabled', this.enabled ? '1' : '0'); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                            },

                                            toggle() { this.setEnabled(!this.enabled); },

                                            updateUI(game) {
                                                if (!this.enabled) return;
                                                const now = this._now();
                                                if (now - this._lastUI < this._uiInterval) return;
                                                this._lastUI = now;

                                                const fps = game && game.fps ? game.fps : 0;
                                                const rw = this._m.renderWorld || 0;
                                                const ul = this._m.updateLight || 0;
                                                const wa = this._m.workerApply || 0;

                                                const c_rw = this._c.renderWorld || 0;
                                                const c_ul = this._c.updateLight || 0;
                                                const c_wa = this._c.workerApply || 0;

                                                const ch = this._extra.workerChanges || 0;

                                                const text =
                                                    'TU Profiler (toggle: F3)\n' +
                                                    'FPS: ' + fps.toFixed(1) + '\n' +
                                                    'renderWorld: ' + rw.toFixed(2) + 'ms (' + c_rw + ')\n' +
                                                    'updateLight: ' + ul.toFixed(2) + 'ms (' + c_ul + ')\n' +
                                                    'workerApply: ' + wa.toFixed(2) + 'ms (' + c_wa + ') chg:' + ch + '\n';

                                                this.ensureUI().textContent = text;
                                            }
                                        };

                                        try { P.enabled = (localStorage.getItem('tu_profiler_enabled') === '1'); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                        return P;
                                    })();

                                    // Key toggle (F3)
                                    try {
                                        window.addEventListener('keydown', (e) => {
                                            if (e.key === 'F3') {
                                                e.preventDefault();
                                                Profiler.toggle();
                                            }
                                        }, { passive: false });
                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                    // ------------------------------------------------------------
                                    // World buffers: tiles/light/walls -> flat TypedArray + subarray views
                                    // ------------------------------------------------------------
                                    function flatifyColumns(cols, w, h, ctor) {
                                        if (!cols || !cols.length || !w || !h) return null;
                                        if (cols.__tu_flat && cols.__tu_flat.buf) return cols.__tu_flat;

                                        const flat = new ctor(w * h);
                                        for (let x = 0; x < w; x++) flat.set(cols[x], x * h);

                                        const views = new Array(w);
                                        for (let x = 0; x < w; x++) views[x] = flat.subarray(x * h, (x + 1) * h);

                                        views.__tu_flat = { buf: flat, views, w, h };
                                        return { buf: flat, views, w, h };
                                    }

                                    TU.flatifyWorld = TU.flatifyWorld || function (world) {
                                        try {
                                            if (!world || !world.w || !world.h) return false;
                                            if (world.__tu_flatified) return true;
                                            const w = world.w | 0, h = world.h | 0;

                                            if (world.tiles && Array.isArray(world.tiles) && world.tiles.length === w) {
                                                const t = flatifyColumns(world.tiles, w, h, Uint8Array);
                                                if (t) { world.tilesFlat = t.buf; world.tiles = t.views; }
                                            }
                                            if (world.light && Array.isArray(world.light) && world.light.length === w) {
                                                const l = flatifyColumns(world.light, w, h, Uint8Array);
                                                if (l) { world.lightFlat = l.buf; world.light = l.views; }
                                            }
                                            if (world.walls && Array.isArray(world.walls) && world.walls.length === w) {
                                                const wa = flatifyColumns(world.walls, w, h, Uint8Array);
                                                if (wa) { world.wallsFlat = wa.buf; world.walls = wa.views; }
                                            }

                                            world.__tu_flatified = true;
                                            return true;
                                        } catch (e) {
                                            try { console.warn('[tu_perf_pack] flatifyWorld failed', e); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                            return false;
                                        }
                                    };

                                    // Wrap WorldGenerator.generate to flatify at world creation
                                    try {
                                        if (typeof WorldGenerator !== 'undefined' && WorldGenerator && WorldGenerator.prototype && typeof WorldGenerator.prototype.generate === 'function') {
                                            const _origGen = WorldGenerator.prototype.generate;
                                            if (!WorldGenerator.prototype.__tu_perfPackGenWrapped) {
                                                WorldGenerator.prototype.__tu_perfPackGenWrapped = true;
                                                WorldGenerator.prototype.generate = async function (progress) {
                                                    const data = await _origGen.call(this, progress);
                                                    try { TU.flatifyWorld(data); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    return data;
                                                };
                                            }
                                        }
                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                    // ------------------------------------------------------------
                                    // Renderer: reduce per-tile Canvas API cost (glow + dark mask)
                                    // ------------------------------------------------------------
                                    function ensureTexArray(renderer) {
                                        try {
                                            const map = renderer && renderer.textures;
                                            if (!map || typeof map.get !== 'function') return null;
                                            if (renderer.__tu_texArr && renderer.__tu_texArrMap === map) return renderer.__tu_texArr;

                                            const arr = renderer.__tu_texArr || (renderer.__tu_texArr = new Array(256));
                                            for (let i = 0; i < 256; i++) arr[i] = null;
                                            try { map.forEach((v, k) => { arr[k & 255] = v; }); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                            renderer.__tu_texArrMap = map;
                                            return arr;
                                        } catch (_) { return null; }
                                    }

                                    function getBucketState(renderer) {
                                        let st = renderer.__tu_tileBuckets;
                                        if (st) return st;
                                        st = renderer.__tu_tileBuckets = {
                                            glowKeys: [],
                                            glowLists: new Array(256),
                                            darkKeys: [],
                                            darkLists: new Array(256),
                                            reset() {
                                                for (let i = 0; i < this.glowKeys.length; i++) this.glowLists[this.glowKeys[i]].length = 0;
                                                for (let i = 0; i < this.darkKeys.length; i++) this.darkLists[this.darkKeys[i]].length = 0;
                                                this.glowKeys.length = 0;
                                                this.darkKeys.length = 0;
                                            }
                                        };
                                        for (let i = 0; i < 256; i++) { st.glowLists[i] = []; st.darkLists[i] = []; }
                                        return st;
                                    }

                                    function packPos(px, py) { return ((px & 0xffff) << 16) | (py & 0xffff); }
                                    function unpackX(p) { return (p >> 16) & 0xffff; }
                                    function unpackY(p) { return p & 0xffff; }

                                    try {
                                        if (typeof Renderer !== 'undefined' && Renderer && Renderer.prototype && typeof Renderer.prototype.renderWorld === 'function') {
                                            const _baseRenderWorld = Renderer.prototype.renderWorld;
                                            if (!Renderer.prototype.__tu_perfPackRenderWrapped) {
                                                Renderer.prototype.__tu_perfPackRenderWrapped = true;

                                                Renderer.prototype.renderWorld = function (world, cam, time) {
                                                    if (this.__tu_disablePerfPackRender) return _baseRenderWorld.call(this, world, cam, time);
                                                    const doProf = Profiler.enabled;
                                                    const t0 = doProf ? (performance.now ? performance.now() : Date.now()) : 0;

                                                    try {
                                                        if (!world || !world.tiles || !world.light || !this.textures || !window.BLOCK_LIGHT || !window.CONFIG) {
                                                            return _baseRenderWorld.call(this, world, cam, time);
                                                        }
                                                        if (this.__disableChunkBatching) return _baseRenderWorld.call(this, world, cam, time);

                                                        const ctx = this.ctx;
                                                        const ts = CONFIG.TILE_SIZE;

                                                        let startX = ((cam.x / ts) | 0) - 1;
                                                        let startY = ((cam.y / ts) | 0) - 1;
                                                        let endX = startX + ((this.w / ts) | 0) + 3;
                                                        let endY = startY + ((this.h / ts) | 0) + 3;

                                                        if (startX < 0) startX = 0;
                                                        if (startY < 0) startY = 0;
                                                        if (endX >= world.w) endX = world.w - 1;
                                                        if (endY >= world.h) endY = world.h - 1;

                                                        const camCeilX = Math.ceil(cam.x);
                                                        const camCeilY = Math.ceil(cam.y);

                                                        const lut = window.BLOCK_LIGHT_LUT;
                                                        if (!lut || lut.length < 16) return _baseRenderWorld.call(this, world, cam, time);

                                                        ctx.globalCompositeOperation = 'source-over';
                                                        ctx.globalAlpha = 1;
                                                        ctx.shadowBlur = 0;

                                                        // Draw chunks using existing cache
                                                        const cfg = this.__cb2_cfg || { tiles: 16 };
                                                        const cts = (cfg.tiles | 0) || 16;

                                                        const cx0 = (startX / cts) | 0;
                                                        const cy0 = (startY / cts) | 0;
                                                        const cx1 = (endX / cts) | 0;
                                                        const cy1 = (endY / cts) | 0;

                                                        for (let cx = cx0; cx <= cx1; cx++) {
                                                            for (let cy = cy0; cy <= cy1; cy++) {
                                                                const entry = this.__cb2_getEntry ? this.__cb2_getEntry(world, cx, cy) : null;
                                                                if (!entry || !entry.canvas) continue;
                                                                ctx.drawImage(entry.canvas, cx * cts * ts - camCeilX, cy * cts * ts - camCeilY);
                                                            }
                                                        }

                                                        // Bucket tiles
                                                        const tilesCols = world.tiles;
                                                        const lightCols = world.light;
                                                        const tilesFlat = world.tilesFlat;
                                                        const lightFlat = world.lightFlat;

                                                        const BL = window.BLOCK_LIGHT;
                                                        const BC = window.BLOCK_COLOR || null;
                                                        const AIR = (window.BLOCK && window.BLOCK.AIR !== undefined) ? window.BLOCK.AIR : 0;

                                                        const bucket = getBucketState(this);
                                                        bucket.reset();

                                                        const texArr = ensureTexArray(this);
                                                        const H = world.h | 0;

                                                        if (tilesFlat && lightFlat && tilesFlat.length === (world.w * world.h)) {
                                                            for (let x = startX; x <= endX; x++) {
                                                                const base = x * H;
                                                                for (let y = startY; y <= endY; y++) {
                                                                    const idx = base + y;
                                                                    const block = tilesFlat[idx] | 0;
                                                                    if (block === AIR) continue;

                                                                    const px = x * ts - camCeilX;
                                                                    const py = y * ts - camCeilY;

                                                                    const bl = BL[block] | 0;
                                                                    if (bl > 5) {
                                                                        const list = bucket.glowLists[block];
                                                                        if (list.length === 0) bucket.glowKeys.push(block);
                                                                        list.push(packPos(px, py));
                                                                    }

                                                                    const lv = lightFlat[idx] & 255;
                                                                    const a = lut[lv];
                                                                    if (a) {
                                                                        const dl = bucket.darkLists[lv];
                                                                        if (dl.length === 0) bucket.darkKeys.push(lv);
                                                                        dl.push(packPos(px, py));
                                                                    }
                                                                }
                                                            }
                                                        } else {
                                                            for (let x = startX; x <= endX; x++) {
                                                                const colT = tilesCols[x];
                                                                const colL = lightCols[x];
                                                                for (let y = startY; y <= endY; y++) {
                                                                    const block = colT[y] | 0;
                                                                    if (block === AIR) continue;

                                                                    const px = x * ts - camCeilX;
                                                                    const py = y * ts - camCeilY;

                                                                    const bl = BL[block] | 0;
                                                                    if (bl > 5) {
                                                                        const list = bucket.glowLists[block];
                                                                        if (list.length === 0) bucket.glowKeys.push(block);
                                                                        list.push(packPos(px, py));
                                                                    }

                                                                    const lv = colL[y] & 255;
                                                                    const a = lut[lv];
                                                                    if (a) {
                                                                        const dl = bucket.darkLists[lv];
                                                                        if (dl.length === 0) bucket.darkKeys.push(lv);
                                                                        dl.push(packPos(px, py));
                                                                    }
                                                                }
                                                            }
                                                        }

                                                        // Draw glow tiles grouped by block
                                                        if (bucket.glowKeys.length) {
                                                            const enableGlow = !!this.enableGlow;
                                                            for (let ki = 0; ki < bucket.glowKeys.length; ki++) {
                                                                const blockId = bucket.glowKeys[ki] | 0;
                                                                const list = bucket.glowLists[blockId];
                                                                if (!list || !list.length) continue;

                                                                const tex = texArr ? texArr[blockId] : this.textures.get(blockId);
                                                                if (!tex) continue;

                                                                const bl = BL[blockId] | 0;

                                                                if (enableGlow) {
                                                                    ctx.shadowColor = (BC && BC[blockId]) ? BC[blockId] : '#fff';
                                                                    ctx.shadowBlur = bl * 2;
                                                                } else {
                                                                    ctx.shadowBlur = 0;
                                                                }

                                                                for (let i = 0; i < list.length; i++) {
                                                                    const p = list[i] | 0;
                                                                    ctx.drawImage(tex, unpackX(p), unpackY(p));
                                                                }
                                                            }
                                                            ctx.shadowBlur = 0;
                                                        }

                                                        // Draw dark mask grouped by light value (one fill per bucket)
                                                        if (bucket.darkKeys.length) {
                                                            ctx.fillStyle = '#000';
                                                            bucket.darkKeys.sort((a, b) => a - b);
                                                            for (let ki = 0; ki < bucket.darkKeys.length; ki++) {
                                                                const lv = bucket.darkKeys[ki] & 255;
                                                                const a = lut[lv];
                                                                if (!a) continue;
                                                                const list = bucket.darkLists[lv];
                                                                if (!list || !list.length) continue;

                                                                ctx.globalAlpha = a;
                                                                ctx.beginPath();
                                                                for (let i = 0; i < list.length; i++) {
                                                                    const p = list[i] | 0;
                                                                    ctx.rect(unpackX(p), unpackY(p), ts, ts);
                                                                }
                                                                ctx.fill();
                                                            }
                                                            ctx.globalAlpha = 1;
                                                        }

                                                    } catch (e) {
                                                        this.__tu_disablePerfPackRender = true;
                                                        try { console.warn('[tu_perf_pack] renderWorld patch disabled:', e); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                        return _baseRenderWorld.call(this, world, cam, time);
                                                    } finally {
                                                        if (doProf) {
                                                            const t1 = (performance.now ? performance.now() : Date.now());
                                                            Profiler.add('renderWorld', t1 - t0, 1);
                                                        }
                                                    }
                                                };
                                            }
                                        }
                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                    // ------------------------------------------------------------
                                    // TileLogicEngine worker: diff buffer reuse + recycle
                                    // ------------------------------------------------------------
                                    function patchWorkerSource() {
                                        try {
                                            if (typeof TileLogicEngine === 'undefined' || !TileLogicEngine) return false;
                                            if (TileLogicEngine.__tu_perfPackWorkerSource) return true;

                                            const orig = TileLogicEngine._workerSource;
                                            if (typeof orig !== 'function') return false;

                                            const inject = `

  // __TU_OUT_POOL__: preallocated out buffers (recycled by main thread)
  const __TU_OUT_POOL__ = [];
  let __tuOutView = null;
  let __tuOutLen = 0;

  function __tuAllocOut(minInts) {
    minInts = (minInts|0) || 1024;
    for (let i = __TU_OUT_POOL__.length - 1; i >= 0; i--) {
      const buf = __TU_OUT_POOL__[i];
      if (buf && buf.byteLength >= (minInts << 2)) {
        __TU_OUT_POOL__.splice(i, 1);
        return buf;
      }
    }
    return new ArrayBuffer(minInts << 2);
  }

  function __tuEnsureOut(extraInts) {
    if (!__tuOutView) {
      __tuOutView = new Int32Array(__tuAllocOut(2048));
      __tuOutLen = 0;
      return;
    }
    if ((__tuOutLen + extraInts) <= __tuOutView.length) return;

    // grow: allocate bigger, copy, recycle old
    const need = (__tuOutLen + extraInts) | 0;
    let next = __tuOutView.length << 1;
    while (next < need) next = next << 1;
    const nb = __tuAllocOut(next);
    const nv = new Int32Array(nb);
    nv.set(__tuOutView.subarray(0, __tuOutLen));
    try { __TU_OUT_POOL__.push(__tuOutView.buffer); } catch(_) { /* silently ignore */ }
    __tuOutView = nv;
  }

  const __tuChanges = {
    length: 0,
    reset() {
      __tuEnsureOut(0);
      __tuOutLen = 0;
      this.length = 0;
    },
    push(i, oldId, newId) {
      __tuEnsureOut(3);
      __tuOutView[__tuOutLen++] = i|0;
      __tuOutView[__tuOutLen++] = oldId|0;
      __tuOutView[__tuOutLen++] = newId|0;
      this.length = __tuOutLen;
    }
  };
`;

                                            TileLogicEngine._workerSource = function () {
                                                let s = orig.call(TileLogicEngine);
                                                if (!s || s.indexOf("const changes = [];") === -1 || s.indexOf("postMessage({ type: 'changes'") === -1) return s;
                                                if (s.indexOf('__TU_OUT_POOL__') !== -1) return s;

                                                const injectKey = "let AIR = 0, WATER = 27;";
                                                if (s.indexOf(injectKey) === -1) return s;

                                                s = s.replace(injectKey, injectKey + inject);

                                                s = s.replace(/function step\(\)\s*\{\s*\n\s*const changes = \[\];/m,
                                                    "function step() {\n    __tuChanges.reset();\n    const changes = __tuChanges;"
                                                );

                                                s = s.replace(/if\s*\(changes\.length\)\s*\{\s*\n\s*const buf = new Int32Array\(changes\);\s*\n\s*postMessage\(\{ type: 'changes', buf: buf\.buffer \}, \[buf\.buffer\]\);\s*\n\s*\}/m,
                                                    "if (changes.length) {\n      const len = changes.length|0;\n      const buf = __tuOutView.buffer;\n      postMessage({ type: 'changes', buf: buf, len: len }, [buf]);\n      __tuOutView = null;\n      __tuOutLen = 0;\n      __tuChanges.length = 0;\n    }"
                                                );

                                                s = s.replace(/switch\s*\(m\.type\)\s*\{\s*/m,
                                                    (m) => m + "\n      case 'recycle': {\n        if (m.buf) {\n          try { __TU_OUT_POOL__.push(m.buf); } catch(_) { /* silently ignore */ }\n        }\n        break;\n      }\n"
                                                );

                                                return s;
                                            };

                                            TileLogicEngine.__tu_perfPackWorkerSource = true;
                                            return true;
                                        } catch (e) {
                                            try { console.warn('[tu_perf_pack] patchWorkerSource failed', e); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                            return false;
                                        }
                                    }

                                    patchWorkerSource();

                                    try {
                                        if (typeof TileLogicEngine !== 'undefined' && TileLogicEngine && TileLogicEngine.prototype) {

                                            if (typeof TileLogicEngine.prototype._flattenTiles === 'function' && !TileLogicEngine.prototype.__tu_perfPackFlattenWrapped) {
                                                TileLogicEngine.prototype.__tu_perfPackFlattenWrapped = true;
                                                const _origFlat = TileLogicEngine.prototype._flattenTiles;
                                                TileLogicEngine.prototype._flattenTiles = function () {
                                                    try {
                                                        const w = this.world;
                                                        if (w && w.tilesFlat && w.tilesFlat.length === (this.w * this.h)) {
                                                            return new Uint8Array(w.tilesFlat);
                                                        }
                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    return _origFlat.call(this);
                                                };
                                            }

                                            if (typeof TileLogicEngine.prototype._initWorker === 'function' && !TileLogicEngine.prototype.__tu_perfPackInitWrapped) {
                                                TileLogicEngine.prototype.__tu_perfPackInitWrapped = true;
                                                const _origInit = TileLogicEngine.prototype._initWorker;
                                                TileLogicEngine.prototype._initWorker = function () {
                                                    _origInit.call(this);

                                                    try {
                                                        if (!this.worker || this.__tu_perfPackOnMsgWrapped) return;
                                                        this.__tu_perfPackOnMsgWrapped = true;

                                                        const self = this;
                                                        const w = this.worker;

                                                        const pendingPool = [];
                                                        function allocPending(arr) {
                                                            const o = pendingPool.pop() || { arr: null, pos: 0 };
                                                            o.arr = arr; o.pos = 0;
                                                            return o;
                                                        }
                                                        function freePending(o) {
                                                            o.arr = null; o.pos = 0;
                                                            pendingPool.push(o);
                                                        }
                                                        self.__tu_pendingPool = { allocPending, freePending };

                                                        w.onmessage = (e) => {
                                                            const msg = e.data;
                                                            if (!msg || !msg.type) return;
                                                            if (msg.type === 'changes' && msg.buf) {
                                                                try {
                                                                    const len = (msg.len | 0) > 0 ? (msg.len | 0) : 0;
                                                                    const arr = len ? new Int32Array(msg.buf, 0, len) : new Int32Array(msg.buf);
                                                                    self.pending.push(allocPending(arr));
                                                                    self._scheduleApply();
                                                                } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                            }
                                                        };
                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                };
                                            }

                                            if (typeof TileLogicEngine.prototype._applyPending === 'function' && !TileLogicEngine.prototype.__tu_perfPackApplyWrapped) {
                                                TileLogicEngine.prototype.__tu_perfPackApplyWrapped = true;
                                                const _origApply = TileLogicEngine.prototype._applyPending;

                                                function pendingRemaining(pending) {
                                                    let rem = 0;
                                                    for (let i = 0; i < pending.length; i++) {
                                                        const it = pending[i];
                                                        if (!it || !it.arr) continue;
                                                        rem += (it.arr.length - (it.pos | 0));
                                                    }
                                                    return rem;
                                                }

                                                TileLogicEngine.prototype._applyPending = function (deadline) {
                                                    const doProf = Profiler.enabled;
                                                    const before = doProf ? pendingRemaining(this.pending) : 0;
                                                    const t0 = doProf ? (performance.now ? performance.now() : Date.now()) : 0;

                                                    _origApply.call(this, deadline);

                                                    try {
                                                        while (this.pending.length && this.pending[0] && this.pending[0].arr && (this.pending[0].pos >= this.pending[0].arr.length)) {
                                                            const done = this.pending.shift();
                                                            const buf = done && done.arr && done.arr.buffer;
                                                            if (buf && this.worker && typeof this.worker.postMessage === 'function') {
                                                                try { this.worker.postMessage({ type: 'recycle', buf: buf }, [buf]); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                            }
                                                            try {
                                                                const pool = this.__tu_pendingPool;
                                                                if (pool && pool.freePending) pool.freePending(done);
                                                            } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                        }
                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                                    if (doProf) {
                                                        const t1 = (performance.now ? performance.now() : Date.now());
                                                        const after = pendingRemaining(this.pending);
                                                        const processedElems = (before - after) | 0;
                                                        const changes = processedElems > 0 ? ((processedElems / 3) | 0) : 0;
                                                        Profiler.add('workerApply', t1 - t0, 1, 'workerChanges', changes);
                                                    }
                                                };
                                            }
                                        }
                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                    // ------------------------------------------------------------
                                    // Profile hooks: Game.loop + Game._updateLight
                                    // ------------------------------------------------------------
                                    try {
                                        if (typeof Game !== 'undefined' && Game && Game.prototype) {
                                            if (typeof Game.prototype.loop === 'function' && !Game.prototype.__tu_profLoopWrapped) {
                                                Game.prototype.__tu_profLoopWrapped = true;
                                                const _origLoop = Game.prototype.loop;
                                                Game.prototype.loop = function (timestamp) {
                                                    if (Profiler.enabled) Profiler.beginFrame();
                                                    const r = _origLoop.call(this, timestamp);
                                                    if (Profiler.enabled) Profiler.updateUI(this);
                                                    return r;
                                                };
                                            }

                                            if (typeof Game.prototype._updateLight === 'function' && !Game.prototype.__tu_profUpdateLightWrapped) {
                                                Game.prototype.__tu_profUpdateLightWrapped = true;
                                                const _origUL = Game.prototype._updateLight;
                                                Game.prototype._updateLight = function (x, y) {
                                                    if (!Profiler.enabled) return _origUL.call(this, x, y);
                                                    const t0 = performance.now ? performance.now() : Date.now();
                                                    try { return _origUL.call(this, x, y); }
                                                    finally {
                                                        const t1 = performance.now ? performance.now() : Date.now();
                                                        Profiler.add('updateLight', t1 - t0, 1);
                                                    }
                                                };
                                            }
                                        }
                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                })();



// --- Patch block 17 (from line ~23468) ---
(() => {
                                    'use strict';

                                    // ─────────────────────────────────────────────────────────────
                                    // 1) Chunk glow bake: bake glow layer into chunk glowCanvas (with padding)
                                    // ─────────────────────────────────────────────────────────────
                                    try {
                                        if (typeof Renderer !== 'undefined' && Renderer && Renderer.prototype && Renderer.prototype.__cb2_getEntry) {
                                            const GLOW_PAD = 32; // chunk-level padding to avoid blur clipping on chunk borders

                                            // Wrap/replace rebuildChunk to draw BOTH base + glow layers into chunk-local canvases.
                                            const _origRebuild = Renderer.prototype.__cb2_rebuildChunk;
                                            Renderer.prototype.__cb2_rebuildChunk = function (entry, world) {
                                                try {
                                                    const cfg = this.__cb2_cfg || { tiles: 16 };
                                                    const cts = (cfg.tiles | 0) || 16;
                                                    const ts = (CONFIG && CONFIG.TILE_SIZE) ? (CONFIG.TILE_SIZE | 0) : 16;

                                                    const pxW = cts * ts;
                                                    const pad = GLOW_PAD | 0;
                                                    const glowW = pxW + pad * 2;

                                                    // Ensure base canvas
                                                    if (!entry.canvas) {
                                                        entry.canvas = document.createElement('canvas');
                                                        entry.ctx = entry.canvas.getContext('2d', { alpha: true });
                                                        entry.ctx.imageSmoothingEnabled = false;
                                                    }
                                                    if (entry.canvas.width !== pxW || entry.canvas.height !== pxW) {
                                                        entry.canvas.width = entry.canvas.height = pxW;
                                                    }
                                                    const ctx = entry.ctx;

                                                    // Ensure glow canvas
                                                    if (!entry.glowCanvas) {
                                                        entry.glowCanvas = document.createElement('canvas');
                                                        entry.glowCtx = entry.glowCanvas.getContext('2d', { alpha: true });
                                                        entry.glowCtx.imageSmoothingEnabled = false;
                                                        entry.glowPad = pad;
                                                        entry.hasGlow = false;
                                                    }
                                                    if (entry.glowCanvas.width !== glowW || entry.glowCanvas.height !== glowW) {
                                                        entry.glowCanvas.width = entry.glowCanvas.height = glowW;
                                                    }
                                                    const gctx = entry.glowCtx;
                                                    entry.glowPad = pad;
                                                    entry.hasGlow = false;

                                                    // Clear
                                                    ctx.clearRect(0, 0, pxW, pxW);
                                                    gctx.clearRect(0, 0, glowW, glowW);

                                                    const tilesCols = world && world.tiles;
                                                    const tilesFlat = world && world.tilesFlat;
                                                    const H = world ? (world.h | 0) : 0;

                                                    const texGen = this.textures;
                                                    const BL = (typeof BLOCK_LIGHT !== 'undefined') ? BLOCK_LIGHT : null;

                                                    const cx0 = (entry.cx | 0) * cts;
                                                    const cy0 = (entry.cy | 0) * cts;

                                                    for (let lx = 0; lx < cts; lx++) {
                                                        const wx = cx0 + lx;
                                                        if (wx < 0 || wx >= world.w) continue;

                                                        let col = null;
                                                        let baseIdx = 0;
                                                        if (tilesFlat && H) {
                                                            baseIdx = (wx * H) | 0;
                                                        } else if (tilesCols) {
                                                            col = tilesCols[wx];
                                                        }

                                                        for (let ly = 0; ly < cts; ly++) {
                                                            const wy = cy0 + ly;
                                                            if (wy < 0 || wy >= world.h) continue;

                                                            const id = (tilesFlat && H) ? (tilesFlat[baseIdx + wy] | 0) : (col ? (col[wy] | 0) : 0);
                                                            if (id === 0) continue;

                                                            // Base tile & glow bake
                                                            const tex = texGen && texGen.get ? texGen.get(id) : null;
                                                            const bl = BL ? (BL[id] | 0) : 0;

                                                            if (bl > 5) {
                                                                // Glow tiles: draw into glowCanvas (includes tile content when using getGlow fallback),
                                                                // base canvas intentionally skips to avoid double-draw.
                                                                const gtex = (texGen && texGen.getGlow) ? texGen.getGlow(id) : null;
                                                                if (gtex) {
                                                                    const gp = gtex.__pad | 0;
                                                                    gctx.drawImage(gtex, lx * ts + pad - gp, ly * ts + pad - gp);
                                                                    entry.hasGlow = true;
                                                                } else if (tex) {
                                                                    // Fallback: shadowBlur bake directly into glowCanvas
                                                                    try {
                                                                        gctx.save();
                                                                        gctx.shadowColor = (typeof BLOCK_COLOR !== 'undefined' && BLOCK_COLOR[id]) ? BLOCK_COLOR[id] : '#ffffff';
                                                                        gctx.shadowBlur = bl * 2;
                                                                        gctx.drawImage(tex, lx * ts + pad, ly * ts + pad);
                                                                        gctx.restore();
                                                                        entry.hasGlow = true;
                                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                                }
                                                            } else {
                                                                if (tex) ctx.drawImage(tex, lx * ts, ly * ts);
                                                            }

                                                        }
                                                    }

                                                    entry.dirty = false;
                                                    return;
                                                } catch (e) {
                                                    // Fallback to previous rebuild if anything goes wrong.
                                                    try { if (_origRebuild) return _origRebuild.call(this, entry, world); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    entry.dirty = false;
                                                }
                                            };

                                            // Ensure existing cached entries get glow canvases after patch
                                            try {
                                                const oldGet = Renderer.prototype.__cb2_getEntry;
                                                Renderer.prototype.__cb2_getEntry = function (world, cx, cy) {
                                                    const e = oldGet.call(this, world, cx, cy);
                                                    if (e && !e.glowCanvas) {
                                                        e.dirty = true; // force rebuild with new glow bake path
                                                        try { this.__cb2_rebuildChunk(e, world); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    }
                                                    return e;
                                                };
                                            } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                        }
                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                    // ─────────────────────────────────────────────────────────────
                                    // 2) Vignette/darkness: tile-resolution alpha-map (offscreen ImageData), single draw
                                    //    + draw glowCanvas per chunk (no per-tile glow loops)
                                    // ─────────────────────────────────────────────────────────────
                                    try {
                                        if (typeof Renderer !== 'undefined' && Renderer && Renderer.prototype && typeof Renderer.prototype.renderWorld === 'function') {
                                            const _prevRW = Renderer.prototype.renderWorld;

                                            function parseRgb(str) {
                                                // supports 'rgb(r,g,b)' or 'rgba(r,g,b,a)' or '#rrggbb'
                                                if (!str) return { r: 10, g: 5, b: 20 };
                                                const s = String(str).trim();
                                                let m = s.match(/^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)\s*/i);
                                                if (m) return { r: (m[1] | 0), g: (m[2] | 0), b: (m[3] | 0) };
                                                m = s.match(/^#([0-9a-f]{6})$/i);
                                                if (m) {
                                                    const n = parseInt(m[1], 16);
                                                    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
                                                }
                                                return { r: 10, g: 5, b: 20 };
                                            }

                                            // dark LUT builder (same as original renderWorld)
                                            function buildDarkLUT(levels, nightBonus) {
                                                const lut = new Float32Array(256);
                                                for (let i = 0; i < 256; i++) {
                                                    const darkness = 1 - (i / levels);
                                                    let totalDark = darkness * 0.6 + nightBonus;
                                                    if (totalDark > 0.88) totalDark = 0.88;
                                                    lut[i] = (totalDark > 0.05) ? totalDark : 0;
                                                }
                                                return lut;
                                            }

                                            Renderer.prototype.renderWorld = function (world, cam, time) {
                                                // Preserve worker-rendered fast path (if present)
                                                try {
                                                    const ww = this.__ww;
                                                    if (ww && ww.renderEnabled && ww.worldReady) {
                                                        ww.requestFrame(cam, time, this);
                                                        const bm = ww.consumeBitmap();
                                                        if (bm) {
                                                            try { this.ctx.drawImage(bm, 0, 0, this.w, this.h); return; }
                                                            finally { try { bm.close && bm.close(); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); } }
                                                        }
                                                    }
                                                } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                                // Preconditions for our path
                                                if (!world || !cam || !this.__cb2_getEntry || !this.__cb2_cfg || !this.ctx) {
                                                    return _prevRW.call(this, world, cam, time);
                                                }
                                                const ts = (CONFIG && CONFIG.TILE_SIZE) ? (CONFIG.TILE_SIZE | 0) : 16;
                                                const ctx = this.ctx;

                                                // Visible tile range (clamped once)
                                                let startX = (cam.x / ts) | 0; startX -= 1;
                                                let startY = (cam.y / ts) | 0; startY -= 1;
                                                let endX = startX + ((this.w / ts) | 0) + 3;
                                                let endY = startY + ((this.h / ts) | 0) + 3;

                                                if (startX < 0) startX = 0;
                                                if (startY < 0) startY = 0;
                                                if (endX >= world.w) endX = world.w - 1;
                                                if (endY >= world.h) endY = world.h - 1;

                                                const camCeilX = Math.ceil(cam.x);
                                                const camCeilY = Math.ceil(cam.y);

                                                // ───────── LUT (day/night + weather gloom/flash) ─────────
                                                const Utils = window.Utils || (window.TU && window.TU.Utils);
                                                const night = Utils && Utils.nightFactor ? Utils.nightFactor(time) : 0;
                                                const qNight = Math.round(night * 100) / 100;
                                                const levels = (CONFIG && CONFIG.LIGHT_LEVELS) ? (CONFIG.LIGHT_LEVELS | 0) : 16;

                                                const wf = window.TU_WEATHER_FX || null;
                                                let wType = (wf && wf.type) ? wf.type : 'clear';
                                                let wGloom = (wf && typeof wf.gloom === 'number') ? wf.gloom : 0;
                                                let wFlash = (wf && typeof wf.lightning === 'number') ? wf.lightning : 0;
                                                if (wGloom < 0) wGloom = 0;
                                                if (wGloom > 1) wGloom = 1;
                                                if (wFlash < 0) wFlash = 0;
                                                if (wFlash > 1) wFlash = 1;
                                                const wKey = wType + ':' + ((wGloom * 100) | 0) + ':' + ((wFlash * 100) | 0) + ':' + qNight + ':' + levels;

                                                if (!this._darkAlphaLUTDay || this._darkAlphaLUTLevels !== levels) {
                                                    this._darkAlphaLUTLevels = levels;
                                                    this._darkAlphaLUTDay = buildDarkLUT(levels, 0);
                                                    this._darkAlphaLUTNight = buildDarkLUT(levels, 0.2);
                                                }
                                                let lut = this._darkAlphaLUTBlend;
                                                if (!lut || this._darkAlphaLUTBlendWeatherKey !== wKey || this._darkAlphaLUTBlendNight !== qNight || this._darkAlphaLUTBlendLevels !== levels) {
                                                    lut = this._darkAlphaLUTBlend || (this._darkAlphaLUTBlend = new Float32Array(256));
                                                    const dayL = this._darkAlphaLUTDay;
                                                    const nightL = this._darkAlphaLUTNight;
                                                    const lv = levels || 1;
                                                    const gloom = wGloom;
                                                    const flash = wFlash;
                                                    let th = 0.05 - gloom * 0.02;
                                                    if (th < 0.02) th = 0.02;

                                                    for (let i = 0; i < 256; i++) {
                                                        let v = dayL[i] + (nightL[i] - dayL[i]) * qNight;

                                                        if (gloom > 0.001) {
                                                            let light01 = i / lv;
                                                            if (light01 < 0) light01 = 0;
                                                            if (light01 > 1) light01 = 1;
                                                            const sh = 1 - light01;
                                                            v += gloom * (0.08 + 0.22 * sh);
                                                            v *= (1 + gloom * 0.18);
                                                        }

                                                        if (flash > 0.001) {
                                                            v *= (1 - flash * 0.75);
                                                            v -= flash * 0.08;
                                                        }

                                                        if (v > 0.92) v = 0.92;
                                                        if (v < th) v = 0;
                                                        lut[i] = v;
                                                    }
                                                    this._darkAlphaLUTBlendNight = qNight;
                                                    this._darkAlphaLUTBlendLevels = levels;
                                                    this._darkAlphaLUTBlendWeatherKey = wKey;
                                                }
                                                window.BLOCK_LIGHT_LUT = lut;

                                                // ───────── 1) Draw tile chunks (base) ─────────
                                                ctx.globalCompositeOperation = 'source-over';
                                                ctx.globalAlpha = 1;
                                                ctx.shadowBlur = 0;

                                                const cfg = this.__cb2_cfg || { tiles: 16 };
                                                const cts = (cfg.tiles | 0) || 16;

                                                const cStartX = (startX / cts) | 0;
                                                const cStartY = (startY / cts) | 0;
                                                const cEndX = (endX / cts) | 0;
                                                const cEndY = (endY / cts) | 0;

                                                for (let cy = cStartY; cy <= cEndY; cy++) {
                                                    for (let cx = cStartX; cx <= cEndX; cx++) {
                                                        const e = this.__cb2_getEntry(world, cx, cy);
                                                        if (!e || !e.canvas) continue;
                                                        const dx = cx * cts * ts - camCeilX;
                                                        const dy = cy * cts * ts - camCeilY;
                                                        ctx.drawImage(e.canvas, dx, dy);
                                                    }
                                                }

                                                // ───────── 2) Draw baked glow canvases (chunk-level) ─────────
                                                if (this.enableGlow) {
                                                    for (let cy = cStartY; cy <= cEndY; cy++) {
                                                        for (let cx = cStartX; cx <= cEndX; cx++) {
                                                            const e = this.__cb2_getEntry(world, cx, cy);
                                                            if (!e || !e.glowCanvas || !e.hasGlow) continue;
                                                            const pad = e.glowPad | 0;
                                                            const dx = cx * cts * ts - camCeilX - pad;
                                                            const dy = cy * cts * ts - camCeilY - pad;
                                                            ctx.drawImage(e.glowCanvas, dx, dy);
                                                        }
                                                    }
                                                }

                                                // ───────── 3) Tile-resolution darkness alpha-map (offscreen ImageData) ─────────
                                                const tilesCols = world.tiles;
                                                const lightCols = world.light;
                                                const tilesFlat = world.tilesFlat;
                                                const lightFlat = world.lightFlat;
                                                const H = world.h | 0;

                                                const wTiles = (endX - startX + 1) | 0;
                                                const hTiles = (endY - startY + 1) | 0;

                                                let mask = this.__tu_darkMask;
                                                if (!mask || mask.w !== wTiles || mask.h !== hTiles) {
                                                    const c = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(wTiles, hTiles) : document.createElement('canvas');
                                                    c.width = wTiles; c.height = hTiles;
                                                    const mctx = c.getContext('2d', { alpha: true });
                                                    mask = this.__tu_darkMask = { canvas: c, ctx: mctx, w: wTiles, h: hTiles, imageData: mctx.createImageData(wTiles, hTiles) };
                                                }

                                                const wfShadow = wf && wf.shadowColor ? wf.shadowColor : 'rgb(10,5,20)';
                                                const rgb = parseRgb(wfShadow);

                                                const data = mask.imageData.data;
                                                // Fill
                                                let di = 0;
                                                if (tilesFlat && lightFlat && H) {
                                                    // x-major scan for cache friendliness on column-major flat arrays
                                                    // We write into row-major ImageData with a constant stride.
                                                    for (let y = 0; y < hTiles; y++) {
                                                        const wy = startY + y;
                                                        const rowBase = (y * wTiles) << 2;
                                                        for (let x = 0; x < wTiles; x++) {
                                                            const wx = startX + x;
                                                            const idx = (wx * H + wy) | 0;
                                                            const id = tilesFlat[idx] | 0;
                                                            const a = id ? lut[lightFlat[idx] | 0] : 0;
                                                            const o = rowBase + (x << 2);
                                                            data[o] = rgb.r;
                                                            data[o + 1] = rgb.g;
                                                            data[o + 2] = rgb.b;
                                                            data[o + 3] = a ? ((a * 255) | 0) : 0;
                                                        }
                                                    }
                                                } else {
                                                    for (let y = startY; y <= endY; y++) {
                                                        for (let x = startX; x <= endX; x++) {
                                                            const id = tilesCols && tilesCols[x] ? (tilesCols[x][y] | 0) : 0;
                                                            const lv = lightCols && lightCols[x] ? (lightCols[x][y] | 0) : 0;
                                                            const a = id ? lut[lv] : 0;
                                                            data[di++] = rgb.r;
                                                            data[di++] = rgb.g;
                                                            data[di++] = rgb.b;
                                                            data[di++] = a ? ((a * 255) | 0) : 0;
                                                        }
                                                    }
                                                }

                                                mask.ctx.putImageData(mask.imageData, 0, 0);

                                                const oldSmooth = ctx.imageSmoothingEnabled;
                                                ctx.imageSmoothingEnabled = false;
                                                ctx.globalAlpha = 1;
                                                ctx.globalCompositeOperation = 'source-over';

                                                ctx.drawImage(
                                                    mask.canvas,
                                                    0, 0, wTiles, hTiles,
                                                    startX * ts - camCeilX,
                                                    startY * ts - camCeilY,
                                                    wTiles * ts,
                                                    hTiles * ts
                                                );

                                                ctx.imageSmoothingEnabled = oldSmooth;
                                                ctx.globalAlpha = 1;
                                            };
                                        }
                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                    // ─────────────────────────────────────────────────────────────
                                    // 3) TileLogic diff: column-view bitpack (only when diff is huge) + apply path
                                    // ─────────────────────────────────────────────────────────────
                                    try {
                                        if (typeof TileLogicEngine !== 'undefined' && TileLogicEngine) {

                                            // ---- Worker source: add packed path when len is large ----
                                            if (!TileLogicEngine.__tu_packXYWorkerSourcePatched && typeof TileLogicEngine._workerSource === 'function') {
                                                const _orig = TileLogicEngine._workerSource;
                                                TileLogicEngine._workerSource = function () {
                                                    let s = _orig.call(TileLogicEngine);
                                                    try {
                                                        if (!s || s.indexOf("type: 'changes'") === -1) return s;
                                                        if (s.indexOf("type: 'changesXY'") !== -1) return s;

                                                        // 1) inject allocator + threshold near pool definition
                                                        const poolDecl = "const __TU_OUT_POOL__ = [];";
                                                        if (s.indexOf(poolDecl) !== -1) {
                                                            const inject = `
  const __TU_PACK_THRESHOLD__ = 6144; // ints (3 per change); only pack when very large
  function __tuAllocOutPacked(n) {
    const need = (n << 3) >>> 0; // 8 bytes per change (xy uint32 + ids uint16 + pad)
    let b = null;
    for (let i = __TU_OUT_POOL__.length - 1; i >= 0; i--) {
      const cand = __TU_OUT_POOL__[i];
      if (cand && cand.byteLength >= need) { b = cand; __TU_OUT_POOL__.splice(i, 1); break; }
    }
    return b || new ArrayBuffer(need);
  }
`;
                                                            s = s.replace(poolDecl, poolDecl + inject);
                                                        }

                                                        // 2) replace postMessage line with conditional packed send
                                                        const needle = "postMessage({ type: 'changes', buf: buf, len: len }, [buf]);";
                                                        if (s.indexOf(needle) !== -1) {
                                                            const repl = `
      if (len >= __TU_PACK_THRESHOLD__) {
        const n = (len / 3) | 0;
        const pbuf = __tuAllocOutPacked(n);
        const xy = new Uint32Array(pbuf, 0, n);
        const ids = new Uint16Array(pbuf, n * 4, n);
        for (let k = 0, j = 0; k < n; k++, j += 3) {
          const idx = __tuOutView[j] | 0;
          const x = (idx / H) | 0;
          const y = idx - x * H;
          xy[k] = ((x & 0xffff) << 16) | (y & 0xffff);
          const oldId = __tuOutView[j + 1] | 0;
          const newId = __tuOutView[j + 2] | 0;
          ids[k] = ((oldId & 255) | ((newId & 255) << 8)) & 0xffff;
        }
        try { __TU_OUT_POOL__.push(buf); } catch(_) { /* silently ignore */ }
        postMessage({ type: 'changesXY', buf: pbuf, n: n }, [pbuf]);
      } else {
        postMessage({ type: 'changes', buf: buf, len: len }, [buf]);
      }`;
                                                            s = s.replace(needle, repl);
                                                        }

                                                        return s;
                                                    } catch (_) {
                                                        return s;
                                                    }
                                                };
                                                TileLogicEngine.__tu_packXYWorkerSourcePatched = true;
                                            }

                                            // ---- Main thread: accept changesXY and apply using column view getter ----
                                            if (TileLogicEngine.prototype && !TileLogicEngine.prototype.__tu_packXYApplyWrapped) {
                                                TileLogicEngine.prototype.__tu_packXYApplyWrapped = true;

                                                // Column view getter (cached)
                                                TileLogicEngine.prototype.__tu_getTileCol = function (x) {
                                                    const wx = x | 0;
                                                    if (this.__tu_lastColX === wx && this.__tu_lastCol) return this.__tu_lastCol;
                                                    const cols = this.world && this.world.tiles;
                                                    const col = cols ? cols[wx] : null;
                                                    this.__tu_lastColX = wx;
                                                    this.__tu_lastCol = col;
                                                    return col;
                                                };

                                                // Wrap _initWorker to extend onmessage
                                                if (typeof TileLogicEngine.prototype._initWorker === 'function') {
                                                    const _origInit = TileLogicEngine.prototype._initWorker;
                                                    TileLogicEngine.prototype._initWorker = function () {
                                                        _origInit.call(this);

                                                        try {
                                                            if (!this.worker || this.__tu_packXYOnMsgWrapped) return;
                                                            this.__tu_packXYOnMsgWrapped = true;

                                                            const self = this;
                                                            const w = this.worker;
                                                            const oldHandler = w.onmessage;

                                                            // pending pool (reuse objects)
                                                            const pendingPool = [];
                                                            function allocPendingPacked(buf, n) {
                                                                const o = pendingPool.pop() || { type: 'xy', buf: null, n: 0, pos: 0 };
                                                                o.type = 'xy';
                                                                o.buf = buf;
                                                                o.n = n | 0;
                                                                o.pos = 0;
                                                                return o;
                                                            }
                                                            function allocPendingArr(arr) {
                                                                const o = pendingPool.pop() || { type: 'i32', arr: null, pos: 0 };
                                                                o.type = 'i32';
                                                                o.arr = arr;
                                                                o.pos = 0;
                                                                return o;
                                                            }
                                                            function freePending(o) {
                                                                o.type = 'i32';
                                                                o.arr = null;
                                                                o.buf = null;
                                                                o.n = 0;
                                                                o.pos = 0;
                                                                pendingPool.push(o);
                                                            }
                                                            self.__tu_pendingPool2 = { allocPendingPacked, allocPendingArr, freePending };

                                                            w.onmessage = (e) => {
                                                                const msg = e.data;
                                                                if (!msg || !msg.type) { if (oldHandler) try { oldHandler(e); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); } return; }

                                                                if (msg.type === 'changes' && msg.buf) {
                                                                    try {
                                                                        const len = (msg.len | 0) > 0 ? (msg.len | 0) : 0;
                                                                        const arr = len ? new Int32Array(msg.buf, 0, len) : new Int32Array(msg.buf);
                                                                        self.pending.push(allocPendingArr(arr));
                                                                        self._scheduleApply();
                                                                        return;
                                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                                }

                                                                if (msg.type === 'changesXY' && msg.buf) {
                                                                    try {
                                                                        const n = (msg.n | 0) > 0 ? (msg.n | 0) : 0;
                                                                        self.pending.push(allocPendingPacked(msg.buf, n));
                                                                        self._scheduleApply();
                                                                        return;
                                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                                }

                                                                if (oldHandler) {
                                                                    try { oldHandler(e); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                                }
                                                            };
                                                        } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    };
                                                }

                                                // Replace _applyPending with a packed-aware version (keeps recycle behavior)
                                                if (typeof TileLogicEngine.prototype._applyPending === 'function') {
                                                    const _origApply = TileLogicEngine.prototype._applyPending;

                                                    TileLogicEngine.prototype._applyPending = function (deadline) {
                                                        // If we don't have packed items, just use original (perfpack wrapper will recycle buffers)
                                                        let hasPacked = false;
                                                        for (let i = 0; i < this.pending.length; i++) {
                                                            const it = this.pending[i];
                                                            if (it && it.type === 'xy') { hasPacked = true; break; }
                                                        }
                                                        if (!hasPacked) return _origApply.call(this, deadline);

                                                        this._applyScheduled = false;
                                                        if (!this.pending.length) return;

                                                        const game = this.game;
                                                        const world = this.world;
                                                        const renderer = game && game.renderer;

                                                        const BL = (typeof BLOCK_LIGHT !== 'undefined') ? BLOCK_LIGHT : null;

                                                        let any = false;
                                                        const lightSeeds = [];
                                                        const maxLightSeeds = 16;

                                                        const maxOps = 2000;
                                                        let ops = 0;

                                                        const pool = this.__tu_pendingPool2 || null;
                                                        const getCol = this.__tu_getTileCol ? this.__tu_getTileCol.bind(this) : null;

                                                        while (this.pending.length && (deadline.timeRemaining() > 2 || deadline.didTimeout) && ops < maxOps) {
                                                            const cur = this.pending[0];

                                                            if (cur.type === 'xy') {
                                                                const n = cur.n | 0;
                                                                const buf = cur.buf;
                                                                if (!buf || !n) { this.pending.shift(); ops++; continue; }

                                                                const xy = new Uint32Array(buf, 0, n);
                                                                const ids = new Uint16Array(buf, n * 4, n);

                                                                while ((cur.pos | 0) < n && ops < maxOps) {
                                                                    const k = cur.pos | 0;
                                                                    cur.pos = k + 1;

                                                                    const v = xy[k] >>> 0;
                                                                    const x = (v >>> 16) & 0xffff;
                                                                    const y = v & 0xffff;
                                                                    if (x >= (this.w | 0) || y >= (this.h | 0)) { ops++; continue; }

                                                                    const pack = ids[k] >>> 0;
                                                                    const expectOld = pack & 255;
                                                                    const newId = (pack >>> 8) & 255;

                                                                    const col = getCol ? getCol(x) : (world.tiles ? world.tiles[x] : null);
                                                                    if (!col) { ops++; continue; }
                                                                    const oldMain = col[y] | 0;
                                                                    if (oldMain !== expectOld) { ops++; continue; }

                                                                    col[y] = newId;
                                                                    any = true;

                                                                    try { renderer && renderer.invalidateTile && renderer.invalidateTile(x, y); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                                                    if (BL) {
                                                                        const blOld = BL[expectOld] | 0;
                                                                        const blNew = BL[newId] | 0;
                                                                        if (blOld !== blNew && lightSeeds.length < maxLightSeeds) lightSeeds.push([x, y]);
                                                                    }

                                                                    this._minimapDirty = true;
                                                                    ops++;
                                                                }

                                                                if ((cur.pos | 0) >= n) {
                                                                    this.pending.shift();
                                                                    // recycle packed buffer back to worker
                                                                    const rbuf = cur.buf;
                                                                    if (rbuf && this.worker && typeof this.worker.postMessage === 'function') {
                                                                        try { this.worker.postMessage({ type: 'recycle', buf: rbuf }, [rbuf]); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                                    }
                                                                    if (pool && pool.freePending) try { pool.freePending(cur); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                                } else {
                                                                    break;
                                                                }
                                                            } else {
                                                                // Non-packed: delegate to original apply for this timeslice (keeps semantics & recycling)
                                                                _origApply.call(this, deadline);
                                                                break;
                                                            }
                                                        }

                                                        if (any) {
                                                            if (lightSeeds.length && game && game._deferLightUpdate) {
                                                                for (let i = 0; i < lightSeeds.length; i++) {
                                                                    const p = lightSeeds[i];
                                                                    try { game._deferLightUpdate(p[0], p[1]); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                                }
                                                            }

                                                            const now = performance.now();
                                                            if (this._minimapDirty && (now - this._lastMinimapFlush > 600)) {
                                                                this._minimapDirty = false;
                                                                this._lastMinimapFlush = now;
                                                                try { game._deferMinimapUpdate && game._deferMinimapUpdate(); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                            }
                                                        }

                                                        if (this.pending.length) this._scheduleApply();
                                                    };
                                                }
                                            }
                                        }
                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                })();



// --- Patch block 18 (from line ~24122) ---
(() => {
                                    'use strict';

                                    const TU = window.TU = window.TU || {};

                                    // ─────────────────────────────────────────────────────────────
                                    // 1) Toast：对象池 + 并发上限，降低 DOM churn（频繁提示时更稳）
                                    // ─────────────────────────────────────────────────────────────
                                    try {
                                        if (typeof Toast !== 'undefined' && Toast && !Toast.__tuPoolV1) {
                                            Toast.__tuPoolV1 = true;

                                            const _getHost = Toast.el ? Toast.el.bind(Toast) : (() => document.getElementById('toast-container'));

                                            const pool = [];
                                            const active = [];
                                            const MAX_ACTIVE = 4;

                                            const clearTimers = (t) => {
                                                try { if (t._hideTimer) { clearTimeout(t._hideTimer); t._hideTimer = 0; } } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                try { if (t._rmTimer) { clearTimeout(t._rmTimer); t._rmTimer = 0; } } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                            };

                                            const detach = (t) => {
                                                try {
                                                    const idx = active.indexOf(t);
                                                    if (idx >= 0) active.splice(idx, 1);
                                                } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                try { if (t && t.parentNode) t.parentNode.removeChild(t); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                            };

                                            const recycle = (t) => {
                                                if (!t) return;
                                                clearTimers(t);
                                                try { t.classList.remove('show'); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                detach(t);
                                                pool.push(t);
                                            };

                                            const make = () => {
                                                const t = document.createElement('div');
                                                t.className = 'toast';
                                                t._hideTimer = 0;
                                                t._rmTimer = 0;
                                                return t;
                                            };

                                            Toast.show = function (msg, ms = 1600) {
                                                const host = _getHost();
                                                if (!host) return;

                                                // 并发上限：超出则先回收最旧的 toast
                                                while (active.length >= MAX_ACTIVE) {
                                                    recycle(active[0]);
                                                }

                                                const t = pool.pop() || make();
                                                clearTimers(t);

                                                try { t.textContent = String(msg ?? ''); } catch (_) { t.textContent = '' + msg; }
                                                try { t.classList.remove('show'); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                                host.appendChild(t);
                                                active.push(t);

                                                requestAnimationFrame(() => { try { t.classList.add('show'); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); } });

                                                t._hideTimer = setTimeout(() => {
                                                    try { t.classList.remove('show'); } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                                    t._rmTimer = setTimeout(() => recycle(t), 220);
                                                }, ms);
                                            };
                                        }
                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                    // ─────────────────────────────────────────────────────────────
                                    // 2) 机器逻辑：压力板 + 抽水泵（减少每帧/每 tick 的小对象分配）
                                    // ─────────────────────────────────────────────────────────────
                                    try {
                                        if (typeof Game !== 'undefined' && Game.prototype) {
                                            const GP = Game.prototype;

                                            // 2.1 压力板：用 int key 代替 "x,y" 字符串；复用 Set/Array
                                            if (typeof GP._updatePressurePlates === 'function' && !GP.__tuPlateGcOptV1) {
                                                GP.__tuPlateGcOptV1 = true;

                                                const _old = GP._updatePressurePlates;

                                                GP._updatePressurePlates = function () {
                                                    const world = this.world;
                                                    const m = this._machines;
                                                    if (!world || !m || !m.plates || !m.plates.length) return;

                                                    const IDS = (TU && TU.LOGIC_BLOCKS) ? TU.LOGIC_BLOCKS : {};
                                                    const PL_OFF = IDS.PLATE_OFF;
                                                    const PL_ON = IDS.PLATE_ON;

                                                    // 兜底：若缺少依赖，走旧实现
                                                    if (PL_OFF == null || PL_ON == null || typeof this._writeTileFast !== 'function') {
                                                        return _old.call(this);
                                                    }

                                                    const CFG = (typeof CONFIG !== 'undefined') ? CONFIG : (TU.CONFIG || { TILE_SIZE: 16 });
                                                    const ts = (CFG && CFG.TILE_SIZE) ? CFG.TILE_SIZE : 16;
                                                    const w = world.w | 0;
                                                    const h = world.h | 0;
                                                    const tiles = world.tiles;

                                                    const pressed = this._platePressed || (this._platePressed = new Set());
                                                    const next = this._plateNext || (this._plateNext = new Set());
                                                    next.clear();

                                                    const markPlateUnder = (ent) => {
                                                        if (!ent) return;
                                                        const cx = (ent.x + ent.w * 0.5);
                                                        const fy = (ent.y + ent.h + 1);
                                                        const tx = (cx / ts) | 0;
                                                        const ty = (fy / ts) | 0;
                                                        if (tx < 0 || ty < 0 || tx >= w || ty >= h) return;
                                                        const id = tiles[tx][ty];
                                                        if (id === PL_OFF || id === PL_ON) {
                                                            next.add(tx + ty * w);
                                                        }
                                                    };

                                                    // player
                                                    markPlateUnder(this.player);

                                                    // mobs/enemies if present
                                                    try {
                                                        const ents = this.entities || this.mobs || this.enemies;
                                                        if (Array.isArray(ents)) {
                                                            for (let i = 0; i < ents.length; i++) markPlateUnder(ents[i]);
                                                        }
                                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }

                                                    // Apply state changes (ON for pressed, OFF for released)
                                                    for (const k of next) {
                                                        if (pressed.has(k)) continue;
                                                        pressed.add(k);
                                                        const y = (k / w) | 0;
                                                        const x = (k - y * w) | 0;
                                                        this._writeTileFast(x, y, PL_ON, false);
                                                    }

                                                    if (pressed.size) {
                                                        // 收集释放列表：避免在迭代 Set 时 delete 的边缘行为
                                                        const toOff = this._plateToOff || (this._plateToOff = []);
                                                        toOff.length = 0;
                                                        for (const k of pressed) {
                                                            if (!next.has(k)) toOff.push(k);
                                                        }
                                                        for (let i = 0; i < toOff.length; i++) {
                                                            const k = toOff[i] | 0;
                                                            pressed.delete(k);
                                                            const y = (k / w) | 0;
                                                            const x = (k - y * w) | 0;
                                                            this._writeTileFast(x, y, PL_OFF, false);
                                                        }
                                                    }
                                                };
                                            }

                                            // 2.2 抽水泵：复用 BFS 数组；邻居选择不再分配小数组
                                            if (typeof GP._pumpSim === 'function' && !GP.__tuPumpGcOptV1) {
                                                GP.__tuPumpGcOptV1 = true;

                                                const _oldPump = GP._pumpSim;

                                                GP._pumpSim = function (dtMs) {
                                                    const world = this.world;
                                                    if (!world || !world.tiles) return;

                                                    const m = this._machines;
                                                    if (!m || !m.pumpsIn || !m.pumpsOut) return;
                                                    if (!m.pumpsIn.length || !m.pumpsOut.length) return;

                                                    this._pumpAcc = (this._pumpAcc || 0) + (dtMs || 0);
                                                    if (this._pumpAcc < 220) return;
                                                    this._pumpAcc = 0;

                                                    const IDS = (TU && TU.LOGIC_BLOCKS) ? TU.LOGIC_BLOCKS : {};
                                                    const B = (typeof BLOCK !== 'undefined') ? BLOCK : (TU.BLOCK || {});

                                                    // 兜底：关键 ID/常量不全则走旧实现
                                                    if (!IDS || IDS.PUMP_IN == null || IDS.PUMP_OUT == null || IDS.WIRE_OFF == null || IDS.WIRE_ON == null || B.AIR == null || B.WATER == null) {
                                                        return _oldPump.call(this, dtMs);
                                                    }

                                                    const w = world.w | 0, h = world.h | 0;
                                                    const tiles = world.tiles;

                                                    // Visited marks for BFS
                                                    if (!this._pumpVisited || this._pumpVisited.length !== w * h) {
                                                        this._pumpVisited = new Uint32Array(w * h);
                                                        this._pumpStamp = 1;
                                                    }
                                                    let stamp = (this._pumpStamp + 1) >>> 0;
                                                    if (stamp === 0) { this._pumpVisited.fill(0); stamp = 1; }
                                                    this._pumpStamp = stamp;
                                                    const vis = this._pumpVisited;

                                                    const isWire = (id) => (id === IDS.WIRE_OFF || id === IDS.WIRE_ON);
                                                    const isSwitch = (id) => (id === IDS.SWITCH_OFF || id === IDS.SWITCH_ON || id === IDS.PLATE_OFF || id === IDS.PLATE_ON);
                                                    const isPump = (id) => (id === IDS.PUMP_IN || id === IDS.PUMP_OUT);
                                                    const isConductor = (id) => isWire(id) || isSwitch(id) || isPump(id);
                                                    const isPoweredSource = (id) => (id === IDS.SWITCH_ON || id === IDS.PLATE_ON);

                                                    const tmpIn = this._pumpTmpIn || (this._pumpTmpIn = new Int32Array(2));
                                                    const tmpOut = this._pumpTmpOut || (this._pumpTmpOut = new Int32Array(2));

                                                    const pickNeighborWater = (x, y, outXY) => {
                                                        // prefer below
                                                        let nx = x, ny = y + 1;
                                                        if (ny >= 0 && ny < h && tiles[nx][ny] === B.WATER) { outXY[0] = nx; outXY[1] = ny; return true; }
                                                        nx = x - 1; ny = y;
                                                        if (nx >= 0 && nx < w && tiles[nx][ny] === B.WATER) { outXY[0] = nx; outXY[1] = ny; return true; }
                                                        nx = x + 1;
                                                        if (nx >= 0 && nx < w && tiles[nx][ny] === B.WATER) { outXY[0] = nx; outXY[1] = ny; return true; }
                                                        nx = x; ny = y - 1;
                                                        if (ny >= 0 && ny < h && tiles[nx][ny] === B.WATER) { outXY[0] = nx; outXY[1] = ny; return true; }
                                                        return false;
                                                    };

                                                    const pickNeighborOutput = (x, y, outXY) => {
                                                        let nx = x, ny = y - 1;
                                                        if (ny >= 0 && ny < h && tiles[nx][ny] === B.AIR) { outXY[0] = nx; outXY[1] = ny; return true; }
                                                        nx = x + 1; ny = y;
                                                        if (nx >= 0 && nx < w && tiles[nx][ny] === B.AIR) { outXY[0] = nx; outXY[1] = ny; return true; }
                                                        nx = x - 1;
                                                        if (nx >= 0 && nx < w && tiles[nx][ny] === B.AIR) { outXY[0] = nx; outXY[1] = ny; return true; }
                                                        nx = x; ny = y + 1;
                                                        if (ny >= 0 && ny < h && tiles[nx][ny] === B.AIR) { outXY[0] = nx; outXY[1] = ny; return true; }
                                                        return false;
                                                    };

                                                    // Process a small number of pumps per tick to keep fps stable
                                                    const budget = (this._perf && this._perf.level === 'low') ? 1 : 3;

                                                    const qx = this._pumpQX || (this._pumpQX = []);
                                                    const qy = this._pumpQY || (this._pumpQY = []);
                                                    const outList = this._pumpOutList || (this._pumpOutList = []);

                                                    let done = 0;

                                                    for (let pi = 0; pi < m.pumpsIn.length && done < budget; pi++) {
                                                        const pIn = m.pumpsIn[pi];
                                                        if (!pIn) continue;

                                                        const sx = pIn[0] | 0;
                                                        const sy = pIn[1] | 0;

                                                        if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
                                                        if (tiles[sx][sy] !== IDS.PUMP_IN) continue;

                                                        // BFS wire network
                                                        qx.length = 0; qy.length = 0;
                                                        outList.length = 0;
                                                        qx.push(sx); qy.push(sy);

                                                        let powered = false;
                                                        let nodes = 0;

                                                        vis[sx + sy * w] = stamp;

                                                        while (qx.length && nodes < 24000) {
                                                            const x = qx.pop() | 0;
                                                            const y = qy.pop() | 0;
                                                            nodes++;

                                                            const id = tiles[x][y];
                                                            if (isPoweredSource(id)) powered = true;
                                                            if (id === IDS.PUMP_OUT) outList.push(x + y * w);

                                                            const push = (nx, ny) => {
                                                                if (nx < 0 || ny < 0 || nx >= w || ny >= h) return;
                                                                const k = nx + ny * w;
                                                                if (vis[k] === stamp) return;
                                                                const tid = tiles[nx][ny];
                                                                if (!isConductor(tid)) return;
                                                                vis[k] = stamp;
                                                                qx.push(nx); qy.push(ny);
                                                            };

                                                            push(x - 1, y);
                                                            push(x + 1, y);
                                                            push(x, y - 1);
                                                            push(x, y + 1);
                                                        }

                                                        if (!powered || !outList.length) continue;

                                                        // intake -> output water teleport
                                                        if (!pickNeighborWater(sx, sy, tmpIn)) continue;

                                                        // pick a deterministic output (round-robin)
                                                        const rr = (this._pumpRR || 0) % outList.length;
                                                        this._pumpRR = (rr + 1) | 0;
                                                        const outK = outList[rr] | 0;
                                                        const oy = (outK / w) | 0;
                                                        const ox = (outK - oy * w) | 0;

                                                        if (!pickNeighborOutput(ox, oy, tmpOut)) continue;

                                                        // move one tile of water (coarse, region independent)
                                                        this._writeTileFast(tmpIn[0], tmpIn[1], B.AIR, false);
                                                        this._writeTileFast(tmpOut[0], tmpOut[1], B.WATER, false);

                                                        done++;
                                                    }
                                                };
                                            }
                                        }
                                    } catch (e) { if (typeof console !== 'undefined' && console.debug) console.debug('[Debug] Silently caught:', e); }
                                })();



