// Shared timings, colors, and helpers. Experiment design lives in stimulus_settings.js.

const GenParam = {
    screen: { width: 1920, height: 1080 },
    // Tree pictures on the picker-practice legend and on offer cards.
    // The harvest scene still shows the tree either way.
    useTreeIcons: false,

    // Cash bonus for collected points. Participants only ever see this dollar rate.
    // The completion code's number is dollar cents times gbpPerUsd, rounded to
    // the nearest penny. 0.80 sits a little above the market rate.
    bonusExchange: {
        dollars: 0.01,
        points: 10,
        gbpPerUsd: 0.80
    },

    offerDelayMs: [100, 1400],
    // The partner's hourglass becomes a check on its own, starting when the ready screen appears.
    // The wider range opens a day. The shorter one is before a trial. A slow Ready press can land after the partner is already set.
    readyIntroPartnerMs: [300, 1500],
    readyPartnerMs: [100, 700],
    readySettleMs: 200,
    // Hidden helping offers: look at the question mark, then show the partner's choice.
    supportOfferLookMs: 700,
    supportOfferHoldMs: 1500,
    appleFadeMs: 500,
    ladderSnapPauseMs: 500,
    // The partner's walk, ladder, climb, and branch pull are paced to finish in this time.
    // A longer value slows those movements. The partner already starts beside the right-hand ladder.
    partnerSequenceMs: 3400,
    // Gusts on a windy trial. Separate from the helping pace above.
    windDurationMs: 6000,
    partnerBeatMs: 200,
    // Gusts and leaves stay in the upper crown. shakeScale is how much of the
    // original tree and branch sway remains. The scene is about 286 units tall.
    wind: {
        gustTop: 4,
        gustSpacing: 11,
        leafY: [0, 96],
        shakeScale: 1 / 3
    },
    partnerDescentMs: 1000,
    vinePullMs: 750,
    // How far the branch swings down, by the trial's apple height.
    // Low apples are not on the moving branch; 35 is a placeholder.
    branchRotationDeg: {
        lower_apple: 35,
        middle_apple: 35,
        upper_apple: 50
    },
    vineSagTaut: 0,
    vineSagHold: 20,
    vineAppearMs: 180,
    vinePullBeatMs: 400,
    partnerClimbMs: 500,
    // Helper trials. The partner pauses before climbing, then again before each apple.
    supportStepBeatMs: [200, 500],
    supportPickBeatMs: [300, 600],
    // Below 1 slows the helper partner's walk, ladder drag, and climb.
    helperPartnerSpeedScale: 0.6,
    // Helper trials. The partner sometimes reaches the ladder and misses the grab,
    // steps right without it, stops, then comes back and picks it up.
    helperLadderFumbleChance: 0.3,
    helperLadderFumblePx: [150, 230],
    helperLadderFumblePauseMs: [450, 800],
    climbDurationMs: 900,
    // The participant's climb and descent on a helper trial. Faster than the picker climb.
    helperClimbMs: 550,
    helperDescentMs: 600,
    // Screen pixels per second. The player uses this same speed as the partner.
    walkSpeedPxPerSec: 540,
    // Matching beat before the partner is shown. The hourglass is replaced by a check, then the screen holds.
    matchWaitMs: [200, 1500],
    matchSettleMs: 500,
    // Partner travel still lasts the same time. The irregularity is late presses, brief releases, and a small horizontal overshoot or undershoot.
    // A rare mistake adds a fixed beat; the rest of that sequence is sped up so the total stays partnerSequenceMs.
    partnerControl: {
        startDelay: [0.06, 0.16],
        pauseChance: 0.6,
        dragPauseChance: 0.35,
        pauseLength: [0.06, 0.11],
        overshootChance: 0.34,
        undershootChance: 0.28,
        overshoot: [0.04, 0.08],
        undershoot: [0.05, 0.12],
        correctLength: [0.1, 0.16],
        mistakeChance: 0.18,
        mistakeMs: 700,
        // Ladder slip: the ladder stays put for a second while the partner walks on,
        // then a second to walk back and pick it up. The rest of the sequence is
        // sped up by this much so the whole partner animation still ends on time.
        ladderMistakeMs: 2000
    },
    snapDistancePx: 100,
    grabDistancePx: 100,
    wanderRadiusPx: 60,
    wanderPauseMs: [1500, 3000],
    wanderChance: 0.3,
    iconHeightPx: 300,
    edgeMarginPx: 100,
    keyBarHeight: 78,
    medalHeightPx: 150,
    rewardMoveMs: 360,
    rewardHoldMs: 360,
    rewardAbsorbMs: 560,
    // Both earnings stay up this long before the player's medal flies to the total.
    payoffHoldMs: 800,
    // Matches the score-flash-gain duration. The counter turns green during the flight and is back to normal as the screen moves on.
    rewardFlashMs: 340,
    // Matches score-flash-loss. The offer stays up long enough to see the total drop after a rejection.
    rejectCostFlashMs: 900,
    fadeMs: 400,
    failMoveMs: 650,
    failHoldMs: 1700,
    failClockScale: 2.5,
    timeoutFlashMs: 2500,

    colors: {
        button: "#f4d36a",
        buttonStroke: "#b8860b",
        // Trial apples keep the SVG red, or this gold, chosen per apple.
        appleGold: "#e2b100",
        ink: "#1c1c1c",
        ladderGlow: "#ffd25a",
        mask: "#000000",
        failRed: "#d10c0c",
        previewBox: "#ffffff99",
        labelPill: "#000000",
        selectStroke: "#6495ed"
    },

    // Practice-trial captions. Adapted from the Scannimals partner speech bubble.
    speechBubble: {
        tipGap: 16,
        dimOpacity: 0.2,
        fill: "#faf8eb",
        fillOpacity: 0.92,
        stroke: "#4b5563",
        strokeWidth: 3,
        cornerRadius: 28,
        textColor: "#1e3a5f",
        fontSize: 32,
        maxWidth: 620,
        minWidth: 280,
        paddingX: 28,
        paddingY: 22,
        triangleBase: 36,
        triangleDepth: 28,
        buttonWidth: 320,
        buttonHeight: 70,
        buttonGap: 22,
        fadeTime: 280,
        edgeMargin: 24,
        highlightFilter: "brightness(1.18) drop-shadow(0px 0px 6px #fff6b0) drop-shadow(0px 0px 18px #ffe566) drop-shadow(0px 0px 42px rgba(255, 196, 0, 1))"
    },

    // Sun path shown between trials. baselineY is the horizon the icons and the bar share.
    dayClock: {
        advanceMs: 1000,
        sunsetHoldMs: 1000,
        baselineY: 580,
        arcWidth: 720,
        arcRise: 140,
        arcStrokeWidth: 8,
        // Pull the arc in from each end of the bar so the round caps stay inside it.
        arcInset: 8,
        barHeight: 22,
        iconSize: 136,
        iconGap: 68,
        sunRadius: 25,
        rayInner: 31,
        rayOuter: 48,
        rayHalf: 6,
        captionGap: 72,
        captionSize: 40,
        barTrack: "#f4ecdf",
        barStroke: "#e0d0b4",
        progressStart: "#ffe08a",
        progressMid: "#b7dff2",
        progressEnd: "#ef8f38",
        arc: "#d0d0d0",
        sunFill: "#ffd23a",
        sunStroke: "#e09a14",
        sunRim: "#fffaf0",
        sunRay: "#f0b429",
        sunHighlight: "#fff6c2",
        sunriseSky: "#fff3c9",
        sunriseGround: "#9dbf70",
        sunriseBand: "#86a85c",
        sunriseRay: "#f0b429",
        sunriseSun: "#ffd23a",
        sunriseSunStroke: "#e09a14",
        sunriseFrame: "#ead9a6",
        sunsetSky: "#ffcba3",
        sunsetGround: "#6e8c56",
        sunsetBand: "#5e7848",
        sunsetRay: "#e36b2c",
        sunsetSun: "#f07828",
        sunsetSunStroke: "#d26516",
        sunsetFrame: "#f0c09a"
    }
};

