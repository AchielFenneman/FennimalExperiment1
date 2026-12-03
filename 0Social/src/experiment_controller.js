// Directs the session: character creation, instructions, computer practice, partner matching, the days, and the closing questions.
// Session records are written by DataController in data_storage.js.
// SKIP_TO=questions opens the final questionnaire without the harvests.
// SKIP_TO=block2 opens day 2 and continues from there. block1 and block3 work the same way.
// SKIP_TO=align opens one partner-help trial. The clock does not end it.

function skipToQuestions() {
    try {
        return new URL(window.location.href).searchParams.get("SKIP_TO") === "questions";
    } catch (error) {
        return false;
    }
}

function skipToAlignTrial() {
    try {
        return new URL(window.location.href).searchParams.get("SKIP_TO") === "align";
    } catch (error) {
        return false;
    }
}

// 0-based block index, or null when the URL is a normal session.
function skipBlockIndex() {
    try {
        const value = new URL(window.location.href).searchParams.get("SKIP_TO") || "";
        const match = /^block([1-9])$/.exec(value);
        if (!match) return null;
        const index = Number(match[1]) - 1;
        if (!StimulusSettings.blocks[index]) return null;
        return index;
    } catch (error) {
        return null;
    }
}

class IconFactory {
    constructor(playerDoc) {
        this.playerDoc = playerDoc;
    }

    create(gender, pose, colors) {
        const source = this.playerDoc.getElementById("icon_player_" + gender + "_" + pose);
        if (!source) throw new Error("Missing icon icon_player_" + gender + "_" + pose);
        const clone = document.importNode(source, true);
        clone.removeAttribute("id");
        clone.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
        Object.keys(colors).forEach((key) => {
            clone.querySelectorAll("." + key).forEach((node) => {
                node.style.fill = colors[key];
            });
        });
        return clone;
    }
}

// Icon art is drawn on a 120-unit grid. The horizon sits at y = 82.
const DAY_ICON_UNIT = 120;
const DAY_ICON_HORIZON = 82;

function makeHourglass() {
    const glass = el("g", { class: "hourglass" });
    const sand = "#e2b15a";
    const frame = "#6f6458";
    glass.appendChild(el("path", {
        d: "M -14 -24 H 14 M -14 24 H 14 M -13 -22 L 13 -22 L 1.4 -1.2 L 13 22 L -13 22 L -1.4 -1.2 Z",
        fill: "none",
        stroke: frame,
        "stroke-width": 3.2,
        "stroke-linejoin": "round",
        "stroke-linecap": "round"
    }));
    glass.appendChild(el("path", {
        d: "M -7.2 -20.2 L 7.2 -20.2 L 1.1 -2.4 Z",
        fill: sand
    }));
    glass.appendChild(el("path", {
        d: "M -11.2 21.2 L 11.2 21.2 L 1.2 3.2 Z",
        fill: sand
    }));
    glass.appendChild(el("rect", {
        x: -1.1,
        y: -3.2,
        width: 2.2,
        height: 6.4,
        rx: 1,
        fill: sand
    }));
    return glass;
}

function makeReadyCheck() {
    const mark = el("g", { class: "ready-check" });
    mark.appendChild(el("circle", {
        cx: 0,
        cy: 0,
        r: 22,
        fill: "#2f9e4f"
    }));
    mark.appendChild(el("path", {
        d: "M -11 1.5 L -3.5 9.5 L 12 -8",
        fill: "none",
        stroke: "#ffffff",
        "stroke-width": 4.6,
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
    }));
    return mark;
}

function rayTriangle(angle, inner, outer, half) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const px = Math.cos(angle + Math.PI / 2) * half;
    const py = Math.sin(angle + Math.PI / 2) * half;
    const baseX = cos * inner;
    const baseY = sin * inner;
    return "M " + (baseX + px) + " " + (baseY + py) +
        " L " + (cos * outer) + " " + (sin * outer) +
        " L " + (baseX - px) + " " + (baseY - py) + " Z";
}

class DayClock {
    constructor(parent) {
        const spec = GenParam.dayClock;
        const icon = spec.iconSize;
        const gap = spec.iconGap;
        const total = icon + gap + spec.arcWidth + gap + icon;
        const left = (GenParam.screen.width - total) / 2;

        this.x0 = left + icon + gap;
        this.x1 = this.x0 + spec.arcWidth;
        this.baseline = spec.baselineY;
        this.rise = spec.arcRise;
        this.barX = this.x0;
        this.barY = this.baseline - spec.barHeight / 2;
        this.barW = spec.arcWidth;
        this.barH = spec.barHeight;
        this.progress = 0;

        this.group = el("g", { id: "day-clock" });
        parent.appendChild(this.group);

        const scale = icon / DAY_ICON_UNIT;
        this.captionY = this.baseline + (DAY_ICON_UNIT - DAY_ICON_HORIZON) * scale + spec.captionGap;

        this.group.appendChild(this.makeEndIcon("sunrise", left));
        this.group.appendChild(this.makeEndIcon("sunset", this.x1 + gap));
        this.group.appendChild(this.makeArc());
        this.makeBar();
        this.sun = this.makeSun();
        this.group.appendChild(this.sun);
        this.setProgress(0);
    }

    // Quadratic arch. The control point is twice the peak, so the sun reaches `rise` at midday.
    arcPoint(t) {
        const height = this.rise * 2;
        return {
            x: lerp(this.x0, this.x1, t),
            y: this.baseline - 2 * t * (1 - t) * height
        };
    }

    makeArc() {
        const spec = GenParam.dayClock;
        const inset = spec.arcInset;
        const x0 = this.x0 + inset;
        const x1 = this.x1 - inset;
        const mid = (x0 + x1) / 2;
        const controlY = this.baseline - this.rise * 2;
        return el("path", {
            d: "M " + x0 + " " + this.baseline + " Q " + mid + " " + controlY + " " + x1 + " " + this.baseline,
            fill: "none",
            stroke: spec.arc,
            "stroke-width": spec.arcStrokeWidth,
            "stroke-linecap": "round",
            class: "day-arc"
        });
    }

    makeBar() {
        const spec = GenParam.dayClock;
        const defs = el("defs");
        const gradient = el("linearGradient", {
            id: "day-bar-gradient",
            gradientUnits: "userSpaceOnUse",
            x1: this.barX,
            y1: 0,
            x2: this.barX + this.barW,
            y2: 0
        });
        gradient.appendChild(el("stop", { offset: "0%", "stop-color": spec.progressStart }));
        gradient.appendChild(el("stop", { offset: "32%", "stop-color": spec.progressMid }));
        gradient.appendChild(el("stop", { offset: "68%", "stop-color": spec.progressMid }));
        gradient.appendChild(el("stop", { offset: "100%", "stop-color": spec.progressEnd }));
        defs.appendChild(gradient);
        this.group.appendChild(defs);

        this.group.appendChild(el("rect", {
            x: this.barX,
            y: this.barY,
            width: this.barW,
            height: this.barH,
            rx: this.barH / 2,
            fill: spec.barTrack,
            class: "day-bar"
        }));
        this.barFill = el("rect", {
            x: this.barX,
            y: this.barY,
            width: 0,
            height: this.barH,
            rx: this.barH / 2,
            fill: "url(#day-bar-gradient)"
        });
        this.group.appendChild(this.barFill);
        this.group.appendChild(el("rect", {
            x: this.barX,
            y: this.barY,
            width: this.barW,
            height: this.barH,
            rx: this.barH / 2,
            fill: "none",
            stroke: spec.barStroke,
            "stroke-width": 2
        }));
    }

    makeSun() {
        const spec = GenParam.dayClock;
        const sun = el("g", { class: "day-sun" });
        for (let i = 0; i < 8; i++) {
            const angle = -Math.PI / 2 + (Math.PI * 2 * i) / 8;
            sun.appendChild(el("path", {
                d: rayTriangle(angle, spec.rayInner, spec.rayOuter, spec.rayHalf),
                fill: spec.sunRay
            }));
        }
        sun.appendChild(el("circle", { r: spec.sunRadius + 3, fill: spec.sunRim }));
        sun.appendChild(el("circle", {
            r: spec.sunRadius,
            fill: spec.sunFill,
            stroke: spec.sunStroke,
            "stroke-width": 2.5
        }));
        sun.appendChild(el("circle", {
            cx: -spec.sunRadius * 0.28,
            cy: -spec.sunRadius * 0.32,
            r: spec.sunRadius * 0.22,
            fill: spec.sunHighlight
        }));
        return sun;
    }

    makeEndIcon(kind, originX) {
        const spec = GenParam.dayClock;
        const rising = kind === "sunrise";
        const scale = spec.iconSize / DAY_ICON_UNIT;
        const originY = this.baseline - DAY_ICON_HORIZON * scale;
        const size = spec.iconSize;
        const u = (unit) => unit * scale;
        const clipId = "day-icon-" + kind;

        const wrap = el("g", { class: "day-end-icon" });
        const defs = el("defs");
        const clip = el("clipPath", { id: clipId, clipPathUnits: "userSpaceOnUse" });
        clip.appendChild(el("rect", {
            x: originX,
            y: originY,
            width: size,
            height: size,
            rx: size * 0.22
        }));
        defs.appendChild(clip);
        wrap.appendChild(defs);

        const art = el("g", { "clip-path": "url(#" + clipId + ")" });
        art.appendChild(el("rect", {
            x: originX,
            y: originY,
            width: size,
            height: size,
            fill: rising ? spec.sunriseSky : spec.sunsetSky
        }));

        const sunR = u(rising ? 22 : 23);
        const sunCx = originX + u(60);
        const sunCy = originY + u(rising ? 60 : 90);
        const rayCount = 7;
        for (let i = 0; i < rayCount; i++) {
            const angle = Math.PI + (Math.PI * i) / (rayCount - 1);
            const inner = sunR + u(4);
            const outer = sunR + u(rising ? 16 : 13);
            art.appendChild(el("line", {
                x1: sunCx + Math.cos(angle) * inner,
                y1: sunCy + Math.sin(angle) * inner,
                x2: sunCx + Math.cos(angle) * outer,
                y2: sunCy + Math.sin(angle) * outer,
                stroke: rising ? spec.sunriseRay : spec.sunsetRay,
                "stroke-width": 3.5,
                "stroke-linecap": "round"
            }));
        }
        art.appendChild(el("circle", {
            cx: sunCx,
            cy: sunCy,
            r: sunR,
            fill: rising ? spec.sunriseSun : spec.sunsetSun,
            stroke: rising ? spec.sunriseSunStroke : spec.sunsetSunStroke,
            "stroke-width": 2
        }));
        const groundY = originY + u(DAY_ICON_HORIZON);
        art.appendChild(el("rect", {
            x: originX,
            y: groundY,
            width: size,
            height: size - u(DAY_ICON_HORIZON) + 2,
            fill: rising ? spec.sunriseGround : spec.sunsetGround
        }));
        art.appendChild(el("rect", {
            x: originX,
            y: groundY,
            width: size,
            height: u(7),
            fill: rising ? spec.sunriseBand : spec.sunsetBand
        }));
        art.appendChild(this.makeArrow(
            originX + u(98),
            originY + u(30),
            rising,
            rising ? spec.sunriseSunStroke : spec.sunsetSunStroke,
            u(30)
        ));
        wrap.appendChild(art);
        wrap.appendChild(el("rect", {
            x: originX,
            y: originY,
            width: size,
            height: size,
            rx: size * 0.22,
            fill: "none",
            stroke: rising ? spec.sunriseFrame : spec.sunsetFrame,
            "stroke-width": 2.5
        }));
        return wrap;
    }

    makeArrow(cx, cy, pointingUp, color, length) {
        const head = length * 0.46;
        const half = length * 0.34;
        const dir = pointingUp ? -1 : 1;
        const tipY = cy + dir * (length / 2);
        const tailY = cy - dir * (length / 2);
        const neckY = tipY - dir * head;
        const arrow = el("g", { class: "day-arrow" });
        arrow.appendChild(el("line", {
            x1: cx,
            y1: tailY,
            x2: cx,
            y2: neckY,
            stroke: color,
            "stroke-width": Math.max(3, length * 0.16),
            "stroke-linecap": "round"
        }));
        arrow.appendChild(el("path", {
            d: "M " + cx + " " + tipY +
                " L " + (cx - half) + " " + neckY +
                " L " + (cx + half) + " " + neckY + " Z",
            fill: color
        }));
        return arrow;
    }

    setProgress(t) {
        const shown = clamp(t, 0, 1);
        this.progress = shown;
        this.barFill.setAttribute("width", String(this.barW * shown));
        const point = this.arcPoint(shown);
        this.sun.setAttribute("transform", "translate(" + point.x + " " + point.y + ")");
    }

    animateTo(t) {
        const from = this.progress;
        const to = clamp(t, 0, 1);
        if (Math.abs(to - from) < 0.0001) {
            this.setProgress(to);
            return Promise.resolve();
        }
        return tween(GenParam.dayClock.advanceMs, (u) => {
            const eased = u * u * (3 - 2 * u);
            this.setProgress(lerp(from, to, eased));
        });
    }
}

class ExperimentController {
    constructor(svg) {
        this.svg = svg;
        this.dataController = new DataController();
        this.stage = el("g", { id: "stage" });
        this.scoreNode = null;
        this.svg.appendChild(this.stage);
        this.cast = {
            player: { gender: "male", colors: {}, name: "" },
            partner: { gender: "female", colors: {}, name: "" }
        };
        this.dayClockExplained = false;
        this.pickerOfferExplained = false;
        this.scoreEnabled = false;
    }

    async start() {
        try {
            this.showMessage("Loading…");
            const helpersReady = await waitForFirebaseSessionHelpers();
            let earlySession = { mode: "anonymous", sessionId: String(Date.now()) };
            if (helpersReady) {
                try {
                    earlySession = await window.resolveParticipantSessionClaim();
                } catch (error) {
                    console.warn("Session claim lookup failed; continuing as a new session", error);
                }
            }
            if (earlySession.mode === "blocked_completed") {
                this.clearStage();
                showStudyCompletedScreen(earlySession.message);
                return;
            }
            await this.dataController.finalizeSession(earlySession);
            if (skipToQuestions()) {
                this.prepareSkipCast();
                await this.showOpenQuestions();
                const payment = this.dataController.preparePayment();
                await this.showPaymentReveal(payment);
                await this.showCompletionCode(payment);
                return;
            }
            await this.dataController.ensureTrialOrder();
            this.prepareOfferQueues();
            await this.loadAssets();
            if (skipToAlignTrial()) {
                this.prepareBlockSkipCast();
                this.scoreEnabled = true;
                await this.runAlignTrial();
                return;
            }
            if (this.dataController.hasRestoredCast()) {
                this.dataController.applyCast(this.cast);
            }
            const startBlock = skipBlockIndex();
            if (startBlock != null) {
                this.prepareBlockSkipCast();
                this.scoreEnabled = true;
                this.dayClockExplained = true;
                this.pickerOfferExplained = true;
            } else {
                if (!this.cast.player.name) {
                    await this.showCharacterCreation();
                    await this.dataController.lockCast(this.cast);
                }
                await this.showTaskInstructions();
                this.dataController.recordTimestamp("instructions_ended");
                this.dataController.storeAllData(false);
                await this.runPracticeBlock();
                this.dataController.recordTimestamp("practice_ended");
                this.dataController.storeAllData(false);
                await this.showPartnerMatch();
                await this.showPartnerIntro();
            }
            const blockCount = StimulusSettings.blocks.length;
            for (let block = startBlock == null ? 0 : startBlock; block < blockCount; block++) {
                // Whole seconds, same clock as the other session stamps. The interval
                // includes the role page, the opening Ready screen, every offer, and
                // the sunset. instructions_ended and practice_ended sit before block 1,
                // with the partner match and introduction between practice and day 1.
                const dayNumber = block + 1;
                this.dataController.recordTimestamp("block_" + dayNumber + "_started");
                this.dataController.storeAllData(false);
                await this.showBlockRole(block);
                if (block === 0) this.scoreEnabled = true;
                await this.showReadyScreen(GenParam.readyIntroPartnerMs);
                await this.runBlock(block);
                this.dataController.recordTimestamp("block_" + dayNumber + "_ended");
                this.dataController.storeAllData(false);
            }
            await this.showEnd();
            await this.showOpenQuestions();
            const payment = this.dataController.preparePayment();
            await this.showPaymentReveal(payment);
            await this.showCompletionCode(payment);
        } catch (error) {
            console.error(error);
            this.showMessage(error.message || "Something went wrong.");
        }
    }