const SVG_NS = "http://www.w3.org/2000/svg";

function el(name, attrs) {
    const node = document.createElementNS(SVG_NS, name);
    if (attrs) {
        Object.keys(attrs).forEach((key) => {
            if (attrs[key] !== undefined && attrs[key] !== null) node.setAttribute(key, attrs[key]);
        });
    }
    return node;
}

function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function tween(ms, frame, keepGoing) {
    return new Promise((resolve) => {
        const t0 = performance.now();
        function step(now) {
            if (keepGoing && !keepGoing()) return resolve();
            const t = ms <= 0 ? 1 : Math.min(1, (now - t0) / ms);
            frame(t);
            if (t < 1) requestAnimationFrame(step);
            else resolve();
        }
        requestAnimationFrame(step);
    });
}

function lerp(a, b, t) {
    return a + (b - a) * t;
}

function lerpHex(from, to, t) {
    const channel = (hex, index) => parseInt(hex.slice(index, index + 2), 16);
    const mixed = [1, 3, 5].map((index) => Math.round(channel(from, index) + (channel(to, index) - channel(from, index)) * t));
    return "#" + mixed.map((value) => value.toString(16).padStart(2, "0")).join("");
}

function uniform(min, max) {
    return min + Math.random() * (max - min);
}

function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const swap = copy[i];
        copy[i] = copy[j];
        copy[j] = swap;
    }
    return copy;
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