    // Testing shortcut for SKIP_TO=blockN. Reuses a saved cast, and otherwise
    // fills two preset characters so the day can start without the icon screen.
    prepareBlockSkipCast() {
        this.prepareSkipCast();
        const presets = StimulusSettings.characterPresets;
        const paint = (person, choices) => {
            if (person.colors && person.colors.skin) return;
            person.gender = presets.type.options[choices.type];
            person.colors = Object.assign(
                {
                    skin: presets.skin_color.options[choices.skin_color],
                    hair: presets.hair_color.options[choices.hair_color]
                },
                presets.outfit.options[choices.outfit]
            );
        };
        paint(this.cast.player, { type: "female", skin_color: "C", hair_color: "C", outfit: "A" });
        paint(this.cast.partner, { type: "male", skin_color: "B", hair_color: "A", outfit: "D" });
        if (!this.cast.player.name) this.cast.player.name = "Alex";
        if (!this.cast.partner.name) {
            const names = StimulusSettings.partnerNames[this.cast.partner.gender] || StimulusSettings.partnerNames.male;
            this.cast.partner.name = names[0];
        }
    }

    // Partner pulls the branch down. The clock stays open. The apple row is random unless
    // ALIGN_APPLES is low, middle, or high. Open with ?SKIP_TO=align, or call experiment.runAlignTrial().
    async runAlignTrial() {
        if (!this.trialDoc || !this.icons) await this.loadAssets();
        this.prepareBlockSkipCast();
        this.scoreEnabled = true;
        this.refreshScore();
        const rows = [
            { apples: "lower_apple", label: "Low apples" },
            { apples: "middle_apple", label: "Middle apples" },
            { apples: "upper_apple", label: "High apples" }
        ];
        let row = rows[Math.floor(Math.random() * rows.length)];
        try {
            const asked = (new URL(window.location.href).searchParams.get("ALIGN_APPLES") || "").toLowerCase();
            const found = rows.filter((item) => item.apples.indexOf(asked) === 0 || item.label.toLowerCase().indexOf(asked) === 0)[0];
            if (asked && found) row = found;
        } catch (error) {}
        await this.runTrial({
            socialCondition: "cooperation-required",
            rewardAmount: StimulusSettings.rewardLevels.high,
            alignTest: true,
            alignApples: row.apples,
            alignAppleLabel: row.label
        }, { skipRecord: true });
    }

    // A testing shortcut. The questionnaire uses the saved partner when there is one.
    prepareSkipCast() {
        if (this.dataController.hasRestoredCast()) {
            this.dataController.applyCast(this.cast);
        }
        if (!this.cast.partner.name) {
            const names = StimulusSettings.partnerNames[this.cast.partner.gender] || StimulusSettings.partnerNames.female;
            this.cast.partner.name = names[0];
        }
    }

    async loadAssets() {
        this.trialDoc = await loadSvgDocument("SVG/Trial_SVG.svg?v=flow8");
        this.playerDoc = await loadSvgDocument("SVG/Player.svg");
        const defs = this.trialDoc.querySelector("defs");
        if (defs) this.svg.insertBefore(document.importNode(defs, true), this.svg.firstChild);
        this.icons = new IconFactory(this.playerDoc);
    }

    clearStage() {
        this.stage.replaceChildren();
    }

    showMessage(text) {
        this.clearStage();
        this.stage.appendChild(centerText(text, GenParam.screen.width / 2, GenParam.screen.height / 2, 40));
    }

    refreshScore(flash, shownPoints) {
        const practiceReveal = !this.scoreEnabled && flash === "gain";
        if (!this.scoreEnabled && !practiceReveal) {
            this.hideScore();
            return;
        }
        if (this.scoreNode) this.scoreNode.remove();
        const points = shownPoints == null ? this.dataController.totalPoints : shownPoints;
        this.scoreNode = centerText("Points: " + points, GenParam.screen.width / 2, 72, 60, "score-label");
        if (flash === "gain") this.scoreNode.classList.add("score-gain");
        if (flash === "fail") this.scoreNode.classList.add("score-fail");
        if (flash === "loss") this.scoreNode.classList.add("score-loss");
        this.svg.appendChild(this.scoreNode);
    }

    // Practice keeps the total hidden until a harvest pays, then lets it fade as the next trial opens.
    fadeOutPracticeScore() {
        const node = this.scoreNode;
        if (!node || this.scoreEnabled) return Promise.resolve();
        this.scoreNode = null;
        node.classList.remove("score-gain", "score-fail", "score-loss");
        node.classList.add("score-fade");
        return new Promise((resolve) => {
            let settled = false;
            const finish = () => {
                if (settled) return;
                settled = true;
                node.remove();
                resolve();
            };
            node.addEventListener("animationend", finish);
            setTimeout(finish, 650);
        });
    }

    hideScore() {
        if (this.scoreNode) this.scoreNode.remove();
        this.scoreNode = null;
    }

    showCharacterCreation() {
        this.clearStage();
        return new Promise((resolve) => new CharacterCreation(this, resolve));
    }

    showPartnerIntro() {
        this.clearStage();
        if (this.scoreNode) this.scoreNode.remove();
        const width = GenParam.screen.width;
        const name = this.cast.partner.name;
        this.stage.appendChild(centerText("Meet " + name, width / 2, 120, 64));

        const box = el("rect", {
            x: width / 2 - 200,
            y: 180,
            width: 400,
            height: 460,
            rx: 40,
            fill: GenParam.colors.previewBox
        });
        this.stage.appendChild(box);

        const icon = this.icons.create(this.cast.partner.gender, "front", this.cast.partner.colors);
        this.stage.appendChild(icon);
        fitInBox(icon, width / 2 - 200, 180, 400, 460, 70);

        this.stage.appendChild(centerText(partnerIntroText(name), width / 2, 740, 38));
        this.appendProlificId(name, width / 2, 810, 34);
        return new Promise((resolve) => {
            this.stage.appendChild(makeButton("Continue", width / 2, 960, 400, 75, resolve));
        });
    }

    // General introduction. The partner is still unknown, and the point total stays hidden.
    async showTaskInstructions() {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        this.clearStage();
        this.hideScore();
        const width = GenParam.screen.width;
        const board = el("g", { id: "instructions" });
        this.stage.appendChild(board);
        board.appendChild(centerText("Instructions", width / 2, 64, 48));

        const textWidth = 1560;
        const textBottom = drawWrappedParagraphs(
            board,
            generalInstructionParagraphs(),
            (width - textWidth) / 2,
            140,
            textWidth,
            32,
            44,
            20,
            "instructions-copy"
        );

        return new Promise((resolve) => {
            board.appendChild(makeButton("Continue", width / 2, textBottom + 78, 400, 75, resolve));
        });
    }

    // Picker practice: the offer legend, then a guided offer that has to be accepted.
    async showPickerPractice() {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        this.clearStage();
        this.hideScore();
        const width = GenParam.screen.width;
        const board = el("g", { id: "instructions" });
        this.stage.appendChild(board);
        board.appendChild(centerText("Picker practice", width / 2, 52, 46));

        const textWidth = 1560;
        const textBottom = drawWrappedParagraphs(
            board,
            pickerPracticeParagraphs(),
            (width - textWidth) / 2,
            108,
            textWidth,
            28,
            38,
            12,
            "instructions-copy"
        );
        const tableBottom = this.appendLegend(board, textBottom + 28, 360);

        return new Promise((resolve) => {
            board.appendChild(makeButton("Continue", width / 2, tableBottom + 58, 400, 75, resolve));
        });
    }

    async showHelperPracticeIntro() {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        this.clearStage();
        const width = GenParam.screen.width;
        const board = el("g", { id: "instructions" });
        this.stage.appendChild(board);
        board.appendChild(centerText("Helper practice", width / 2, 250, 48));
        const textWidth = 1400;
        const textBottom = drawWrappedParagraphs(
            board,
            helperPracticeParagraphs(),
            (width - textWidth) / 2,
            340,
            textWidth,
            32,
            44,
            18,
            "instructions-copy"
        );
        return new Promise((resolve) => {
            board.appendChild(makeButton("Continue", width / 2, textBottom + 80, 400, 75, resolve));
        });
    }

    // Two portraits, with the assigned role above each one. The point total stays off this page.
    async showBlockRole(blockIndex) {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        this.clearStage();
        this.hideScore();
        const block = StimulusSettings.blocks[blockIndex];
        const width = GenParam.screen.width;
        const helping = isSupportBlock(block);
        const playerRole = helping ? "helper" : "picker";
        const partnerRole = helping ? "picker" : "helper";
        const playerColor = (this.cast.player.colors && this.cast.player.colors.jacket) || "#1c1c1c";
        const partnerColor = (this.cast.partner.colors && this.cast.partner.colors.jacket) || "#1c1c1c";
        const blockCount = StimulusSettings.blocks.length;
        this.stage.appendChild(centerText("Day " + (blockIndex + 1) + " of " + blockCount, width / 2, 100, 48));

        const textWidth = 1460;
        const frame = el("foreignObject", {
            x: (width - textWidth) / 2,
            y: 145,
            width: textWidth,
            height: 140,
            class: "role-line-frame"
        });
        const line = document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        line.className = "role-line";
        line.style.fontSize = "34px";
        line.style.textAlign = "center";
        line.innerHTML = "During this day you have been selected to be the <b style=\"color:" + playerColor + "\">" + playerRole + "</b>, and " +
            this.escapeHtml(this.cast.partner.name) + " has been selected to be the <b style=\"color:" + partnerColor + "\">" + partnerRole + "</b>.";
        frame.appendChild(line);
        this.stage.appendChild(frame);
        const textH = Math.max(48, line.scrollHeight);
        frame.setAttribute("height", String(textH));
        const payWidth = 1500;
        const payFrame = el("foreignObject", {
            x: (width - payWidth) / 2,
            y: 145 + textH + 18,
            width: payWidth,
            height: 120,
            class: "role-line-frame"
        });
        const payLine = document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        payLine.className = "role-line";
        payLine.style.fontSize = "30px";
        payLine.style.textAlign = "center";
        payLine.textContent = blockRolePaySentence(helping, this.cast.partner.name);
        payFrame.appendChild(payLine);
        this.stage.appendChild(payFrame);
        payFrame.setAttribute("height", String(Math.max(40, payLine.scrollHeight)));

        const people = [
            {
                role: playerRole,
                color: playerColor,
                name: (this.cast.player.name || "You") + " (you)",
                gender: this.cast.player.gender,
                colors: this.cast.player.colors,
                x: width / 2 - 340
            },
            {
                role: partnerRole,
                color: partnerColor,
                name: this.cast.partner.name,
                gender: this.cast.partner.gender,
                colors: this.cast.partner.colors,
                x: width / 2 + 340
            }
        ];
        people.forEach((person) => {
            const title = person.role.charAt(0).toUpperCase() + person.role.slice(1);
            const label = centerText(title, person.x, 430, 40);
            label.setAttribute("fill", person.color);
            label.setAttribute("font-weight", "700");
            this.stage.appendChild(label);
            const icon = this.icons.create(person.gender, "front", person.colors);
            this.stage.appendChild(icon);
            placeByHeight(icon, person.x, 640, 280);
            this.stage.appendChild(centerText(person.name, person.x, 830, 32));
        });
        return new Promise((resolve) => {
            this.stage.appendChild(makeButton("Continue", width / 2, 970, 400, 75, resolve));
        });
    }

    appendLegend(parent, top, tableH) {
        const width = GenParam.screen.width;
        const margin = 56;
        const gap = 28;
        const columns = [
            Object.keys(StimulusSettings.rewardLevels).map((level) => StimulusSettings.rewardLevels[level]).sort((a, b) => b - a).map((amount) => ({
                icon: makePointMedal(amount),
                text: rewardLegendText(amount)
            }))
        ];
        if (GenParam.useTreeIcons) {
            columns.push(pickerLegendAppleRows().map((row) => ({
                icon: this.cloneTypeIcon(row + "_apple"),
                text: appleLegendText(row)
            })));
        }
        columns.push([
            { icon: this.makeMysteryPartner(parent), text: overviewPartnerLegendText(true) },
            { icon: makeWindIcon(), text: overviewPartnerLegendText(false) }
        ]);
        const tableW = (width - margin * 2 - gap * (columns.length - 1)) / columns.length;
        columns.forEach((rows, index) => {
            this.drawLegendTable(parent, margin + index * (tableW + gap), top, tableW, tableH, rows);
        });
        return top + tableH;
    }

    // White figure, gray outline, and a question mark. Gender is only a silhouette.
    makeMysteryPartner(parent) {
        const gender = Math.random() < 0.5 ? "male" : "female";
        const icon = this.icons.create(gender, "front", {});
        icon.querySelectorAll("path, ellipse, circle, polygon, rect").forEach((node) => {
            if (node.classList.contains("invisible_element")) {
                node.style.display = "none";
                return;
            }
            if (node.getAttribute("fill") !== "none") node.style.fill = "#ffffff";
            node.style.stroke = "#8a8a8a";
            node.style.strokeWidth = "0.55";
        });
        const group = el("g", { class: "partner-outline" });
        group.appendChild(icon);
        parent.appendChild(group);
        const box = icon.getBBox();
        const mark = centerText("?", box.x + box.width / 2, box.y + box.height * 0.42, box.height * 0.34, "partner-unknown");
        mark.setAttribute("fill", "#111111");
        mark.setAttribute("font-weight", "700");
        mark.style.pointerEvents = "none";
        group.appendChild(mark);
        return group;
    }