async function loadSvgDocument(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Could not load " + url);
    const doc = new DOMParser().parseFromString(await response.text(), "image/svg+xml");
    if (doc.querySelector("parsererror")) throw new Error("Could not parse " + url);
    return doc;
}

function cloneSvgById(doc, id) {
    const node = doc.getElementById(id);
    if (!node) throw new Error("Missing SVG element #" + id);
    const clone = document.importNode(node, true);
    clone.removeAttribute("id");
    clone.querySelectorAll("[id]").forEach((child) => child.removeAttribute("id"));
    return clone;
}

function placeByHeight(node, cx, cy, height) {
    const box = node.getBBox();
    const scale = height / box.height;
    const bx = box.x + box.width / 2;
    const by = box.y + box.height / 2;
    node.setAttribute("transform", "translate(" + cx + " " + cy + ") scale(" + scale + ") translate(" + (-bx) + " " + (-by) + ")");
}

function fitInBox(node, x, y, width, height, pad) {
    const box = node.getBBox();
    const scale = Math.min((width - pad) / box.width, (height - pad) / box.height);
    const bx = box.x + box.width / 2;
    const by = box.y + box.height / 2;
    const cx = x + width / 2;
    const cy = y + height / 2;
    node.setAttribute("transform", "translate(" + cx + " " + cy + ") scale(" + scale + ") translate(" + (-bx) + " " + (-by) + ")");
}

function centerText(text, x, y, size, className) {
    const node = el("text", { x: x, y: y, class: className || "center-copy" });
    node.textContent = text;
    node.setAttribute("text-anchor", "middle");
    node.setAttribute("dominant-baseline", "central");
    node.setAttribute("font-size", size);
    return node;
}

function wrapTextLines(parent, text, fontSize, maxWidth, className) {
    const probe = el("text", { "font-size": fontSize, visibility: "hidden" });
    if (className) probe.setAttribute("class", className);
    parent.appendChild(probe);
    const words = String(text).split(/\s+/).filter(Boolean);
    const lines = [];
    let line = "";
    words.forEach((word) => {
        const candidate = line ? line + " " + word : word;
        probe.textContent = candidate;
        if (line && probe.getComputedTextLength() > maxWidth) {
            lines.push(line);
            line = word;
        } else {
            line = candidate;
        }
    });
    if (line) lines.push(line);
    probe.remove();
    return lines;
}

function leftTextBlock(lines, x, y, fontSize, leading, className) {
    const group = el("g");
    lines.forEach((line, index) => {
        const node = el("text", { x: x, y: y + index * leading, "font-size": fontSize, class: className || "left-copy" });
        node.setAttribute("dominant-baseline", "central");
        node.textContent = line;
        group.appendChild(node);
    });
    return group;
}

function drawWrappedParagraphs(parent, paragraphs, x, y, maxWidth, fontSize, leading, paragraphGap, className) {
    let baseline = y;
    paragraphs.forEach((paragraph, index) => {
        const lines = wrapTextLines(parent, paragraph, fontSize, maxWidth);
        if (!lines.length) return;
        parent.appendChild(leftTextBlock(lines, x, baseline, fontSize, leading, className));
        baseline += (lines.length - 1) * leading;
        if (index < paragraphs.length - 1) baseline += leading + paragraphGap;
    });
    return baseline + fontSize / 2;
}

function makeNameField(x, y, width, height, onInput) {
    const frame = el("foreignObject", {
        x: x,
        y: y,
        width: width,
        height: height,
        class: "player-name-frame"
    });
    const field = document.createElementNS("http://www.w3.org/1999/xhtml", "input");
    field.type = "text";
    field.className = "player-name-input";
    field.maxLength = 16;
    field.placeholder = "Type your name";
    field.setAttribute("aria-label", "Your name");
    field.autocomplete = "off";
    field.spellcheck = false;
    field.addEventListener("input", () => onInput(field.value));
    frame.appendChild(field);
    return frame;
}

function makeTextArea(x, y, width, height, onInput, label) {
    const frame = el("foreignObject", {
        x: x,
        y: y,
        width: width,
        height: height,
        class: "open-answer-frame"
    });
    const field = document.createElementNS("http://www.w3.org/1999/xhtml", "textarea");
    field.className = "open-answer";
    if (label) field.setAttribute("aria-label", label);
    field.addEventListener("input", () => onInput(field.value));
    frame.appendChild(field);
    return frame;
}

// Belief rating. The thumb position is the stored value: 0 is "not at all", 100 is "fully".
function makeBeliefSlider(x, y, width, height, value, onInput, label) {
    const frame = el("foreignObject", {
        x: x,
        y: y,
        width: width,
        height: height,
        class: "belief-slider-frame"
    });
    const wrap = document.createElementNS("http://www.w3.org/1999/xhtml", "div");
    wrap.className = "belief-slider";
    const field = document.createElementNS("http://www.w3.org/1999/xhtml", "input");
    field.type = "range";
    field.min = "0";
    field.max = "100";
    field.step = "1";
    field.value = String(value);
    field.className = "belief-slider-input";
    if (label) field.setAttribute("aria-label", label);
    field.addEventListener("input", () => onInput(Number(field.value)));
    const ends = document.createElementNS("http://www.w3.org/1999/xhtml", "div");
    ends.className = "belief-slider-ends";
    const low = document.createElementNS("http://www.w3.org/1999/xhtml", "span");
    low.textContent = "not at all";
    const high = document.createElementNS("http://www.w3.org/1999/xhtml", "span");
    high.textContent = "fully";
    ends.append(low, high);
    wrap.append(field, ends);
    frame.appendChild(wrap);
    return frame;
}

// Stand-in reward medal: a number centered in a circle. Drawn for whatever amount
// the trial uses, so the reward list can change without new medal art.
// Lowest is bronze, low is copper, medium is silver, and high is gold.
let pointMedalSerial = 0;

function medalPalette(amount) {
    const levels = (typeof StimulusSettings !== "undefined" && StimulusSettings.rewardLevels) || {};
    const palette = {
        lowest: { fill: "#cd7f32", stroke: "#7a4518", ink: "#3e2412" },
        low: { fill: "#d7a36a", stroke: "#8d5a2b", ink: "#3e2412" },
        medium: { fill: "#e6e9ee", stroke: "#8d949e", ink: "#2c333b" },
        high: { fill: "#f4d36a", stroke: "#b8860b", ink: "#5c3d08" },
        highest: { crystal: true, stroke: "#2f7eb8", ink: "#12344f" }
    };
    const names = Object.keys(levels);
    for (let i = 0; i < names.length; i++) {
        if (Number(levels[names[i]]) === Number(amount) && palette[names[i]]) return palette[names[i]];
    }
    return palette.high;
}