    escapeHtml(text) {
        return String(text).replace(/[&<>"']/g, (ch) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            "\"": "&quot;",
            "'": "&#39;"
        }[ch]));
    }

    appendProlificId(name, cx, y, size) {
        const parts = partnerIdLineParts(name);
        const group = el("g", { class: "partner-prolific-id" });
        const clear = el("text", { class: "partner-prolific-id", "font-size": size });
        clear.setAttribute("dominant-baseline", "central");
        clear.textContent = parts.clear;
        const blurred = el("text", { class: "partner-prolific-blur", "font-size": size });
        blurred.setAttribute("dominant-baseline", "central");
        blurred.textContent = parts.blurred;
        group.append(clear, blurred);
        this.stage.appendChild(group);
        const clearWidth = clear.getComputedTextLength();
        const gap = 8;
        const total = clearWidth + gap + blurred.getComputedTextLength();
        const x = cx - total / 2;
        clear.setAttribute("x", x);
        clear.setAttribute("y", y);
        blurred.setAttribute("x", x + clearWidth + gap);
        blurred.setAttribute("y", y);
    }

    // Hourglass, then a check, then the partner's portrait.
    async showPartnerMatch() {
        this.clearStage();
        if (this.scoreNode && !this.scoreEnabled) this.fadeOutPracticeScore();
        else this.refreshScore();
        const cx = GenParam.screen.width / 2;
        const cy = GenParam.screen.height / 2 + 10;
        this.stage.appendChild(centerText("Waiting to match to a partner", cx, cy - 210, 48));
        this.stage.appendChild(centerText(
            "You will now be matched with another Prolific user.",
            cx,
            cy - 140,
            32
        ));
        const slot = el("g", { class: "match-wait" });
        slot.setAttribute("transform", "translate(" + cx + " " + cy + ") scale(2.4)");
        slot.appendChild(makeHourglass());
        this.stage.appendChild(slot);
        await wait(uniform(GenParam.matchWaitMs[0], GenParam.matchWaitMs[1]));
        slot.replaceChildren(makeReadyCheck());
        await wait(GenParam.matchSettleMs);
    }

    // Player on the left, partner on the right. The partner's check is timed from when
    // this screen appears, so a slow space press can find the partner already set.
    // The space key stays down once it is pressed. Once both checks are up, the screen waits and then continues.
    // Resolves with the participant's wait in milliseconds, from this screen appearing until they start.
    // That wait excludes the partner's check and the short beat after both are ready.
    showReadyScreen(delayRange) {
        this.clearStage();
        this.refreshScore();
        const width = GenParam.screen.width;
        this.stage.appendChild(centerText("Waiting to start", width / 2, 148, 52));
        const caption = centerText("Press space to start the harvest", width / 2, 214, 36, "ready-caption");
        this.stage.appendChild(caption);

        const slots = [width / 2 - 340, width / 2 + 340].map((x) => {
            const slot = el("g");
            slot.setAttribute("transform", "translate(" + x + " 430) scale(1.8)");
            slot.appendChild(makeHourglass());
            this.stage.appendChild(slot);
            return slot;
        });
        const people = [
            { gender: this.cast.player.gender, colors: this.cast.player.colors, x: width / 2 - 340 },
            { gender: this.cast.partner.gender, colors: this.cast.partner.colors, x: width / 2 + 340 }
        ];
        people.forEach((person) => {
            const icon = this.icons.create(person.gender, "front", person.colors);
            this.stage.appendChild(icon);
            placeByHeight(icon, person.x, 700, 300);
        });

        const key = makeKeyCap("SPACE", width / 2, 312, 280, 84, 34);
        key.classList.add("ready-space");
        key.setAttribute("role", "button");
        key.setAttribute("aria-label", "Space");
        this.stage.appendChild(key);
        const svg = this.stage.ownerSVGElement;
        if (svg) svg.focus({ preventScroll: true });
        const shownAt = performance.now();

        const swapToCheck = (slot) => {
            slot.replaceChildren(makeReadyCheck());
        };

        return new Promise((resolve) => {
            let playerReady = false;
            let partnerReady = false;
            let finishing = false;
            let listening = true;
            let readyTimeMs = null;
            const stopListening = () => {
                if (!listening) return;
                listening = false;
                window.removeEventListener("keydown", onKeyDown);
                key.removeEventListener("pointerdown", onPointer);
            };
            const finish = () => {
                if (finishing || !playerReady || !partnerReady) return;
                finishing = true;
                stopListening();
                wait(GenParam.readySettleMs).then(() => resolve(readyTimeMs));
            };
            const markReady = () => {
                if (playerReady) return;
                playerReady = true;
                readyTimeMs = Math.round(performance.now() - shownAt);
                setKeyCapPressed(key, true);
                stopListening();
                if (!partnerReady) caption.textContent = "Waiting for " + this.cast.partner.name + " to start";
                swapToCheck(slots[0]);
                finish();
            };
            const onKeyDown = (event) => {
                if (event.repeat) return;
                if (event.key !== " " && event.code !== "Space") return;
                event.preventDefault();
                markReady();
            };
            const onPointer = (event) => {
                if (event.pointerType === "mouse" && event.button !== 0) return;
                event.preventDefault();
                markReady();
            };
            wait(uniform(delayRange[0], delayRange[1])).then(() => {
                swapToCheck(slots[1]);
                partnerReady = true;
                finish();
            });
            window.addEventListener("keydown", onKeyDown);
            key.addEventListener("pointerdown", onPointer);
        });
    }

    drawLegendTable(parent, x, y, width, height, rows) {
        const iconWidth = 176;
        const fontSize = 24;
        const leading = 32;
        const group = el("g", { class: "legend-table" });
        group.appendChild(el("rect", {
            x: x,
            y: y,
            width: iconWidth,
            height: height,
            fill: "#f4f4f4"
        }));
        group.appendChild(el("rect", {
            x: x,
            y: y,
            width: width,
            height: height,
            fill: "none",
            stroke: "#d0d0d0",
            "stroke-width": 2
        }));
        group.appendChild(el("line", {
            x1: x + iconWidth,
            y1: y,
            x2: x + iconWidth,
            y2: y + height,
            stroke: "#d0d0d0",
            "stroke-width": 2
        }));

        const rowH = height / rows.length;
        for (let i = 1; i < rows.length; i++) {
            const lineY = y + i * rowH;
            group.appendChild(el("line", {
                x1: x,
                y1: lineY,
                x2: x + width,
                y2: lineY,
                stroke: "#d0d0d0",
                "stroke-width": 2
            }));
        }
        parent.appendChild(group);

        const textX = x + iconWidth + 22;
        const textWidth = width - iconWidth - 44;
        rows.forEach((row, index) => {
            const rowY = y + index * rowH;
            if (row.icon) {
                group.appendChild(row.icon);
                fitInBox(row.icon, x, rowY, iconWidth, rowH, 26);
            }
            const lines = wrapTextLines(this.stage, row.text, fontSize, textWidth);
            const blockH = (lines.length - 1) * leading;
            const textY = rowY + rowH / 2 - blockH / 2;
            group.appendChild(leftTextBlock(lines, textX, textY, fontSize, leading, "legend-copy"));
        });
    }

    // One block is one day. The sun advances after every accepted harvest, including one that runs out of time.
    // A rejected offer leaves the sun where it is, and costs points only when cost_of_rejection is set.
    // A picker day ends when dayLength harvests have been accepted. If rejections empty the set first, it is shuffled and started again.
    // A helping day plays its generated set once, including the offers the partner rejects. The sun counts only the accepted ones.
    // The offer icons are explained once, during picker practice. A helping day shows a question mark, and the partner decides.
    async runBlock(blockIndex) {
        const block = StimulusSettings.blocks[blockIndex];
        if (!block) throw new Error("Missing settings for day " + (blockIndex + 1));
        const supportBlock = isSupportBlock(block);
        const supportOffers = supportBlock ? (this.offerQueues[blockIndex] || []) : null;
        const dayLength = supportBlock
            ? supportOffers.filter((trial) => partnerAcceptsOffer(trial)).length
            : block.dayLength;
        if (!(dayLength > 0)) throw new Error("Day length must be at least 1.");
        let completed = 0;
        let advance = false;
        let offerIndex = 0;
        const moreOffers = () => {
            if (!supportBlock) return completed < dayLength;
            const queue = this.offerQueues[blockIndex];
            return !!(queue && queue.length);
        };
        while (moreOffers()) {
            await this.showDayInterval(completed, dayLength, true, advance);
            advance = false;
            const trial = this.takeOffer(blockIndex);
            const guide = !supportBlock && !this.pickerOfferExplained && offerIndex === 0;
            const decision = supportBlock
                ? await this.showPartnerOffer(trial)
                : await this.showOffer(trial, guide);
            if (guide) this.pickerOfferExplained = true;
            const meta = {
                blockIndex: blockIndex,
                trialIndex: offerIndex,
                decisionTimeMs: decision.decisionTimeMs,
                decidedBy: supportBlock ? "partner" : "player"
            };
            offerIndex += 1;
            if (!decision.accepted) {
                this.dataController.recordTrial({
                    rewardAmount: trial.rewardAmount,
                    payoutAmount: payoutAmount(trial),
                    socialCondition: trial.socialCondition,
                    accepted: false,
                    decisionTimeMs: meta.decisionTimeMs,
                    readyTimeMs: null,
                    completionTimeMs: null,
                    completedInTime: false,
                    blockIndex: meta.blockIndex,
                    trialIndex: meta.trialIndex,
                    decidedBy: meta.decidedBy
                });
                if (!supportBlock && rejectionCostAmount()) {
                    this.refreshScore("loss");
                    await wait(GenParam.rejectCostFlashMs);
                }
                continue;
            }
            meta.readyTimeMs = await this.showReadyScreen(GenParam.readyPartnerMs);
            await this.runTrial(trial, meta);
            completed += 1;
            advance = true;
        }
        await this.showDayInterval(completed, dayLength, false, advance);
    }

    // The first pass of a day plays the order drawn at the start of the experiment.
    // A later pass is a new shuffle of the same set.
    prepareOfferQueues() {
        const assigned = this.dataController.experimentData.trialsByBlock || [];
        this.offerQueues = assigned.map((day) => (dayOfferList(day) || []).map((trial) => ({
            rewardAmount: trial.rewardAmount,
            socialCondition: trial.socialCondition
        })));
    }

    takeOffer(blockIndex) {
        let queue = this.offerQueues[blockIndex];
        if (!queue || !queue.length) {
            const block = StimulusSettings.blocks[blockIndex];
            queue = shuffle(buildDayTrialSet(block, blockIndex + 1));
            this.offerQueues[blockIndex] = queue;
        }
        const trial = queue.shift();
        return {
            rewardAmount: trial.rewardAmount,
            socialCondition: trial.socialCondition
        };
    }

    // Between offers the sun shows how many accepted harvests have been played.
    // It animates one step after an accepted harvest, whether or not the apples were picked in time.
    async showDayInterval(completed, budget, searching, advance) {
        this.clearStage();
        this.refreshScore();
        const clock = new DayClock(this.stage);
        const shown = budget > 0 ? completed / budget : 0;
        clock.setProgress(advance ? (completed - 1) / budget : shown);
        if (!this.dayClockExplained) {
            this.dayClockExplained = true;
            await this.explainDayClock(clock);
        }
        if (searching) {
            this.stage.appendChild(centerText(
                StimulusSettings.daySearchText,
                GenParam.screen.width / 2,
                clock.captionY,
                GenParam.dayClock.captionSize,
                "day-search"
            ));
            const holder = el("g", { class: "hourglass-holder" });
            holder.setAttribute("transform", "translate(" + (GenParam.screen.width / 2) + " " + (clock.captionY + 72) + ")");
            holder.appendChild(makeHourglass());
            this.stage.appendChild(holder);
        }
        if (advance) await clock.animateTo(shown);
        await wait(searching
            ? uniform(GenParam.offerDelayMs[0], GenParam.offerDelayMs[1])
            : GenParam.dayClock.sunsetHoldMs);
    }

    explainDayClock(clock) {
        const bubble = new SpeechBubble(this.svg);
        return bubble.show({
            target: clock.sun,
            text: dayClockBubbleText(),
            preferredSide: "up"
        });
    }

    async showOffer(trial, guide, options) {
        options = options || {};
        this.clearStage();
        this.refreshScore();
        const condition = StimulusSettings.conditions[trial.socialCondition];
        const actor = options.partner || this.cast.partner;
        const cx = GenParam.screen.width / 2;
        const cy = GenParam.screen.height / 2 - 40;
        const boxW = 600;
        const boxH = 300;

        const offerCard = el("g", { class: "offer-card" });
        this.stage.appendChild(offerCard);
        offerCard.appendChild(el("rect", {
            x: cx - boxW / 2,
            y: cy - boxH / 2,
            width: boxW,
            height: boxH,
            rx: 28,
            fill: "#ffffff",
            stroke: "#d9d9d9",
            "stroke-width": 3
        }));

        const medal = makePointMedal(trial.rewardAmount);
        offerCard.appendChild(medal);

        let typeIcon = null;
        let company;
        const alone = trial.socialCondition === "alone";
        if (alone) company = makeWindIcon();
        else {
            company = this.icons.create(actor.gender, "front", actor.colors);
            company.classList.add("offer-partner");
        }
        if (GenParam.useTreeIcons) {
            typeIcon = this.cloneTypeIcon(condition.apples);
            offerCard.appendChild(typeIcon);
            const treeX = cx + 40;
            placeByHeight(medal, cx - 170, cy, GenParam.medalHeightPx);
            placeByHeight(typeIcon, treeX, cy, 200);
            offerCard.appendChild(company);
            placeByHeight(company, alone ? treeX + 168 : treeX + 148, alone ? cy : cy + 6, alone ? 108 : 220);
        } else {
            placeByHeight(medal, cx - 140, cy, GenParam.medalHeightPx);
            offerCard.appendChild(company);
            placeByHeight(company, cx + 140, alone ? cy : cy + 6, alone ? 108 : 220);
        }

        let shownAt = 0;
        let acceptButton;
        let rejectButton;
        const decision = new Promise((resolve) => {
            let chosen = false;
            const choose = (accepted) => {
                if (chosen) return;
                chosen = true;
                acceptButton.style.pointerEvents = "none";
                if (rejectButton) rejectButton.style.pointerEvents = "none";
                resolve({
                    accepted: accepted,
                    decisionTimeMs: Math.round(performance.now() - shownAt)
                });
            };
            const buttonY = cy + boxH / 2 + 90;
            acceptButton = makeButton("Accept", cx - 160, buttonY, 240, 74, () => choose(true));
            rejectButton = makeButton("Reject", cx + 160, buttonY, 240, 74, () => {
                if (options.lockReject) return;
                choose(false);
            });
            offerCard.appendChild(acceptButton);
            offerCard.appendChild(rejectButton);
            if (options.lockReject) rejectButton.classList.add("is-disabled");
        });

        acceptButton.style.pointerEvents = "none";
        if (rejectButton) rejectButton.style.pointerEvents = "none";
        try {
            if (guide) {
                const targets = {
                    card: offerCard,
                    medal: medal,
                    apples: typeIcon,
                    company: company,
                    reject: rejectButton
                };
                if (options.practice && options.practiceBrief) await this.explainPracticeOfferBrief(targets, trial);
                else if (options.practice) await this.explainPracticeOffer(targets, trial);
                else await this.explainOffer(trial, targets);
            }
        } finally {
            shownAt = performance.now();
            acceptButton.style.pointerEvents = "";
            if (rejectButton && !options.lockReject) rejectButton.style.pointerEvents = "";
        }
        return decision;
    }

    async showPracticeOffer(socialCondition, walkthrough) {
        const computer = this.computerPartner();
        await this.showOffer({
            rewardAmount: StimulusSettings.practiceBlock.rewardAmount,
            socialCondition: socialCondition
        }, true, {
            lockReject: true,
            practice: true,
            practiceBrief: !walkthrough,
            partner: computer
        });
    }

    // Helping day: the offer details are hidden. The partner accepts or rejects.
    async showPartnerOffer(trial) {
        this.clearStage();
        this.refreshScore();
        const name = this.cast.partner.name;
        const cx = GenParam.screen.width / 2;
        const cy = GenParam.screen.height / 2 - 40;
        const boxW = 600;
        const boxH = 300;
        const card = el("g", { class: "offer-card" });
        this.stage.appendChild(card);
        const heading = centerText(name + " has received an offer", cx, cy - boxH / 2 - 64, 44, "offer-heading");
        this.stage.appendChild(heading);
        card.appendChild(el("rect", {
            x: cx - boxW / 2,
            y: cy - boxH / 2,
            width: boxW,
            height: boxH,
            rx: 28,
            fill: "#ffffff",
            stroke: "#d9d9d9",
            "stroke-width": 3
        }));
        card.appendChild(centerText("?", cx, cy, 140, "offer-unknown"));

        await wait(GenParam.supportOfferLookMs);
        const accepted = partnerAcceptsOffer(trial);
        const banner = el("g");
        const bannerW = 520;
        const bannerH = 84;
        const bannerY = cy + boxH / 2 + 70;
        banner.appendChild(el("rect", {
            x: cx - bannerW / 2,
            y: bannerY - bannerH / 2,
            width: bannerW,
            height: bannerH,
            rx: 22,
            fill: accepted ? "#e5f6e8" : "#fde8e8",
            stroke: accepted ? "#2f9e4f" : "#d10c0c",
            "stroke-width": 3
        }));
        const label = centerText(
            name + (accepted ? " accepts" : " rejects"),
            cx,
            bannerY,
            36
        );
        label.setAttribute("fill", accepted ? "#1d6b34" : "#9d1c1c");
        banner.appendChild(label);
        this.stage.appendChild(banner);
        await wait(GenParam.supportOfferHoldMs);
        return { accepted: accepted, decisionTimeMs: null };
    }

    async explainPracticeOffer(targets, trial) {
        const condition = trial && trial.socialCondition;
        const upper = condition === "cooperation-required";
        const windy = isWindyCondition(condition);
        const bubble = new SpeechBubble(this.svg);
        const steps = [
            {
                target: targets.card,
                text: windy
                    ? (GenParam.useTreeIcons
                        ? "This is an offer. It shows the reward, where the apples are, and that a strong wind is blowing."
                        : "This is an offer. It shows the reward, and that a strong wind is blowing.")
                    : (GenParam.useTreeIcons
                        ? "This is an offer. It shows the reward, where the apples are, and whether your partner takes part."
                        : "This is an offer. It shows the reward, and whether your partner takes part."),
                preferredSide: "up"
            },
            { target: targets.medal, text: "This medal is the reward the picker earns for harvesting the tree in time.", preferredSide: "up" }
        ];
        if (targets.apples) steps.push({
            target: targets.apples,
            text: upper
                ? "These apples are up high. You can climb the ladder right away, and pick them only after the branch has been lowered."
                : "These apples are in the middle of the tree. You can pick them once you have climbed the ladder.",
            preferredSide: "up"
        });
        steps.push(
            {
                target: targets.company,
                text: windy
                    ? "This is a windy harvest. " + windIconText("the computer")
                    : "This is the computer, standing in for a partner. " + partnerIconText("the computer"),
                preferredSide: "up"
            },
            { target: targets.reject, text: "If you do not like this offer, you can choose to reject it. You will then receive a new offer after a brief wait.", preferredSide: "up" }
        );
        for (let i = 0; i < steps.length; i++) await bubble.show(steps[i]);
    }

    // One caption on the social icon, before each picker-practice trial after the first.
    async explainPracticeOfferBrief(targets, trial) {
        const windy = isWindyCondition(trial && trial.socialCondition);
        const bubble = new SpeechBubble(this.svg);
        await bubble.show({
            target: targets.company,
            text: windy
                ? windIconText("the computer")
                : partnerIconText("the computer"),
            preferredSide: "up"
        });
    }

    // Same continue-to-advance captions as the practice trial. The choice stays locked until the last one closes.
    async explainOffer(trial, targets) {
        const lines = offerBubbleText(this.cast.partner.name, trial);
        const bubble = new SpeechBubble(this.svg);
        const steps = [
            { target: targets.card, text: lines.intro, preferredSide: "up" },
            { target: targets.medal, text: lines.reward, preferredSide: "up" }
        ];
        if (targets.apples) steps.push({ target: targets.apples, text: lines.apples, preferredSide: "up" });
        steps.push({ target: targets.company, text: lines.partner, preferredSide: "up" });
        if (lines.reject) steps.push({ target: targets.reject, text: lines.reject, preferredSide: "up" });
        for (let i = 0; i < steps.length; i++) await bubble.show(steps[i]);
    }

    cloneTypeIcon(appleClass) {
        const row = appleClass.replace("_apple", "");
        const marker = this.trialDoc.getElementById("preview_icon_apples_" + row);
        if (!marker) throw new Error("Missing preview icon for " + appleClass);
        const clone = document.importNode(marker.parentNode, true);
        clone.removeAttribute("display");
        clone.querySelectorAll(".preview_icon_apples").forEach((group) => {
            if (!group.id.endsWith("_" + row)) group.style.display = "none";
        });
        clone.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
        return clone;
    }

    async showPracticeIntro(text) {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        this.clearStage();
        this.refreshScore();
        const width = GenParam.screen.width;
        const textWidth = 1400;
        const bottom = drawWrappedParagraphs(
            this.stage,
            [text],
            (width - textWidth) / 2,
            430,
            textWidth,
            40,
            54,
            0,
            "instructions-copy"
        );
        return new Promise((resolve) => {
            this.stage.appendChild(makeButton("Continue", width / 2, bottom + 90, 400, 75, resolve));
        });
    }

    // Practice with the gray COMPUTER stand-in. Not a harvest day, and not on the day clock.
    async runPracticeBlock() {
        const practice = StimulusSettings.practiceBlock;
        if (!practice || practice.enabled === false) return;
        const sections = practice.sections || [{ trials: practice.trials || [] }];
        let trialIndex = 0;
        for (let section = 0; section < sections.length; section++) {
            const part = sections[section];
            const trials = practiceSectionTrials(part);
            if (part.kind === "picker") await this.showPickerPractice();
            else if (part.kind === "helper") await this.showHelperPracticeIntro();
            else if (part.intro) await this.showPracticeIntro(part.intro);
            for (let i = 0; i < trials.length; i++) {
                const spec = trials[i];
                if (!StimulusSettings.conditions[spec.socialCondition]) {
                    throw new Error("Practice trial uses an unknown condition: " + spec.socialCondition);
                }
                if (part.kind === "picker") {
                    await this.showPracticeOffer(spec.socialCondition, i === 0);
                    if (i === 0) this.pickerOfferExplained = true;
                }
                const known = ["brief", "support", "wind", "full"];
                const guide = known.indexOf(spec.guide) === -1 ? "full" : spec.guide;
                const helping = isSupportCondition(spec.socialCondition) || isStandTrial(spec.socialCondition);
                await this.runTrial({
                    rewardAmount: helping ? StimulusSettings.helperReward : practice.rewardAmount,
                    socialCondition: spec.socialCondition,
                    practice: true,
                    practiceGuide: guide
                }, {
                    trialIndex: trialIndex
                });
                trialIndex += 1;
            }
        }
    }

    computerPartner() {
        const standIn = StimulusSettings.computerPartner;
        const gender = this.cast.partner.gender === "male" ? "male" : "female";
        return {
            gender: gender,
            name: standIn.name,
            colors: Object.assign({}, standIn.colors)
        };
    }

    runTrial(trial, meta) {
        meta = meta || {};
        return new Promise((resolve) => {
            this.clearStage();
            if (trial.practice) this.fadeOutPracticeScore();
            else this.refreshScore();
            const partner = trial.practice ? this.computerPartner() : this.cast.partner;
            const trialController = new TrialController({
                stage: this.stage,
                trialDoc: this.trialDoc,
                trial: trial,
                createIcon: (person, pose) => {
                    const who = person === "partner" ? partner : this.cast.player;
                    return this.icons.create(who.gender, pose, who.colors);
                },
                partnerName: partner.name,
                playerName: this.cast.player.name,
                onRewardLanded: () => this.refreshScore("gain"),
                onOutcome: (result) => {
                    if (meta.skipRecord) return;
                    const before = this.dataController.totalPoints;
                    this.dataController.recordTrial({
                        rewardAmount: trial.rewardAmount,
                        payoutAmount: payoutAmount(trial),
                        socialCondition: trial.socialCondition,
                        accepted: true,
                        decisionTimeMs: meta.decisionTimeMs == null ? null : meta.decisionTimeMs,
                        readyTimeMs: meta.readyTimeMs == null ? null : meta.readyTimeMs,
                        completionTimeMs: result.completionTimeMs,
                        completedInTime: result.rewardObtained === true,
                        practice: !!trial.practice,
                        blockIndex: meta.blockIndex == null ? null : meta.blockIndex,
                        trialIndex: meta.trialIndex == null ? null : meta.trialIndex,
                        decidedBy: meta.decidedBy || null
                    });
                    if (trial.practice) return;
                    if (this.dataController.totalPoints > before) this.refreshScore(null, before);
                    else if (result.rewardObtained !== true) this.refreshScore("fail");
                    else this.refreshScore();
                }
            });
            trialController.start().then(resolve);
        });
    }

    showEnd() {
        this.clearStage();
        if (this.scoreNode) this.scoreNode.remove();
        this.scoreNode = null;
        const cx = GenParam.screen.width / 2;
        const cy = GenParam.screen.height / 2;
        this.stage.appendChild(centerText("You earned " + this.dataController.totalPoints + " points.", cx, cy - 70, 64));
        return new Promise((resolve) => {
            this.stage.appendChild(makeButton("Continue", cx, cy + 80, 400, 75, resolve));
        });
    }

    async showOpenQuestions() {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        this.clearStage();
        if (this.scoreNode) {
            this.scoreNode.remove();
            this.scoreNode = null;
        }

        const width = GenParam.screen.width;
        const name = this.cast.partner.name;
        const questions = [
            {
                id: "partnerHelpful",
                text: "Was " + name + " helpful?"
            },
            {
                id: "cooperationDifference",
                text: "Did you notice a difference between the trials in which " + name + " cooperated, versus the other trials?"
            },
            {
                id: "windyOrTogether",
                text: "Did you rather play windy harvests or harvests together with " + name + "? Why?"
            },
            {
                id: "generalComments",
                text: "Do you have any general comments on the experiment?"
            },
            {
                id: "partnerRealBelief",
                kind: "slider",
                text: "To what extent did you consider " + name + " to be a real participant?"
            }
        ];
        const responses = {
            partnerHelpful: "",
            cooperationDifference: "",
            windyOrTogether: "",
            generalComments: "",
            partnerRealBelief: 50
        };
        this.dataController.markQuestionsReached();

        const columnW = 1480;
        const columnX = (width - columnW) / 2;
        const top = 20;
        const bottom = 910;
        const fontSize = 32;
        const leading = 42;
        const fieldGap = 16;
        const sliderBand = 176;
        const textCount = questions.filter((question) => question.kind !== "slider").length;
        const textBand = (bottom - top - sliderBand) / textCount;
        const fieldH = textBand - fontSize - fieldGap - 44;
        let bandY = top;
        questions.forEach((question) => {
            const lines = wrapTextLines(this.stage, question.text, fontSize, columnW, "open-question");
            if (question.kind === "slider") {
                const textY = bandY + 24 + fontSize / 2;
                this.stage.appendChild(leftTextBlock(lines, columnX, textY, fontSize, leading, "open-question"));
                const textH = 24 + fontSize + (lines.length - 1) * leading;
                const sliderY = bandY + textH + 12;
                this.stage.appendChild(makeBeliefSlider(
                    columnX,
                    sliderY,
                    columnW,
                    Math.max(72, bandY + sliderBand - sliderY),
                    responses[question.id],
                    (value) => {
                        responses[question.id] = value;
                        this.dataController.recordOpenResponses(responses);
                    },
                    question.text
                ));
                bandY += sliderBand;
                return;
            }
            const fieldY = bandY + textBand - fieldH;
            const firstCenter = fieldY - fieldGap - fontSize / 2 - (lines.length - 1) * leading;
            this.stage.appendChild(leftTextBlock(lines, columnX, firstCenter, fontSize, leading, "open-question"));
            this.stage.appendChild(makeTextArea(columnX, fieldY, columnW, fieldH, (value) => {
                responses[question.id] = value;
                this.dataController.recordOpenResponses(responses);
            }, question.text));
            bandY += textBand;
        });

        let submitted = false;
        return new Promise((resolve) => {
            this.stage.appendChild(makeButton("Continue", width / 2, 990, 400, 75, () => {
                if (submitted) return;
                submitted = true;
                this.dataController.recordOpenResponses(responses);
                clearTimeout(this.dataController.responseTimer);
                this.showMessage("Saving…");
                this.dataController.storeAllData(false).then(() => resolve());
            }));
        });
    }

    showPaymentReveal(payment) {
        this.clearStage();
        if (this.scoreNode) {
            this.scoreNode.remove();
            this.scoreNode = null;
        }
        const cx = GenParam.screen.width / 2;
        const pointWord = payment.totalPoints === 1 ? "point" : "points";
        this.stage.appendChild(centerText("Your bonus for this experiment", cx, 250, 52));
        this.stage.appendChild(centerText("You earned " + payment.totalPoints + " " + pointWord + ".", cx, 390, 40));
        const amount = centerText("Your bonus is " + bonusMoneyText(payment.bonusDollars) + ".", cx, 490, 64);
        amount.style.fontWeight = "700";
        this.stage.appendChild(amount);
        this.stage.appendChild(centerText("Do not close this page yet.", cx, 680, 40));
        this.stage.appendChild(centerText("The next page shows your completion code.", cx, 740, 40));
        return new Promise((resolve) => {
            this.stage.appendChild(makeButton("Continue", cx, 900, 400, 75, resolve));
        });
    }

    showCompletionCode(payment) {
        this.clearStage();
        const cx = GenParam.screen.width / 2;
        const width = 1500;
        this.stage.appendChild(centerText("Do not close this page yet", cx, 90, 52));
        let y = this.appendCenteredLines(
            "Do not close or refresh this window yet. As a safety backup, your completion code is:",
            cx, 180, width, 34, 46
        );
        const codeW = 920;
        const codeH = 120;
        const codeY = y + 36;
        this.stage.appendChild(makeSelectableCode(payment.completionCode, cx - codeW / 2, codeY, codeW, codeH));
        y = codeY + codeH + 70;
        y = this.appendCenteredLines(
            "Pressing the button below should automatically submit your code to Prolific. Please copy this code first.",
            cx, y, width, 32, 44
        );
        y += 56;
        y = this.appendCenteredLines(
            "Do not close or refresh this window before clicking the button. We can only approve your work if you submit the code to Prolific by clicking the button below.",
            cx, y, width, 32, 44
        );
        this.appendCenteredLines("Thank you for participating.", cx, y + 70, width, 34, 46);

        return new Promise((resolve) => {
            let sent = false;
            this.stage.appendChild(makeButton("Submit your data", cx, 990, 520, 75, () => {
                if (sent) return;
                sent = true;
                this.returnToProlific(payment).then(resolve);
            }));
        });
    }

    appendCenteredLines(text, cx, y, maxWidth, fontSize, leading) {
        const lines = wrapTextLines(this.stage, text, fontSize, maxWidth);
        lines.forEach((line, index) => {
            this.stage.appendChild(centerText(line, cx, y + index * leading, fontSize));
        });
        return y + Math.max(lines.length - 1, 0) * leading;
    }

    async returnToProlific(payment) {
        const url = this.dataController.prolificReturnUrl();
        let saved = false;
        try {
            saved = await this.dataController.complete();
        } catch (error) {
            console.error("Final save failed:", error);
        }
        if (!saved) {
            alert(
                "Your data is safe, but we had a connection hiccup. Your Prolific completion code is: " +
                payment.completionCode + ". Click OK to return to Prolific."
            );
        }
        window.location.href = url;
    }
}