function makePointMedal(amount) {
    const style = medalPalette(amount);
    const group = el("g", { class: "point-medal" });
    const radius = 50;
    let fill = style.fill;
    if (style.crystal) {
        const id = "medal-crystal-" + (pointMedalSerial++);
        const defs = el("defs");
        const grad = el("radialGradient", { id: id, cx: "36%", cy: "32%", r: "78%" });
        grad.appendChild(el("stop", { offset: "0%", "stop-color": "#ffffff" }));
        grad.appendChild(el("stop", { offset: "42%", "stop-color": "#d9f3ff" }));
        grad.appendChild(el("stop", { offset: "100%", "stop-color": "#5aa6dc" }));
        defs.appendChild(grad);
        group.appendChild(defs);
        fill = "url(#" + id + ")";
    }
    group.appendChild(el("circle", {
        cx: 0,
        cy: 0,
        r: radius,
        fill: fill,
        stroke: style.stroke,
        "stroke-width": 6
    }));
    const text = String(amount);
    const label = centerText(text, 0, 0, text.length > 1 ? 36 : 48, "point-medal-label");
    label.setAttribute("fill", style.ink);
    label.setAttribute("font-weight", "700");
    label.style.pointerEvents = "none";
    group.appendChild(label);
    return group;
}

// Small point token for the Reject button. Drawn directly so the amount stays readable at button size.
function makeRejectCostIcon(amount) {
    const group = el("g", { class: "reject-cost-icon" });
    group.appendChild(el("circle", {
        cx: 0,
        cy: 0,
        r: 28,
        fill: "#f3b2a8",
        stroke: "#8a3028",
        "stroke-width": 3
    }));
    group.appendChild(el("circle", {
        cx: 0,
        cy: 0,
        r: 21,
        fill: "#d6453c"
    }));
    const label = centerText("-" + amount, 0, 1, 28, "reject-cost-label");
    label.style.pointerEvents = "none";
    group.appendChild(label);
    return group;
}

// Puts an icon on the right side of a button label and keeps the pair centered.
function placeButtonIcon(button, icon, height, gap) {
    const label = button.querySelector(".ui-button-label");
    const face = button.querySelector(".ui-button-face");
    const width = Number(face.getAttribute("width"));
    const faceX = Number(face.getAttribute("x"));
    const faceY = Number(face.getAttribute("y"));
    const faceH = Number(face.getAttribute("height"));
    icon.style.pointerEvents = "none";
    button.appendChild(icon);

    const token = icon.querySelector(".reject-cost-label");
    const plate = icon.querySelector("path");
    if (token && plate) {
        const plateBox = plate.getBBox();
        token.setAttribute("x", plateBox.x + plateBox.width / 2);
        token.setAttribute("y", plateBox.y + plateBox.height / 2);
    }

    const raw = icon.getBBox();
    let iconH = height;
    const textW = label.getComputedTextLength();
    let iconW = raw.height > 0 ? raw.width * (iconH / raw.height) : height;
    const available = width - 36;
    if (textW + gap + iconW > available && raw.width > 0) {
        iconW = Math.max(32, available - gap - textW);
        iconH = iconW * (raw.height / raw.width);
    }
    const total = textW + gap + iconW;
    const left = faceX + (width - total) / 2;
    label.setAttribute("x", left + textW / 2);
    placeByHeight(icon, left + textW + gap + iconW / 2, faceY + faceH / 2, iconH);
}

function makeButton(label, cx, cy, width, height, onPress) {
    const group = el("g", { class: "ui-button" });
    group.appendChild(el("rect", {
        x: cx - width / 2,
        y: cy - height / 2,
        width: width,
        height: height,
        rx: 18,
        class: "ui-button-face"
    }));
    const text = centerText(label, cx, cy, Math.round(height * 0.42), "ui-button-label");
    text.style.pointerEvents = "none";
    group.appendChild(text);
    group.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        onPress();
    });
    return group;
}