function makeSelectableCode(text, x, y, width, height) {
    const frame = el("foreignObject", {
        x: x,
        y: y,
        width: width,
        height: height,
        class: "completion-code-frame"
    });
    const box = document.createElementNS("http://www.w3.org/1999/xhtml", "div");
    box.className = "completion-code";
    box.textContent = text;
    frame.appendChild(box);
    return frame;
}

class CharacterCreation {
    constructor(experiment, onContinue) {
        this.experiment = experiment;
        this.stage = experiment.stage;
        this.choices = {};
        this.partnerChoices = {};
        this.swatches = {};
        this.name = "";
        this.randomize(true);
        this.draw(onContinue);
    }

    randomize(isFirst) {
        const presets = StimulusSettings.characterPresets;
        Object.keys(presets).forEach((key) => {
            const optionIds = shuffle(Object.keys(presets[key].options));
            this.choices[key] = optionIds[0];
            this.partnerChoices[key] = optionIds[1];
        });
        this.applyCast(isFirst);
    }

    applyCast(rerollName) {
        const previousGender = this.experiment.cast.partner.gender;
        this.applyPerson(this.experiment.cast.player, this.choices);
        this.applyPerson(this.experiment.cast.partner, this.partnerChoices);
        const partner = this.experiment.cast.partner;
        if (rerollName || partner.gender !== previousGender || !partner.name) {
            const names = StimulusSettings.partnerNames[partner.gender];
            partner.name = names[Math.floor(Math.random() * names.length)];
        }
    }