function makeKeyCap(label, cx, cy, width, height, fontSize) {
    const group = el("g", { class: "hat_drop_key" });
    const lip = el("rect", {
        x: cx - width / 2,
        y: cy - height / 2 + 5,
        width: width,
        height: height,
        rx: 14,
        fill: "#cfc8b8",
        stroke: "#4b5563",
        "stroke-width": 4,
        class: "hat_drop_key_lip"
    });
    const face = el("rect", {
        x: cx - width / 2,
        y: cy - height / 2 - 2,
        width: width,
        height: height,
        rx: 14,
        fill: "#f4efe4",
        stroke: "#4b5563",
        "stroke-width": 4,
        class: "hat_drop_key_face"
    });
    const glyph = centerText(label, cx, cy - 2, fontSize || (width >= 140 ? 22 : 28), "hat_drop_key_glyph");
    glyph.style.pointerEvents = "none";
    group.append(lip, face, glyph);
    group._face = face;
    group._lip = lip;
    group._glyph = glyph;
    group._faceY = cy - height / 2 - 2;
    group._lipY = cy - height / 2 + 5;
    group._glyphY = cy - 2;
    group._pressed = false;
    return group;
}

function setKeyCapPressed(group, pressed) {
    if (!group || group._pressed === pressed) return;
    group._pressed = pressed;
    const dy = pressed ? 7 : 0;
    group._face.setAttribute("y", group._faceY + dy);
    group._lip.setAttribute("y", group._lipY + dy);
    group._glyph.setAttribute("y", group._glyphY + dy);
    group.classList.toggle("is-pressed", pressed);
}

function makeWindIcon() {
    const group = el("g", { class: "wind-icon" });
    const strokes = [
        { d: "M 8 28 C 26 28 30 4 48 4 C 62 4 68 22 80 22", width: 5.5 },
        { d: "M 2 54 C 26 54 32 26 54 26 C 72 26 80 48 96 48", width: 6 },
        { d: "M 14 80 C 34 80 40 56 58 56 C 72 56 78 74 90 74", width: 5.5 }
    ];
    strokes.forEach((line) => {
        group.appendChild(el("path", {
            d: line.d,
            fill: "none",
            stroke: "#767c82",
            "stroke-width": line.width,
            "stroke-linecap": "round",
            "stroke-linejoin": "round"
        }));
    });
    return group;
}

function spawnSparkles(parent, cx, cy) {
    const bursts = [
        { dx: -90, dy: -80, delay: 0, scale: 2.2 },
        { dx: 100, dy: -30, delay: 160, scale: 1.6 },
        { dx: -40, dy: 90, delay: 320, scale: 1.9 }
    ];
    bursts.forEach((burst) => {
        setTimeout(() => {
            const sparkle = el("path", {
                d: "M 0 -30 Q 0 0 30 0 Q 0 0 0 30 Q 0 0 -30 0 Q 0 0 0 -30 Z",
                fill: "gold",
                stroke: "white",
                "stroke-width": 3
            });
            const x = cx + burst.dx;
            const y = cy + burst.dy;
            sparkle.style.transformBox = "fill-box";
            sparkle.style.transformOrigin = "center";
            sparkle.style.transform = "translate(" + x + "px, " + y + "px) scale(0) rotate(-45deg)";
            parent.appendChild(sparkle);
            setTimeout(() => {
                sparkle.style.transition = "transform 420ms cubic-bezier(0.175, 0.885, 0.32, 1.275)";
                sparkle.style.transform = "translate(" + x + "px, " + y + "px) scale(" + burst.scale + ") rotate(135deg)";
            }, 20);
            setTimeout(() => {
                sparkle.style.transition = "transform 500ms linear, opacity 400ms ease-in";
                sparkle.style.transform = "translate(" + x + "px, " + y + "px) scale(0) rotate(300deg)";
                sparkle.style.opacity = "0";
                setTimeout(() => sparkle.remove(), 420);
            }, 700);
        }, burst.delay);
    });
}