    applyPerson(person, choices) {
        const presets = StimulusSettings.characterPresets;
        person.gender = presets.type.options[choices.type];
        person.colors = Object.assign(
            {
                skin: presets.skin_color.options[choices.skin_color],
                hair: presets.hair_color.options[choices.hair_color]
            },
            presets.outfit.options[choices.outfit]
        );
    }

    draw(onContinue) {
        const width = GenParam.screen.width;
        this.stage.appendChild(centerText("Select your icon", width / 2, 110, 56));
        this.stage.appendChild(makeButton("Randomize", 1560, 110, 280, 70, () => {
            this.randomize(true);
            this.markSelected();
            this.renderPreview();
        }));

        this.previewBox = { x: 160, y: 180, w: 560, h: 580 };
        const box = el("rect", {
            x: this.previewBox.x,
            y: this.previewBox.y,
            width: this.previewBox.w,
            height: this.previewBox.h,
            rx: 40,
            fill: GenParam.colors.previewBox
        });
        this.stage.appendChild(box);
        this.previewHolder = el("g");
        this.stage.appendChild(this.previewHolder);
        this.renderPreview();

        const presets = StimulusSettings.characterPresets;
        const keys = Object.keys(presets);
        keys.forEach((key, index) => {
            const y = 230 + index * 150;
            this.stage.appendChild(el("rect", {
                x: 820,
                y: y,
                width: 280,
                height: 110,
                rx: 24,
                fill: GenParam.colors.labelPill,
                opacity: 0.12
            }));
            this.stage.appendChild(centerText(presets[key].label, 960, y + 55, 32));

            this.swatches[key] = {};
            Object.keys(presets[key].options).forEach((optionId, optionIndex) => {
                const x = 1180 + optionIndex * 140;
                const face = el("rect", {
                    x: x,
                    y: y,
                    width: 110,
                    height: 110,
                    rx: 16,
                    class: "swatch"
                });
                if (key === "type") {
                    face.setAttribute("fill", GenParam.colors.button);
                    const word = optionId === "male" ? "Male" : "Female";
                    const label = centerText(word, x + 55, y + 55, 28);
                    label.style.pointerEvents = "none";
                    this.stage.appendChild(face);
                    this.stage.appendChild(label);
                } else if (key === "outfit") {
                    face.setAttribute("fill", presets.outfit.options[optionId].jacket);
                    this.stage.appendChild(face);
                } else {
                    face.setAttribute("fill", presets[key].options[optionId]);
                    this.stage.appendChild(face);
                }
                face.addEventListener("pointerdown", () => this.pick(key, optionId));
                this.swatches[key][optionId] = face;
            });
        });
        this.markSelected();
        this.stage.appendChild(centerText("Your name", 440, 804, 32));
        this.stage.appendChild(makeNameField(160, 832, 560, 70, (value) => {
            this.name = value.trim();
            this.syncContinue();
        }));
        this.continueButton = makeButton("Continue", width / 2, 990, 400, 75, () => {
            const name = this.name.trim();
            if (!name) return;
            this.experiment.cast.player.name = name;
            onContinue();
        });
        this.stage.appendChild(this.continueButton);
        this.syncContinue();
    }

    syncContinue() {
        const ready = this.name.length > 0;
        this.continueButton.classList.toggle("is-disabled", !ready);
    }

    pick(key, optionId) {
        this.choices[key] = optionId;
        const optionIds = Object.keys(StimulusSettings.characterPresets[key].options).filter((id) => id !== optionId);
        this.partnerChoices[key] = optionIds[Math.floor(Math.random() * optionIds.length)];
        this.applyCast(false);
        this.markSelected();
        this.renderPreview();
    }

    markSelected() {
        Object.keys(this.swatches).forEach((key) => {
            Object.keys(this.swatches[key]).forEach((optionId) => {
                const face = this.swatches[key][optionId];
                const selected = this.choices[key] === optionId;
                face.setAttribute("stroke", selected ? GenParam.colors.selectStroke : "none");
                face.setAttribute("stroke-width", selected ? 8 : 0);
            });
        });
    }

    renderPreview() {
        this.previewHolder.replaceChildren();
        const player = this.experiment.cast.player;
        const icon = this.experiment.icons.create(player.gender, "front", player.colors);
        this.previewHolder.appendChild(icon);
        fitInBox(icon, this.previewBox.x, this.previewBox.y, this.previewBox.w, this.previewBox.h, 80);
    }
}

window.experiment = new ExperimentController(document.getElementById("Experiment_Task_SVG"));
window.experiment.start();
