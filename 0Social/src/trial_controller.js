// Builds one trial scene and runs it until the apples are collected or the clock runs out.

class LadderRig {
    constructor(group, base, top) {
        this.group = group;
        this.base = base;
        this.top = top;
        this.originX = 0;
        this.originY = 0;
    }

    placeBase(x, y) {
        this.originX = x - this.base.x;
        this.originY = y - this.base.y;
        this.group.setAttribute("transform", "translate(" + this.originX + " " + this.originY + ")");
    }

    basePoint() {
        return { x: this.originX + this.base.x, y: this.originY + this.base.y };
    }

    topPoint() {
        return { x: this.originX + this.top.x, y: this.originY + this.top.y };
    }
}

class Actor {
    constructor(parent, pose, height, makeGraphic) {
        this.makeGraphic = makeGraphic;
        this.height = height;
        this.pose = null;
        this.lean = 0;
        this.poseTransform = "";
        this.x = 0;
        this.y = 0;
        this.root = el("g");
        this.inner = el("g");
        this.root.appendChild(this.inner);
        this.root.appendChild(el("circle", { cx: 0, cy: 0, r: 3, class: "invisible_element" }));
        parent.appendChild(this.root);
        this.setPose(pose);
    }

    setPose(pose) {
        if (pose === this.pose) return;
        this.pose = pose;
        const graphic = this.makeGraphic(pose);
        this.inner.replaceChildren(graphic);
        const box = graphic.getBBox();
        const scale = this.height / box.height;
        const feetX = box.x + box.width / 2;
        const feetY = box.y + box.height;
        this.poseTransform = "translate(" + (-feetX * scale) + " " + (-feetY * scale) + ") scale(" + scale + ")";
        this.applyInner();
    }

    applyInner() {
        const tilt = this.lean ? "rotate(" + this.lean + ") " : "";
        this.inner.setAttribute("transform", tilt + this.poseTransform);
    }

    setFeet(x, y, lean) {
        this.x = x;
        this.y = y;
        this.root.setAttribute("transform", "translate(" + x + " " + y + ")");
        const tilt = lean || 0;
        if (tilt !== this.lean) {
            this.lean = tilt;
            this.applyInner();
        }
    }
}

class TrialController {
    constructor({ stage, trialDoc, trial, createIcon, partnerName, playerName, onOutcome, onRewardLanded }) {
        this.stage = stage;
        this.trialDoc = trialDoc;
        this.trial = trial;
        this.createIcon = createIcon;
        this.partnerName = partnerName;
        this.playerName = playerName || "";
        this.onOutcome = onOutcome;
        this.onRewardLanded = onRewardLanded || null;

        this.support = isSupportCondition(trial.socialCondition);
        this.stand = isStandTrial(trial.socialCondition);
        this.helperPay = earnsFixedHelperReward(trial);
        this.windy = isWindyCondition(trial.socialCondition);
        this.efficient = !!trial.practice;
        this.practiceOvertime = false;
        this.pullStarted = false;
        this.alive = true;
        this.resolved = false;
        this.phase = "walk";
        this.keys = new Set();
        this.keyboardKeys = new Set();
        this.pointerKeys = new Set();
        this.pointerIds = new Map();
        this.dragging = false;
        this.snapped = false;
        this.dragOffset = 0;
        this.climbDone = false;
        this.climbStarted = false;
        // Alone and the windy helper trial do not need a branch pull.
        // Cooperation-optional can be picked before the partner lowers the branch.
        this.branchDone = trial.socialCondition === "alone" || this.stand;
        this.ropeReady = false;
        this.vineAnchor = null;
        this.partnerIdle = false;
        this.picked = 0;
        this.apples = [];
        this.clockPaused = false;
        this.clockPauseMark = 0;
        this.standHarvestStarted = false;
        this.pullProgress = 0;
        this.bubble = null;

        this.onKeyDown = (event) => this.keyDown(event);
        this.onKeyUp = (event) => this.keyUp(event);
        this.onBlur = () => {
            this.keyboardKeys.clear();
            this.pointerKeys.clear();
            this.pointerIds.clear();
            this.keys.clear();
            this.dragging = false;
        };

        this.build();
    }

    build() {
        const viewBox = this.trialDoc.documentElement.viewBox.baseVal;
        this.sceneWidth = viewBox.width;
        this.sceneHeight = viewBox.height;
        const stageHeight = GenParam.screen.height - GenParam.keyBarHeight;
        this.scale = Math.min(GenParam.screen.width / viewBox.width, stageHeight / viewBox.height);
        const offsetX = (GenParam.screen.width - viewBox.width * this.scale) / 2;
        const offsetY = (stageHeight - viewBox.height * this.scale) / 2;
        this.pictureX = offsetX;
        this.pictureY = offsetY;
        this.pictureW = viewBox.width * this.scale;
        this.speed = GenParam.walkSpeedPxPerSec / this.scale;

        this.root = el("g", { id: "trial-root" });
        this.scene = el("g", { id: "trial-scene" });
        this.scene.setAttribute("transform", "translate(" + offsetX + " " + offsetY + ") scale(" + this.scale + ")");
        this.root.appendChild(this.scene);
        this.stage.appendChild(this.root);

        Array.from(this.trialDoc.documentElement.children).forEach((child) => {
            if (child.localName === "defs") return;
            this.scene.appendChild(document.importNode(child, true));
        });

        const medals = this.scene.querySelector("#point_medals");
        if (medals) medals.remove();
        const border = this.scene.querySelector("#image_border");
        if (border) {
            border.remove();
            border.removeAttribute("display");
            border.style.display = "";
            border.querySelectorAll(".apple").forEach((node) => node.remove());
            const path = border.querySelector("path");
            if (path) path.setAttribute("fill-rule", "evenodd");
            this.frame = border;
        }

        const background = this.scene.querySelector("#background");
        this.appleTree = this.scene.querySelector("#apple_tree");
        if (!this.appleTree) {
            const branch = this.scene.querySelector("#rotating_branch");
            if (branch && branch.parentNode !== this.scene) this.appleTree = branch.parentNode;
        }
        const tree = this.scene.querySelector("#player_starting_point").parentNode;
        const playerLadderGroup = this.scene.querySelector("#player_ladder");
        const partnerLadderGroup = this.scene.querySelector("#partner_ladder");
        partnerLadderGroup.remove();
        playerLadderGroup.remove();
        background.after(partnerLadderGroup);
        tree.after(playerLadderGroup);

        this.playerLadder = new LadderRig(
            playerLadderGroup,
            this.pointIn(playerLadderGroup, playerLadderGroup.querySelector("#player_ladder_base_point")),
            this.pointIn(playerLadderGroup, playerLadderGroup.querySelector("#player_ladder_top_point"))
        );
        this.partnerLadder = new LadderRig(
            partnerLadderGroup,
            this.pointIn(partnerLadderGroup, partnerLadderGroup.querySelector("#partner_ladder_base_point")),
            this.pointIn(partnerLadderGroup, partnerLadderGroup.querySelector("#partner_ladder_top_point"))
        );

        this.playerStart = this.pointIn(this.scene, this.scene.querySelector("#player_starting_point"));
        this.playerTreeBase = this.pointIn(this.scene, this.scene.querySelector("#player_ladder_tree_base_point"));
        this.partnerTreeBase = this.pointIn(this.scene, this.scene.querySelector("#partner_ladder_tree_base_point"));
        const playerLadderStart = this.pointIn(this.scene, this.scene.querySelector("#player_ladder_starting_base_point"));
        const partnerLadderStart = this.pointIn(this.scene, this.scene.querySelector("#partner_ladder_starting_base_point"));

        this.playerLadder.placeBase(playerLadderStart.x, playerLadderStart.y);
        this.partnerLadder.placeBase(partnerLadderStart.x, partnerLadderStart.y);
        this.partnerLadderHome = { x: partnerLadderStart.x, y: partnerLadderStart.y };
        this.ladderGroundY = playerLadderStart.y;

        const iconHeight = GenParam.iconHeightPx / this.scale;
        this.player = new Actor(this.scene, "left", iconHeight, (pose) => this.createIcon("player", pose));
        this.partner = new Actor(this.scene, "front", iconHeight, (pose) => this.createIcon("partner", pose));
        this.minX = GenParam.edgeMarginPx / this.scale;
        this.maxX = this.sceneWidth - this.minX;
        // Same spot the participant uses when they are the helper: beside the ladder on the right.
        // A helping day moves the partner to the left ladder instead.
        const rightSpot = this.pointIn(this.scene, this.scene.querySelector("#partner_starting_point"));
        this.partnerStart = { x: clamp(rightSpot.x, this.minX, this.maxX), y: rightSpot.y };
        this.player.setFeet(this.playerStart.x, this.playerStart.y);
        this.partner.setFeet(this.partnerStart.x, this.partnerStart.y);
        this.partner.setPose("right");
        // Helper trials, including the windy one, put the participant on the right
        // and the partner on the left, each beside their own ladder.
        if (this.support || this.stand) this.arrangeSupportRoles();
        if (this.stand) {
            this.player.setPose("back");
            this.playerLadder.group.style.display = "none";
        }
        if (this.trial.socialCondition !== "alone" && !this.stand) this.buildVine();
        if (this.frame) this.scene.appendChild(this.frame);

        this.mountTrialApples();

        this.branch = this.scene.querySelector("#rotating_branch");
        const pivot = this.branch.querySelector("#branch_pivot_point");
        this.pivot = this.pointIn(this.branch.parentNode, pivot);
        this.branchRest = this.branch.getAttribute("transform") || "";
        if (this.support) {
            this.branch.addEventListener("pointerdown", (event) => this.onBranchPointer(event));
        }

        const corner = GenParam.medalHeightPx / 2 + 36;
        this.cornerX = this.pictureX + corner;
        this.cornerY = this.pictureY + corner;
        this.clock = this.makeClock(this.cornerX, this.cornerY);
        this.root.appendChild(this.clock);
        this.buildHint();
        this.mask = el("rect", {
            x: 0, y: 0,
            width: GenParam.screen.width,
            height: GenParam.screen.height,
            fill: GenParam.colors.mask,
            class: "trial-mask"
        });
        this.mask.style.opacity = "0";
        this.root.appendChild(this.mask);
        this.mountMedal();
        this.partnerScale = this.efficient ? 1 : GenParam.partnerSequenceMs / this.cooperationAnimationMs();
        this.animationMs = GenParam.windDurationMs;
        this.climbGateOpen = false;
        this.prepareAloneProps();
        this.markLadderTargets();
        this.showPlayerName();
        if (this.trial.practice) this.showPartnerName();
    }

    // The SVG keeps one hidden apple. Each trial copies it onto the attachment
    // points for that trial's height. The apple body is centered on the marker.
    mountTrialApples() {
        const template = this.scene.querySelector("#apple");
        if (!template) throw new Error("Missing apple template");
        template.style.display = "none";

        const appleClass = this.trialAppleClass();
        const pointClass = {
            lower_apple: "apple_low_point",
            middle_apple: "apple_medium_point",
            upper_apple: "apple_high_point"
        }[appleClass];
        if (!pointClass) throw new Error("No apple points for " + this.trial.socialCondition);

        this.scene.querySelectorAll("." + pointClass).forEach((point) => {
            const apple = template.cloneNode(true);
            apple.removeAttribute("id");
            apple.removeAttribute("display");
            apple.style.display = "";
            apple.classList.add("apple");
            this.paintApple(apple);
            point.parentNode.appendChild(apple);
            const body = apple.querySelector(".apple_body") || apple;
            const box = body.getBBox();
            if (!(box.width > 0) || !(box.height > 0)) throw new Error("Apple template has no visible shape");
            const at = this.pointIn(point.parentNode, point);
            const dx = at.x - (box.x + box.width / 2);
            const dy = at.y - (box.y + box.height / 2);
            apple.setAttribute("transform", "translate(" + dx + " " + dy + ")");
            apple.addEventListener("pointerdown", (event) => this.pickApple(apple, event));
            this.apples.push(apple);
            this.markAlignPoint(point, at);
        });
        if (this.apples.length === 0) throw new Error("No apples found for " + this.trial.socialCondition);
    }

    trialAppleClass() {
        return this.trial.alignApples || StimulusSettings.conditions[this.trial.socialCondition].apples;
    }

    branchRotationDeg() {
        const apples = this.trialAppleClass();
        const angle = GenParam.branchRotationDeg[apples];
        if (typeof angle !== "number") throw new Error("No branch rotation for " + apples);
        return angle;
    }

    // Each apple stays the template red or turns gold. The leaf and stem keep their colors.
    paintApple(apple) {
        const body = apple.querySelector(".apple_body");
        const gold = Math.random() < 0.5;
        apple.dataset.color = gold ? "gold" : "red";
        if (gold && body) body.setAttribute("fill", GenParam.colors.appleGold);
    }

    // Crosshairs on the attachment points, drawn only for the alignment trial.
    markAlignPoint(point, at) {
        if (!this.trial.alignTest) return;
        const cx = at.x;
        const cy = at.y;
        const mark = el("g", { class: "align-mark" });
        mark.style.pointerEvents = "none";
        const arm = { stroke: "#1aa3ff", "stroke-width": 0.7 };
        mark.appendChild(el("line", Object.assign({ x1: cx - 10, y1: cy, x2: cx + 10, y2: cy }, arm)));
        mark.appendChild(el("line", Object.assign({ x1: cx, y1: cy - 10, x2: cx, y2: cy + 10 }, arm)));
        point.parentNode.appendChild(mark);
    }

    pointIn(ancestor, circle) {
        if (!circle) throw new Error("A trial marker is missing from the SVG");
        // Include a transform on the marker itself. Scour left rotate(12.84) on the
        // branch markers after baking that same rotation into the branch art.
        const from = circle.getScreenCTM();
        const to = ancestor.getScreenCTM();
        if (!from || !to) throw new Error("Could not read a marker position");
        const point = this.stage.ownerSVGElement.createSVGPoint();
        point.x = circle.cx.baseVal.value;
        point.y = circle.cy.baseVal.value;
        const local = point.matrixTransform(from).matrixTransform(to.inverse());
        return { x: local.x, y: local.y };
    }

    makeClock(cx, cy) {
        const radius = 51;
        this.clockRadius = radius;
        this.clockLength = 2 * Math.PI * radius;
        const group = el("g", { class: "countdown" });
        this.clockTrack = el("circle", {
            cx: 0, cy: 0, r: radius,
            class: "countdown-track"
        });
        group.appendChild(this.clockTrack);
        this.ring = el("circle", {
            cx: 0, cy: 0, r: radius,
            class: "countdown-ring"
        });
        this.ring.setAttribute("stroke-dasharray", this.clockLength);
        this.ring.setAttribute("stroke-dashoffset", "0");
        this.ring.setAttribute("transform", "rotate(-90)");
        group.appendChild(this.ring);
        this.clock = group;
        this.placeClock(cx, cy, 1);
        return group;
    }

    placeClock(x, y, scale) {
        this.clockX = x;
        this.clockY = y;
        this.clockScale = scale;
        this.clock.setAttribute("transform", "translate(" + x + " " + y + ") scale(" + scale + ")");
    }

    mountMedal() {
        const medal = makePointMedal(payoutAmount(this.trial));
        this.medalSpin = el("g");
        this.medalInner = el("g");
        this.medalSpin.appendChild(this.medalInner);
        this.medalInner.appendChild(medal);
        this.root.appendChild(this.medalSpin);
        const box = medal.getBBox();
        const scale = GenParam.medalHeightPx / box.height;
        const bx = box.x + box.width / 2;
        const by = box.y + box.height / 2;
        this.medalInner.setAttribute("transform", "translate(" + (-bx * scale) + " " + (-by * scale) + ") scale(" + scale + ")");
        const cornerInset = this.cornerX - this.pictureX;
        this.medalSpin.style.pointerEvents = "none";
        if (this.helperPay) {
            this.placeMedal(GenParam.screen.width / 2, GenParam.screen.height / 2, 3);
            this.medalSpin.style.opacity = "0";
            this.medalSpin.style.visibility = "hidden";
        } else {
            this.placeMedal(this.pictureX + this.pictureW - cornerInset, this.cornerY);
        }
    }

    placeMedal(x, y, scale) {
        this.medalX = x;
        this.medalY = y;
        this.medalScale = scale || 1;
        this.medalSpin.setAttribute("transform", "translate(" + x + " " + y + ") scale(" + this.medalScale + ")");
    }

    buildHint() {
        const height = GenParam.keyBarHeight;
        const top = GenParam.screen.height - height;
        const cy = top + height / 2 + 1;
        const keyH = 52;
        const letterW = 64;

        this.hint = el("g", { class: "key-hint" });
        this.hint.appendChild(el("rect", {
            x: 0,
            y: top,
            width: GenParam.screen.width,
            height: height,
            fill: "#f6f3ec"
        }));
        this.hint.appendChild(el("line", {
            x1: 0,
            y1: top,
            x2: GenParam.screen.width,
            y2: top,
            stroke: "#d9d3c7",
            "stroke-width": 2
        }));

        this.hintMove = el("g");
        this.hintClimb = el("g");
        this.hintWait = el("g");
        this.hintPick = el("g");
        this.hintBranch = el("g");
        this.hintPull = el("g");
        this.hintPartnerPick = el("g");
        this.hintClimb.style.display = "none";
        this.hintWait.style.display = "none";
        this.hintPick.style.display = "none";
        this.hintBranch.style.display = "none";
        this.hintPull.style.display = "none";
        this.hintPartnerPick.style.display = "none";
        this.hint.append(this.hintMove, this.hintClimb, this.hintWait, this.hintPick, this.hintBranch, this.hintPull, this.hintPartnerPick);

        this.keyCaps = {
            a: this.addKey(this.hintMove, "A", 689, cy, letterW, keyH),
            d: this.addKey(this.hintMove, "D", 763, cy, letterW, keyH),
            space: this.addKey(this.hintMove, "SPACE", 1021, cy, 148, keyH),
            w: this.addKey(this.hintClimb, "W", 860, cy, letterW, keyH),
            s: this.addKey(this.hintPull, "S", 860, cy, letterW, keyH)
        };
        this.bindPointerKey(this.keyCaps.a, "a");
        this.bindPointerKey(this.keyCaps.d, "d");
        this.bindPointerKey(this.keyCaps.space, "space");
        this.bindPointerKey(this.keyCaps.s, "s");
        this.hintMove.appendChild(centerText("move", 848, cy, 28, "key-hint-caption"));
        this.hintMove.appendChild(centerText("drag ladder", 1188, cy, 28, "key-hint-caption"));
        this.hintClimb.appendChild(centerText("climb ladder", 1002, cy, 28, "key-hint-caption"));
        this.hintPull.appendChild(centerText("lower branch", 1002, cy, 28, "key-hint-caption"));
        const helper = this.trial.practice ? "the computer" : this.partnerName;
        const helperSentence = this.trial.practice ? "The computer" : this.partnerName;
        this.branchWaitLine = "Let's wait for " + helper + " to lower the branch";
        this.climbWaitLine = "Climbing the ladder";
        this.standWaitLine = helperSentence + " is moving the ladder into place";
        const waitLine = this.stand ? this.standWaitLine : this.climbWaitLine;
        this.waitCaption = centerText("", GenParam.screen.width / 2, cy, 32, "key-hint-caption");
        this.setWaitCaption(waitLine);
        this.hintWait.appendChild(this.waitCaption);
        if (this.trial.alignAppleLabel) {
            this.hint.appendChild(centerText(this.trial.alignAppleLabel, 200, cy, 28, "key-hint-caption"));
        }
        this.hintPick.appendChild(centerText("Click to pick all apples", GenParam.screen.width / 2, cy, 32, "key-hint-caption"));
        this.hintBranch.appendChild(centerText("Click the highlighted branch", GenParam.screen.width / 2, cy, 32, "key-hint-caption"));
        this.hintPartnerPick.appendChild(centerText(helperSentence + " is picking the apples", GenParam.screen.width / 2, cy, 32, "key-hint-caption"));
        this.root.appendChild(this.hint);
    }

    addKey(parent, label, cx, cy, width, height) {
        const key = makeKeyCap(label, cx, cy, width, height);
        parent.appendChild(key);
        return key;
    }

    bindPointerKey(cap, name) {
        cap.classList.add("key-cap-button");
        cap.setAttribute("role", "button");
        cap.setAttribute("aria-label", name === "space" ? "Space" : name.toUpperCase());

        const press = (event) => {
            if (!this.t0 || !this.alive || this.resolved) return;
            if (event.pointerType === "mouse" && event.button !== 0) return;
            event.preventDefault();
            event.stopPropagation();
            try { cap.setPointerCapture(event.pointerId); } catch (err) { /* capture can fail if the pointer already ended */ }
            this.pointerIds.set(event.pointerId, name);
            this.pointerKeys.add(name);
            this.refreshInputKeys();
        };

        const release = (event) => {
            if (this.pointerIds.get(event.pointerId) !== name) return;
            this.pointerIds.delete(event.pointerId);
            let stillHeld = false;
            this.pointerIds.forEach((heldName) => {
                if (heldName === name) stillHeld = true;
            });
            if (!stillHeld) this.pointerKeys.delete(name);
            this.refreshInputKeys();
            if (name === "space" && !this.keys.has("space")) this.dragging = false;
        };

        cap.addEventListener("pointerdown", press);
        cap.addEventListener("pointerup", release);
        cap.addEventListener("pointercancel", release);
        cap.addEventListener("lostpointercapture", release);
        cap.addEventListener("pointerleave", (event) => {
            if (typeof cap.hasPointerCapture === "function" && cap.hasPointerCapture(event.pointerId)) return;
            release(event);
        });
        cap.addEventListener("contextmenu", (event) => event.preventDefault());
    }

    refreshInputKeys() {
        this.keys.clear();
        this.keyboardKeys.forEach((name) => this.keys.add(name));
        this.pointerKeys.forEach((name) => this.keys.add(name));
    }

    showHint(mode) {
        if (!this.hintMove) return;
        this.hintMove.style.display = mode === "move" ? "" : "none";
        this.hintClimb.style.display = mode === "climb" ? "" : "none";
        this.hintWait.style.display = mode === "wait" ? "" : "none";
        this.hintPick.style.display = mode === "pick" ? "" : "none";
        if (this.hintBranch) this.hintBranch.style.display = mode === "branch" ? "" : "none";
        if (this.hintPull) this.hintPull.style.display = mode === "pull" ? "" : "none";
        if (this.hintPartnerPick) this.hintPartnerPick.style.display = mode === "partner-pick" ? "" : "none";
    }

    requiresBranch() {
        return this.trial.socialCondition === "cooperation-required";
    }

    setWaitCaption(text) {
        if (!this.waitCaption) return;
        const label = this.trial.alignAppleLabel;
        this.waitCaption.textContent = label ? label + ". " + text : text;
    }

    // The climb starts once the ladder is at the tree and the participant is at its base.
    // On a windy helper trial the partner climbs instead.
    updateClimbGate() {
        if (this.stand) return;
        if (!this.climbGateOpen) this.climbGateOpen = true;
        if (this.playerAtLadder) this.beginClimb();
    }

    partnerMs(ms) {
        return ms * this.partnerScale;
    }

    updateWind(now) {
        if (!this.windy) return;
        const remaining = this.t0 + this.animationMs - now;
        const strength = Math.min(1, Math.max(0, remaining / 500));
        if (strength <= 0) {
            this.stopWind();
            return;
        }
        if (!this.wind) this.startWind();
        const calm = GenParam.wind.shakeScale;
        const period = 680;
        this.gusts.forEach((gust) => {
            const u = ((now / period) + gust._lane * 0.13) % 1;
            const x = lerp(540, 20, u);
            const y = GenParam.wind.gustTop + (gust._lane % 8) * GenParam.wind.gustSpacing;
            const reach = gust._reach;
            const lift = 8 + (gust._lane % 3) * 6;
            const d = "M " + x + " " + y
                + " Q " + (x - reach * 0.45) + " " + (y - lift)
                + " " + (x - reach) + " " + (y + lift * 0.15);
            gust._paths.forEach((path) => path.setAttribute("d", d));
            gust.style.opacity = String(Math.sin(u * Math.PI) * 0.95 * strength);
        });
        this.updateBlownLeaves(now, strength);
        this.setBranchPose((Math.sin(now / 170) * 4.2 + Math.sin(now / 55) * 1.6) * strength * calm);
        this.shakeTree(now, strength * calm);
    }

    shakeTree(now, strength) {
        if (!this.appleTree) return;
        if (strength <= 0) {
            this.appleTree.removeAttribute("transform");
            return;
        }
        const angle = (Math.sin(now / 150) * 0.14 + Math.sin(now / 80) * 0.07) * strength;
        const slide = Math.sin(now / 120) * 0.35 * strength;
        this.appleTree.setAttribute(
            "transform",
            "translate(" + slide.toFixed(2) + " 0) rotate(" + angle.toFixed(2) + " 240 268)"
        );
    }

    updateBlownLeaves(now, strength) {
        if (!this.wind || !this.leafTemplates || !this.leafTemplates.length) return;
        if (!this.blownLeaves) this.blownLeaves = [];
        if (!this.leavesSeeded) {
            this.leavesSeeded = true;
            for (let i = 0; i < 12 && this.blownLeaves.length < 26; i++) this.spawnBlownLeaf(now, true);
            this.nextLeafAt = now + uniform(60, 140);
        }
        if (!this.nextLeafAt) this.nextLeafAt = now;
        if (strength > 0.12 && now >= this.nextLeafAt && this.blownLeaves.length < 26) {
            const burst = 2 + (Math.random() < 0.45 ? 1 : 0);
            for (let i = 0; i < burst && this.blownLeaves.length < 26; i++) this.spawnBlownLeaf(now, false);
            this.nextLeafAt = now + uniform(50, 120);
        }
        const keep = [];
        this.blownLeaves.forEach((leaf) => {
            const u = (now - leaf._born) / leaf._duration;
            if (u >= 1) {
                leaf.remove();
                return;
            }
            const x = lerp(leaf._x0, leaf._x1, u);
            const y = leaf._y + Math.sin(u * Math.PI * 2) * leaf._bob;
            const spin = leaf._spin0 + (now - leaf._born) / 1000 * leaf._spinRate;
            leaf.setAttribute("transform", "translate(" + x + " " + y + ") rotate(" + spin + ") scale(" + leaf._scale + ")");
            const edge = Math.min(u / 0.1, (1 - u) / 0.1, 1);
            leaf.style.opacity = String(edge * strength);
            keep.push(leaf);
        });
        this.blownLeaves = keep;
    }

    spawnBlownLeaf(now, seeded) {
        const template = this.leafTemplates[Math.floor(Math.random() * this.leafTemplates.length)];
        const leaf = template.cloneNode(true);
        leaf._duration = uniform(1100, 1900);
        leaf._born = seeded ? now - Math.random() * leaf._duration : now;
        leaf._x0 = 530;
        leaf._x1 = -48;
        leaf._y = uniform(GenParam.wind.leafY[0], GenParam.wind.leafY[1]);
        leaf._bob = uniform(12, 32);
        leaf._scale = uniform(0.62, 1.15);
        leaf._spin0 = uniform(-50, 50);
        leaf._spinRate = uniform(160, 360) * (Math.random() < 0.5 ? -1 : 1);
        this.wind.appendChild(leaf);
        this.blownLeaves.push(leaf);
    }

    startWind() {
        this.wind = el("g", { class: "trial-wind" });
        this.gusts = [];
        for (let lane = 0; lane < 8; lane++) {
            const gust = el("g");
            const width = lane % 2 ? 4.2 : 2.6;
            const under = el("path", {
                fill: "none",
                stroke: "#7f9a68",
                "stroke-width": width,
                "stroke-linecap": "round"
            });
            const over = el("path", {
                fill: "none",
                stroke: "#ffffff",
                "stroke-width": width * 0.38,
                "stroke-linecap": "round"
            });
            gust.append(under, over);
            gust._lane = lane;
            gust._paths = [under, over];
            gust._reach = 78 + (lane % 4) * 22;
            this.wind.appendChild(gust);
            this.gusts.push(gust);
        }
        if (this.frame) this.frame.before(this.wind);
        else this.scene.appendChild(this.wind);
    }

    stopWind() {
        if (!this.wind) return;
        this.wind.remove();
        this.wind = null;
        this.gusts = null;
        this.blownLeaves = null;
        this.nextLeafAt = 0;
        this.leavesSeeded = false;
        if (this.appleTree) this.appleTree.removeAttribute("transform");
        this.setBranchPose(0);
    }

    cooperationAnimationMs() {
        const ladderStart = this.partnerLadder.basePoint();
        const walkMs = Math.hypot(ladderStart.x - this.partnerStart.x, ladderStart.y - this.partnerStart.y) / this.speed * 1000;
        const dragMs = Math.hypot(this.partnerTreeBase.x - ladderStart.x, this.partnerTreeBase.y - ladderStart.y) / this.speed * 1000;
        return walkMs + dragMs
            + GenParam.partnerClimbMs
            + GenParam.partnerBeatMs
            + GenParam.vineAppearMs
            + GenParam.partnerDescentMs
            + GenParam.vinePullBeatMs
            + GenParam.vinePullMs;
    }

    updateHintKeys() {
        if (!this.keyCaps) return;
        setKeyCapPressed(this.keyCaps.a, this.keys.has("a") || this.keys.has("arrowleft"));
        setKeyCapPressed(this.keyCaps.d, this.keys.has("d") || this.keys.has("arrowright"));
        setKeyCapPressed(this.keyCaps.space, this.keys.has("space"));
        setKeyCapPressed(this.keyCaps.w, this.keys.has("w") || this.keys.has("arrowup"));
        if (this.keyCaps.s) setKeyCapPressed(this.keyCaps.s, this.keys.has("s") || this.pullStarted);
    }

    start() {
        const done = new Promise((resolve) => { this.finish = resolve; });
        this.open().catch((error) => {
            console.error(error);
            if (this.resolved) return;
            if (this.t0) this.fail();
            else this.close({ completionTimeMs: null, rewardObtained: false });
        });
        return done;
    }

    async open() {
        if (this.trial.practice) await this.guidePractice();
        if (!this.alive || this.resolved) return;
        this.t0 = performance.now();
        this.prev = this.t0;
        window.addEventListener("keydown", this.onKeyDown);
        window.addEventListener("keyup", this.onKeyUp);
        window.addEventListener("blur", this.onBlur);
        this.stage.ownerSVGElement.focus();
        if (this.support) this.runSupportPartner().catch((error) => console.error(error));
        else if (this.stand) this.runStandHarvest().catch((error) => console.error(error));
        else if (!this.windy) this.runPartner().catch((error) => console.error(error));
        if (this.stand) this.showHint("wait");
        if (this.guidesPracticeActions()) {
            this.setClockPaused(true);
            this.showPracticeBubble("ladder");
        }
        this.tick(this.t0);
    }

    fullPracticeGuide() {
        return !!this.trial.practice && this.trial.practiceGuide === "full";
    }

    guidesPracticeActions() {
        const guide = this.trial.practiceGuide;
        return !!this.trial.practice && (guide === "full" || guide === "support");
    }

    async guidePractice() {
        const lines = practiceBubbleText(this.trial);
        const bubble = this.speechBubble();
        const blockKeys = (event) => {
            const key = event.key === " " ? "space" : event.key.toLowerCase();
            if (["arrowleft", "arrowright", "arrowup", "arrowdown", "a", "d", "w", "s", "space"].indexOf(key) !== -1) {
                event.preventDefault();
            }
        };
        window.addEventListener("keydown", blockKeys);
        try {
            if (this.trial.practiceGuide === "wind") {
                await bubble.show({
                    target: this.partner.root,
                    text: lines.difference,
                    preferredSide: "left"
                });
                return;
            }
            if (this.trial.practiceGuide === "support") {
                await bubble.show({ target: this.partner.root, text: lines.partner, preferredSide: "left" });
                return;
            }
            if (!this.fullPracticeGuide()) {
                const alone = this.trial.socialCondition === "alone";
                const target = alone
                    ? this.partner.root
                    : this.apples[Math.floor((this.apples.length - 1) / 2)];
                await bubble.show({ target: target, text: lines.difference, preferredSide: "up" });
                return;
            }
            await bubble.show({ target: this.clock, text: lines.time, preferredSide: "down" });
            if (!this.alive) return;
            if (!this.helperPay) {
                await bubble.show({ target: this.medalSpin, text: lines.reward, preferredSide: "down" });
            }
            if (!this.alive) return;
            const score = this.stage.ownerSVGElement.querySelector(".score-label");
            if (score) {
                await bubble.show({ target: score, text: lines.total, preferredSide: "down" });
                if (!this.alive) return;
            }
            await bubble.show({ target: this.partner.root, text: lines.partner, preferredSide: "up" });
        } finally {
            window.removeEventListener("keydown", blockKeys);
        }
    }

    showPracticeBubble(step) {
        const lines = practiceBubbleText(this.trial);
        let action;
        if (step === "branch") {
            action = { target: this.branch, text: lines.branch, preferredSide: "down" };
        } else if (step === "pull") {
            action = { target: this.keyCaps.s, text: lines.pull, preferredSide: "up" };
        } else if (step === "ladder") {
            action = { target: this.playerLadder.group, text: lines.ladder, preferredSide: "up" };
        } else {
            action = {
                target: this.apples[Math.floor((this.apples.length - 1) / 2)],
                text: lines.apples,
                preferredSide: "left"
            };
        }
        this.setClockPaused(true);
        this.speechBubble().show({
            target: action.target,
            text: action.text,
            hideButton: true,
            passThrough: true,
            dimOpacity: 0,
            highlight: false,
            preferredSide: action.preferredSide
        });
    }

    speechBubble() {
        if (!this.bubble) this.bubble = new SpeechBubble(this.stage.ownerSVGElement);
        return this.bubble;
    }

    elapsedMs() {
        if (!this.t0) return null;
        const now = performance.now();
        const paused = this.clockPaused && this.clockPauseMark ? now - this.clockPauseMark : 0;
        return Math.round(now - this.t0 - paused);
    }

    setClockPaused(paused) {
        if (this.clockPaused === paused) return;
        const now = performance.now();
        if (paused) {
            this.clockPaused = true;
            this.clockPauseMark = now;
            return;
        }
        this.clockPaused = false;
        if (this.t0 && this.clockPauseMark) this.t0 += now - this.clockPauseMark;
        this.clockPauseMark = 0;
    }

    keyDown(event) {
        const key = event.key.toLowerCase();
        const name = key === " " ? "space" : key;
        if (["arrowleft", "arrowright", "arrowup", "a", "d", "w", "s", "space"].indexOf(name) === -1) return;
        event.preventDefault();
        this.keyboardKeys.add(name);
        this.refreshInputKeys();
        if ((name === "w" || name === "arrowup") && this.phase === "ready-to-climb") this.beginClimb();
        if (name === "s" && this.ropeReady) this.beginBranchPull();
    }

    keyUp(event) {
        const key = event.key.toLowerCase();
        const name = key === " " ? "space" : key;
        this.keyboardKeys.delete(name);
        this.refreshInputKeys();
        if (name === "space" && !this.keys.has("space")) this.dragging = false;
    }

    tick(now) {
        if (!this.alive || this.resolved) return;
        const dt = Math.min(0.05, (now - this.prev) / 1000);
        this.prev = now;
        this.updateHintKeys();
        this.updateClimbGate();
        this.updateWind(now);
        this.updatePartnerIdle(now);
        if (this.phase === "walk") this.updatePlayer(dt);
        if (this.support && this.ropeReady && this.keys.has("s") && !this.pullStarted) this.beginBranchPull();
        if (this.phase === "pull") this.updateBranchPull(dt);
        this.updateTimer(now);
        if (this.alive && !this.resolved) requestAnimationFrame((time) => this.tick(time));
    }

    // The partner's paced harvest walks a little faster so the whole sequence still
    // fits its usual time. Practice and helping days use the base speed.
    walkSpeed() {
        if (this.efficient || this.support) return this.speed;
        return this.speed / this.partnerScale;
    }

    updatePlayer(dt) {
        if (this.stand) return;
        let direction = 0;
        if (this.keys.has("arrowleft") || this.keys.has("a")) direction -= 1;
        if (this.keys.has("arrowright") || this.keys.has("d")) direction += 1;

        if (direction !== 0) {
            this.player.setPose(direction < 0 ? "left" : "right");
            const next = clamp(this.player.x + direction * this.walkSpeed() * dt, this.minX, this.maxX);
            this.player.setFeet(next, this.player.y);
        }

        if (this.snapped) return;

        if (this.dragging) {
            this.playerLadder.placeBase(this.player.x + this.dragOffset, this.ladderGroundY);
            this.setLadderStyle("held");
            if (this.ladderNearTree()) this.snapLadder();
            return;
        }

        if (this.keys.has("space") && this.playerNearLadder()) {
            this.dragging = true;
            this.dragOffset = this.playerLadder.basePoint().x - this.player.x;
            this.setLadderStyle("held");
            return;
        }

        this.setLadderStyle(this.playerNearLadder() ? "near" : null);
    }

    playerNearLadder() {
        const base = this.playerLadder.basePoint();
        return Math.hypot(this.player.x - base.x, this.player.y - base.y) <= GenParam.grabDistancePx / this.scale;
    }

    ladderNearTree() {
        const base = this.playerLadder.basePoint();
        return Math.hypot(base.x - this.playerTreeBase.x, base.y - this.playerTreeBase.y) <= GenParam.snapDistancePx / this.scale;
    }

    // Each outline uses the jacket of the person it belongs to.
    // A ladder keeps that outline until it is locked against the tree.
    // Windy helper: the participant has no ladder outline. The partner's short ladder does.
    // Helper cooperation: the participant's tall ladder, and the partner's short ladder.
    // Picker windy: the participant's short ladder only. Picker cooperation adds the partner's tall ladder.
    markLadderTargets() {
        this.playerGlow = this.outfitGlow(this.player, "#ff9f1a");
        // Practice partner wears gray. Force that highlight color even if the
        // jacket sample falls through to the purple template fill.
        this.partnerGlow = this.trial.practice ? "#9e9e9e" : this.outfitGlow(this.partner, "#9b4dff");
        this.playerLadder.group.style.setProperty("--ladder-glow", this.playerGlow);
        this.partnerLadder.group.style.setProperty("--ladder-glow", this.partnerGlow);
        const appleGlow = this.support || this.stand ? this.partnerGlow : this.playerGlow;
        this.apples.forEach((apple) => apple.style.setProperty("--apple-glow", appleGlow));
        if (this.branch) this.branch.style.setProperty("--branch-glow", this.playerGlow);
        if (!this.stand) this.playerLadder.group.classList.add("ladder-target");
        if (this.trial.socialCondition !== "alone") {
            this.partnerLadder.group.classList.add("partner-target");
            if (this.trial.practice) {
                this.ensurePracticePartnerGlow();
                this.partnerLadder.group.classList.add("practice-partner");
            }
        }
    }

    // A soft gray rim. The usual colored drop-shadow is invisible on the gray ladder.
    ensurePracticePartnerGlow() {
        const svg = this.scene.ownerSVGElement;
        if (!svg || svg.querySelector("#practice-partner-glow")) return;
        let defs = svg.querySelector("defs");
        if (!defs) {
            defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
            svg.insertBefore(defs, svg.firstChild);
        }
        const filter = document.createElementNS("http://www.w3.org/2000/svg", "filter");
        filter.id = "practice-partner-glow";
        filter.setAttribute("x", "-50%");
        filter.setAttribute("y", "-50%");
        filter.setAttribute("width", "200%");
        filter.setAttribute("height", "200%");
        filter.setAttribute("color-interpolation-filters", "sRGB");
        filter.innerHTML = [
            '<feMorphology in="SourceAlpha" operator="dilate" radius="3.6" result="outer"/>',
            '<feFlood flood-color="#9e9e9e" flood-opacity="1" result="mid"/>',
            '<feComposite in="mid" in2="outer" operator="in" result="outerRim"/>',
            '<feGaussianBlur in="outerRim" stdDeviation="1.1" result="soft"/>',
            '<feMorphology in="SourceAlpha" operator="dilate" radius="1.7" result="inner"/>',
            '<feFlood flood-color="#f2f2f2" flood-opacity="1" result="light"/>',
            '<feComposite in="light" in2="inner" operator="in" result="innerRim"/>',
            "<feMerge>",
            '<feMergeNode in="soft"/>',
            '<feMergeNode in="innerRim"/>',
            '<feMergeNode in="SourceGraphic"/>',
            "</feMerge>"
        ].join("");
        defs.appendChild(filter);
    }

    outfitGlow(actor, fallback) {
        const jacket = actor.inner && actor.inner.querySelector(".jacket");
        const fill = jacket && (jacket.style.fill || jacket.getAttribute("fill"));
        return fill || fallback;
    }

    setLadderStyle(mode) {
        this.playerLadder.group.classList.toggle("ladder-near", mode === "near");
        this.playerLadder.group.classList.toggle("ladder-held", mode === "held");
        if (!mode && this.snapped) this.playerLadder.group.classList.remove("ladder-target");
    }

    releasePartnerLadder() {
        this.partnerLadder.group.classList.remove("partner-target", "partner-held");
    }

    snapLadder() {
        this.snapped = true;
        this.dragging = false;
        this.phase = "ready-to-climb";
        this.playerLadder.placeBase(this.playerTreeBase.x, this.playerTreeBase.y);
        this.setLadderStyle(null);
        this.showHint("wait");
        if (this.trial.practice) {
            if (this.bubble) this.bubble.hide(true);
            this.setClockPaused(false);
        }
        this.movePlayerToLadder().catch((error) => console.error(error));
    }

    async movePlayerToLadder() {
        await wait(GenParam.ladderSnapPauseMs);
        if (!this.alive || this.resolved) return;
        const base = this.playerLadder.basePoint();
        await this.walkTo(this.player, base.x, base.y, this.walkSpeed());
        if (!this.alive || this.resolved) return;
        this.playerAtLadder = true;
        this.beginClimb();
    }

    beginClimb() {
        if (this.climbStarted) return;
        if (!this.climbGateOpen || !this.playerAtLadder) return;
        this.climbStarted = true;
        this.phase = "cinematic";
        this.climb().catch((error) => console.error(error));
    }

    async climb() {
        if (!this.alive || this.resolved) return;
        this.player.setPose("back");
        const top = this.playerLadder.topPoint();
        const climbMs = this.support ? GenParam.helperClimbMs : GenParam.climbDurationMs;
        await this.moveActor(this.player, top.x, top.y, climbMs);
        if (!this.alive || this.resolved) return;
        this.climbDone = true;
        if (this.support) {
            await this.descendForPull();
            return;
        }
        this.enableApplesIfReady();
    }

    applyPartnerPacing() {
        const spec = GenParam.partnerControl;
        this.partnerMistake = Math.random() < spec.mistakeChance
            ? (Math.random() < 0.5 ? "walk" : "ladder")
            : null;
        const extra = this.partnerMistake === "ladder"
            ? spec.ladderMistakeMs
            : this.partnerMistake === "walk"
                ? spec.mistakeMs
                : 0;
        this.partnerScale = (GenParam.partnerSequenceMs - extra) / this.cooperationAnimationMs();
    }

    async runPartner() {
        if (!this.efficient) this.applyPartnerPacing();
        this.partner.inner.classList.add("partner-active");
        this.showPartnerName();
        const foot = this.partnerLadder.basePoint();
        const partnerSpeed = this.speed / this.partnerScale;
        if (this.partnerMistake === "walk") await this.walkWithStop(foot, partnerSpeed);
        else await this.walkTo(this.partner, foot.x, foot.y, partnerSpeed);
        if (!this.alive || this.resolved) return;

        await this.dragPartnerLadder();
        if (!this.alive || this.resolved) return;
        this.partnerLadder.placeBase(this.partnerTreeBase.x, this.partnerTreeBase.y);
        this.partner.setFeet(this.partnerTreeBase.x, this.partnerTreeBase.y);
        this.releasePartnerLadder();
        this.partner.setPose("back");
        const top = this.partnerLadder.topPoint();
        await this.moveActor(this.partner, top.x, top.y, this.partnerMs(GenParam.partnerClimbMs));
        if (!this.alive || this.resolved) return;
        await wait(this.partnerMs(GenParam.partnerBeatMs));
        if (!this.alive || this.resolved) return;

        this.setVine(GenParam.vineSagHold);
        await tween(this.partnerMs(GenParam.vineAppearMs), (t) => {
            this.vine.style.opacity = String(t);
            this.setVine(GenParam.vineSagHold);
        }, () => this.alive && !this.resolved);
        if (!this.alive || this.resolved) return;

        const base = this.partnerLadder.basePoint();
        const fromX = this.partner.x;
        const fromY = this.partner.y;
        await tween(this.partnerMs(GenParam.partnerDescentMs), (t) => {
            this.partner.setFeet(lerp(fromX, base.x, t), lerp(fromY, base.y, t));
            this.setVine(GenParam.vineSagHold);
        }, () => this.alive && !this.resolved);
        if (!this.alive || this.resolved) return;

        await wait(this.partnerMs(GenParam.vinePullBeatMs));
        if (!this.alive || this.resolved) return;

        this.flashBranch(this.partnerGlow);
        await tween(this.partnerMs(GenParam.vinePullMs), (t) => {
            this.setBranchPose(this.branchRotationDeg() * t);
            this.setVine(lerp(GenParam.vineSagHold, GenParam.vineSagTaut, t));
        }, () => this.alive && !this.resolved);
        if (!this.alive || this.resolved) return;
        this.setVine(GenParam.vineSagTaut);
        this.partner.inner.classList.remove("partner-active");
        this.releasePartnerLadder();
        this.fadePartnerName();
        this.branchDone = true;
        this.enableApplesIfReady();
    }

    setBranchPose(angle) {
        const motion = "rotate(" + angle + " " + this.pivot.x + " " + this.pivot.y + ")";
        this.branch.setAttribute("transform", motion + (this.branchRest ? " " + this.branchRest : ""));
    }

    // A short outline in the color of whoever is lowering the branch.
    flashBranch(color) {
        if (!this.branch) return;
        const flashClass = this.trial.practice ? "practice-flash" : "support-flash";
        this.branch.style.setProperty("--flash-glow", color);
        this.branch.classList.remove("support-flash", "practice-flash");
        void this.branch.getBBox();
        this.branch.classList.add(flashClass);
    }

    buildVine() {
        this.vine = el("g", { class: "partner-vine" });
        this.vine.style.opacity = "0";
        const marker = this.scene.querySelector("#branch_vine_attachment_point");
        const branch = this.scene.querySelector("#rotating_branch");
        if (!marker || !branch) throw new Error("Missing branch vine attachment point");
        this.knotLocal = this.pointIn(branch, marker);
        this.loopBowLocal = { x: this.knotLocal.x - 7, y: this.knotLocal.y - 7 };
        this.loopEndLocal = { x: this.knotLocal.x - 14, y: this.knotLocal.y + 2 };
        const cord = {
            fill: "none",
            stroke: "#3d6e32",
            "stroke-width": 1.6,
            "stroke-linecap": "round"
        };
        this.vineCord = el("path", cord);
        this.vineLoop = el("path", cord);
        this.vine.append(this.vineCord, this.vineLoop);
        this.vineLeaves = [0.38, 0.62].map((t, index) => {
            const leaf = el("ellipse", {
                rx: index === 0 ? 5.4 : 4,
                ry: index === 0 ? 2.15 : 1.6,
                fill: index === 0 ? "#7cbc4e" : "#2f6d30"
            });
            leaf._along = t;
            this.vine.appendChild(leaf);
            return leaf;
        });
        this.player.root.before(this.vine);
    }

    partnerHand() {
        return {
            x: this.partner.x - 18,
            y: this.partner.y - this.partner.height * 0.46
        };
    }

    playerHand() {
        return {
            x: this.player.x - 18,
            y: this.player.y - this.player.height * 0.46
        };
    }

    // The participant stands beside the ladder on the right.
    // The partner stands beside the ladder on the left and picks.
    // On a windy helper trial the partner also climbs that left ladder.
    arrangeSupportRoles() {
        const playerRig = this.partnerLadder;
        const helperRig = this.playerLadder;
        this.playerLadder = playerRig;
        this.partnerLadder = helperRig;
        const playerTarget = this.partnerTreeBase;
        this.partnerTreeBase = this.playerTreeBase;
        this.playerTreeBase = playerTarget;
        const home = this.partnerLadder.basePoint();
        this.partnerLadderHome = { x: home.x, y: home.y };
        this.ladderGroundY = this.playerLadder.basePoint().y;
        const rightSpot = this.pointIn(this.scene, this.scene.querySelector("#partner_starting_point"));
        const leftSpot = this.pointIn(this.scene, this.scene.querySelector("#player_starting_point"));
        this.playerStart = { x: clamp(rightSpot.x, this.minX, this.maxX), y: rightSpot.y };
        this.partnerStart = { x: clamp(leftSpot.x, this.minX, this.maxX), y: leftSpot.y };
        this.player.setFeet(this.playerStart.x, this.playerStart.y);
        this.partner.setFeet(this.partnerStart.x, this.partnerStart.y);
        this.player.setPose("right");
        this.partner.setPose("left");
    }

    async readyBranchGrab() {
        if (!this.alive || this.resolved) return;
        this.phase = "grab-branch";
        this.player.setPose("back");
        this.highlightBranch(true);
        this.showHint("branch");
        if (this.guidesPracticeActions()) this.showPracticeBubble("branch");
    }

    highlightBranch(on) {
        if (!this.branch) return;
        this.branch.classList.toggle("branch-ready", !!on);
    }

    // Held while the S key asks the participant to lower the branch.
    showBranchOutline(on) {
        if (!this.branch) return;
        this.branch.classList.toggle("branch-outline", !!on);
    }

    onBranchPointer(event) {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        if (!this.alive || this.resolved || this.phase !== "grab-branch") return;
        this.phase = "descend";
        this.highlightBranch(false);
        if (this.bubble) this.bubble.hide(true);
        if (this.trial.practice) this.setClockPaused(false);
        this.descendForPull().catch((error) => console.error(error));
    }

    async descendForPull() {
        this.setVine(GenParam.vineSagHold);
        await tween(GenParam.vineAppearMs, (t) => {
            this.vine.style.opacity = String(t);
            this.setVine(GenParam.vineSagHold);
        }, () => this.alive && !this.resolved);
        if (!this.alive || this.resolved) return;
        const base = this.playerLadder.basePoint();
        const fromX = this.player.x;
        const fromY = this.player.y;
        this.player.setPose("back");
        await tween(GenParam.helperDescentMs, (t) => {
            this.player.setFeet(lerp(fromX, base.x, t), lerp(fromY, base.y, t));
            this.setVine(GenParam.vineSagHold);
        }, () => this.alive && !this.resolved);
        if (!this.alive || this.resolved) return;
        this.player.setPose("left");
        this.vineAnchor = this.playerHand();
        this.setVine(GenParam.vineSagHold);
        this.ropeReady = true;
        this.phase = "pull";
        this.pullProgress = 0;
        this.pullStarted = false;
        this.showHint("pull");
        this.showBranchOutline(true);
        if (this.guidesPracticeActions()) this.showPracticeBubble("pull");
    }

    beginBranchPull() {
        if (this.pullStarted || this.branchDone || this.resolved) return;
        if (this.support && !this.ropeReady) return;
        if (!this.support && this.phase !== "pull") return;
        this.phase = "pull";
        this.pullStarted = true;
        this.showBranchOutline(false);
        if (this.clockPaused) {
            if (this.bubble) this.bubble.hide(true);
            this.setClockPaused(false);
        }
    }

    updateBranchPull(dt) {
        if (this.branchDone || this.resolved || this.phase !== "pull") return;
        if (!this.pullStarted) {
            if (this.keys.has("s")) this.beginBranchPull();
            return;
        }
        if (this.pullProgress < 1) {
            const duration = GenParam.vinePullMs / 1000;
            this.pullProgress = Math.min(1, this.pullProgress + dt / duration);
        }
        const t = this.pullProgress;
        this.setBranchPose(this.branchRotationDeg() * t);
        this.setVine(lerp(GenParam.vineSagHold, GenParam.vineSagTaut, t));
        if (t >= 1) this.lockSupportBranch();
    }

    lockSupportBranch() {
        if (this.branchDone || this.resolved) return;
        this.pullProgress = 1;
        this.setBranchPose(this.branchRotationDeg());
        this.setVine(GenParam.vineSagTaut);
        this.branchDone = true;
        this.phase = "partner-pick";
        this.highlightBranch(false);
        this.showHint("partner-pick");
        if (this.bubble) this.bubble.hide(true);
    }

    // Windy helper trial. The participant stays on the right.
    // The partner takes the ladder on the left, climbs, and picks.
    async runStandHarvest() {
        if (this.standHarvestStarted || !this.alive || this.resolved) return;
        this.standHarvestStarted = true;
        await this.runSupportPartner();
    }

    async runSupportPartner() {
        this.partner.inner.classList.add("partner-active");
        this.showPartnerName();
        const foot = this.partnerLadder.basePoint();
        await this.walkTo(this.partner, foot.x, foot.y, this.helperPartnerSpeed());
        if (!this.alive || this.resolved) return;
        if (Math.random() < GenParam.helperLadderFumbleChance) {
            await this.fumbleSupportLadder();
            if (!this.alive || this.resolved) return;
        }
        await this.dragSupportLadder();
        if (!this.alive || this.resolved) return;
        this.partner.setPose("back");
        await this.partnerClimbAndPick();
    }

    supportStepBeat() {
        const range = GenParam.supportStepBeatMs;
        return wait(uniform(range[0], range[1]));
    }

    supportPickBeat() {
        const range = GenParam.supportPickBeatMs;
        return wait(uniform(range[0], range[1]));
    }

    helperPartnerSpeed() {
        return this.speed * GenParam.helperPartnerSpeedScale;
    }

    // The ladder stays where it is. The partner steps right, as if the grab key
    // was missed, pauses, and walks back to the same spot before the real drag.
    async fumbleSupportLadder() {
        const fromX = this.partner.x;
        const fromY = this.partner.y;
        const span = GenParam.helperLadderFumblePx;
        const wanted = uniform(span[0], span[1]) / this.scale;
        const travel = Math.min(wanted, Math.max(0, this.maxX - fromX - 4));
        if (travel < 6) return;
        const speed = this.helperPartnerSpeed();
        const ms = travel / speed * 1000;
        this.partner.setPose("right");
        await this.moveActor(this.partner, fromX + travel, fromY, ms);
        if (!this.alive || this.resolved) return;
        const pause = GenParam.helperLadderFumblePauseMs;
        await wait(uniform(pause[0], pause[1]));
        if (!this.alive || this.resolved) return;
        this.partner.setPose("left");
        await this.moveActor(this.partner, fromX, fromY, ms);
    }

    async dragSupportLadder() {
        this.partnerLadder.group.classList.add("partner-held");
        const from = this.partnerLadder.basePoint();
        const dx = this.partnerTreeBase.x - from.x;
        const dy = this.partnerTreeBase.y - from.y;
        const partnerX = this.partner.x;
        const partnerY = this.partner.y;
        if (Math.abs(dx) > 1) this.partner.setPose(dx < 0 ? "left" : "right");
        const ms = Math.hypot(dx, dy) / this.helperPartnerSpeed() * 1000;
        const dragPlan = this.efficient ? null : this.buildControlPlan("drag");
        await tween(ms, (t) => {
            const base = this.controlPoint(from.x, from.y, from.x + dx, from.y + dy, t, dragPlan);
            this.partnerLadder.placeBase(base.x, base.y);
            const step = this.controlPoint(partnerX, partnerY, partnerX + dx, partnerY + dy, t, dragPlan);
            this.faceHorizontal(this.partner, step.x);
            this.partner.setFeet(step.x, step.y);
        }, () => this.alive && !this.resolved);
        if (!this.alive || this.resolved) return;
        this.partnerLadder.placeBase(this.partnerTreeBase.x, this.partnerTreeBase.y);
        this.partner.setFeet(this.partnerTreeBase.x, this.partnerTreeBase.y);
        this.releasePartnerLadder();
    }

    waitUntil(predicate) {
        return new Promise((resolve) => {
            const step = () => {
                if (!this.alive || this.resolved || predicate()) resolve();
                else requestAnimationFrame(step);
            };
            step();
        });
    }

    scenePointOf(node) {
        const box = node.getBBox();
        const point = this.stage.ownerSVGElement.createSVGPoint();
        point.x = box.x + box.width / 2;
        point.y = box.y + box.height / 2;
        const from = node.getScreenCTM();
        const to = this.scene.getScreenCTM();
        if (!from || !to) return { x: this.partner.x, y: this.partner.y };
        const local = point.matrixTransform(from).matrixTransform(to.inverse());
        return { x: local.x, y: local.y };
    }

    ladderPointForY(ladder, y) {
        const base = ladder.basePoint();
        const top = ladder.topPoint();
        const span = top.y - base.y;
        if (Math.abs(span) < 0.001) return top;
        const t = clamp((y - base.y) / span, 0, 1);
        return {
            x: lerp(base.x, top.x, t),
            y: lerp(base.y, top.y, t)
        };
    }

    async partnerClimbAndPick() {
        const spec = conditionOf(this.trial.socialCondition);
        // Helper practice always waits, including middle apples, so the participant
        // lowers the branch and sees it move before any apple is picked.
        if (this.trial.practice && this.support) {
            await this.waitUntil(() => this.branchDone);
            if (!this.alive || this.resolved || !this.branchDone) return;
        }
        const top = this.partnerLadder.topPoint();
        let aim = top;
        if (spec && spec.apples !== "upper_apple" && this.apples.length) {
            const spots = this.apples.map((apple) => this.scenePointOf(apple));
            const avgY = spots.reduce((sum, spot) => sum + spot.y, 0) / spots.length;
            aim = this.ladderPointForY(this.partnerLadder, avgY + this.partner.height * 0.42);
        }
        await this.supportStepBeat();
        if (!this.alive || this.resolved) return;
        if (this.stand) this.showHint("partner-pick");
        this.partner.setPose("back");
        await this.moveActor(this.partner, aim.x, aim.y, GenParam.partnerClimbMs / GenParam.helperPartnerSpeedScale);
        if (!this.alive || this.resolved) return;
        this.fadePartnerName();
        if (spec && spec.apples === "upper_apple") {
            await this.waitUntil(() => this.branchDone);
            if (!this.alive || this.resolved || !this.branchDone) return;
        }
        this.showPickableApples();
        const order = this.apples.slice().sort((a, b) => this.scenePointOf(a).x - this.scenePointOf(b).x);
        for (let i = 0; i < order.length; i++) {
            if (!this.alive || this.resolved) return;
            await this.supportPickBeat();
            if (!this.alive || this.resolved) return;
            this.partner.setPose("back");
            this.collectApple(order[i]);
        }
        if (!this.alive || this.resolved) return;
        this.partner.setPose("back");
        this.partner.inner.classList.remove("partner-active");
        this.succeed();
    }

    collectApple(apple) {
        if (!apple || apple.dataset.picked === "1") return;
        apple.dataset.picked = "1";
        apple.classList.remove("apple-ready", "apple-glow", "practice-partner");
        apple.style.pointerEvents = "none";
        apple.style.transition = "opacity " + GenParam.appleFadeMs + "ms linear";
        apple.style.opacity = "0";
        this.picked += 1;
    }

    branchPoint(local) {
        const point = this.stage.ownerSVGElement.createSVGPoint();
        point.x = local.x;
        point.y = local.y;
        const from = this.branch.getScreenCTM();
        const to = this.scene.getScreenCTM();
        return point.matrixTransform(from).matrixTransform(to.inverse());
    }

    setVine(sag) {
        const hand = this.vineAnchor || (this.support ? this.playerHand() : this.partnerHand());
        const knot = this.branchPoint(this.knotLocal);
        const bow = this.branchPoint(this.loopBowLocal);
        const back = this.branchPoint(this.loopEndLocal);
        const cx = (hand.x + knot.x) / 2;
        const cy = (hand.y + knot.y) / 2 + sag;
        const control = { x: cx, y: cy };
        this.vineCord.setAttribute("d", "M " + hand.x + " " + hand.y + " Q " + cx + " " + cy + " " + knot.x + " " + knot.y);
        this.vineLoop.setAttribute("d", "M " + knot.x + " " + knot.y + " Q " + bow.x + " " + bow.y + " " + back.x + " " + back.y);
        const span = Math.hypot(knot.x - hand.x, knot.y - hand.y);
        this.vineLeaves.forEach((leaf) => {
            if (span < 36) {
                leaf.style.display = "none";
                return;
            }
            leaf.style.display = "";
            const at = this.curvePoint(hand, control, knot, leaf._along);
            const ahead = this.curvePoint(hand, control, knot, Math.min(1, leaf._along + 0.08));
            const angle = Math.atan2(ahead.y - at.y, ahead.x - at.x) * 180 / Math.PI;
            leaf.setAttribute("transform", "translate(" + at.x + " " + at.y + ") rotate(" + angle + ")");
        });
    }

    curvePoint(start, control, end, t) {
        const u = 1 - t;
        return {
            x: u * u * start.x + 2 * u * t * control.x + t * t * end.x,
            y: u * u * start.y + 2 * u * t * control.y + t * t * end.y
        };
    }

    showPlayerName() {
        if (this.playerLabel) return;
        const name = (this.playerName || "").trim();
        const text = name ? name + " (you)" : "You";
        const size = text.length > 18 ? 8 : 10;
        const label = centerText(text, 0, -(this.player.height + 10), size, "player-name");
        label.setAttribute("stroke", "#ffffff");
        label.setAttribute("stroke-width", "2");
        label.setAttribute("paint-order", "stroke fill");
        this.player.root.appendChild(label);
        this.playerLabel = label;
    }

    showPartnerName() {
        if (this.partnerLabel) return;
        const label = centerText(this.partnerName, 0, -(this.partner.height + 10), 11, "partner-name");
        label.setAttribute("stroke", "#ffffff");
        label.setAttribute("stroke-width", "2");
        label.setAttribute("paint-order", "stroke fill");
        this.partner.root.appendChild(label);
        this.partnerLabel = label;
    }

    fadePartnerName() {
        if (this.trial.practice) return;
        const label = this.partnerLabel;
        if (!label) return;
        tween(GenParam.fadeMs, (t) => {
            label.style.opacity = String(1 - t);
        }, () => this.alive).then(() => {
            if (label.parentNode) label.remove();
        });
    }

    prepareAloneProps() {
        const broom = this.scene.querySelector("#broom");
        const leafSet = this.scene.querySelector("#fallen_leaves");
        this.leafTemplates = [];
        if (leafSet) {
            leafSet.querySelectorAll(".fallen_leaf").forEach((leaf) => {
                const copy = leaf.cloneNode(true);
                copy.removeAttribute("id");
                this.leafTemplates.push(copy);
            });
            leafSet.remove();
        }
        if (broom) broom.remove();
        if (!isWindyCondition(this.trial.socialCondition) || this.stand) return;
        this.partnerLadder.group.style.display = "none";
        const spot = this.pointIn(this.scene, this.scene.querySelector("#partner_starting_point"));
        this.partner.setFeet(clamp(spot.x, this.minX, this.maxX), spot.y);
        this.partner.setPose("back");
        this.partnerIdle = true;
    }

    updatePartnerIdle(now) {
        if (!this.partnerIdle || !this.t0) return;
        const cycle = 2400;
        const u = ((now - this.t0) % cycle) / cycle;
        let angle = 0;
        if (u > 0.7 && u < 0.94) {
            const w = (u - 0.7) / 0.24;
            angle = Math.sin(w * Math.PI * 2) * 2.2;
        }
        this.partner.root.setAttribute("transform", "translate(" + this.partner.x + " " + this.partner.y + ") rotate(" + angle + ")");
    }

    async walkWithStop(foot, speed) {
        const fromX = this.partner.x;
        const fromY = this.partner.y;
        const at = uniform(0.42, 0.58);
        const stopX = lerp(fromX, foot.x, at);
        const stopY = lerp(fromY, foot.y, at);
        await this.walkTo(this.partner, stopX, stopY, speed);
        if (!this.alive || this.resolved) return;
        await this.hesitatePartner(stopX, stopY, Math.sign(foot.x - fromX) || 1, GenParam.partnerControl.mistakeMs);
        if (!this.alive || this.resolved) return;
        await this.walkTo(this.partner, foot.x, foot.y, speed);
    }

    async hesitatePartner(x, y, dir, ms) {
        this.partner.setPose(dir < 0 ? "right" : "left");
        const back = -dir * uniform(8, 16);
        await tween(ms * 0.34, (t) => {
            this.partner.setFeet(lerp(x, x + back, t), y);
        }, () => this.alive && !this.resolved);
        if (!this.alive || this.resolved) return;
        await wait(ms * 0.28);
        if (!this.alive || this.resolved) return;
        this.partner.setPose(dir < 0 ? "left" : "right");
        await tween(ms * 0.38, (t) => {
            this.partner.setFeet(lerp(x + back, x, t), y);
        }, () => this.alive && !this.resolved);
    }

    // Drag from wherever the ladder is now to the tree. A ladder mistake splits
    // this in the middle: the ladder stays, the partner walks on, then comes back.
    async dragPartnerLadder() {
        this.partnerLadder.group.classList.add("partner-held");
        const origin = this.partnerLadder.basePoint();
        const goal = { x: this.partnerTreeBase.x, y: this.partnerTreeBase.y };
        const full = Math.hypot(goal.x - origin.x, goal.y - origin.y);
        const fullMs = this.partnerMs(full / this.speed * 1000);
        const dragPlan = this.efficient ? null : this.buildControlPlan("drag");
        const partnerX = this.partner.x;
        const partnerY = this.partner.y;
        if (Math.abs(goal.x - origin.x) > 1) this.partner.setPose(goal.x < origin.x ? "left" : "right");

        const slide = (fromU, toU) => {
            const span = Math.max(0, toU - fromU);
            return tween(fullMs * span, (t) => {
                const u = fromU + span * t;
                const base = this.controlPoint(origin.x, origin.y, goal.x, goal.y, u, dragPlan);
                this.partnerLadder.placeBase(base.x, base.y);
                const step = this.controlPoint(
                    partnerX,
                    partnerY,
                    partnerX + (goal.x - origin.x),
                    partnerY + (goal.y - origin.y),
                    u,
                    dragPlan
                );
                this.faceHorizontal(this.partner, step.x);
                this.partner.setFeet(step.x, step.y);
            }, () => this.alive && !this.resolved);
        };

        if (this.partnerMistake !== "ladder") {
            await slide(0, 1);
            return;
        }
        const at = uniform(0.38, 0.55);
        await slide(0, at);
        if (!this.alive || this.resolved) return;
        await this.leaveLadderAndReturn();
        if (!this.alive || this.resolved) return;
        await slide(at, 1);
    }

    // The ladder stops. The partner keeps walking for a second, then walks back
    // and picks it up. The two halves share ladderMistakeMs, which the pacing
    // already removed from the rest of the sequence.
    async leaveLadderAndReturn() {
        const half = GenParam.partnerControl.ladderMistakeMs / 2;
        const fromX = this.partner.x;
        const fromY = this.partner.y;
        this.partnerLadder.group.classList.remove("partner-held");
        const dir = Math.sign(this.partnerTreeBase.x - fromX) || 1;
        const room = dir > 0 ? this.maxX - fromX : fromX - this.minX;
        const travel = Math.min(this.speed * (half / 1000), Math.max(0, room - 6));
        const aheadX = fromX + dir * travel;
        const walkMs = travel / this.speed * 1000;
        await this.walkTo(this.partner, aheadX, fromY, this.speed);
        if (!this.alive || this.resolved) return;
        if (half - walkMs > 30) await wait(half - walkMs);
        if (!this.alive || this.resolved) return;
        await this.walkTo(this.partner, fromX, fromY, this.speed);
        if (!this.alive || this.resolved) return;
        if (half - walkMs > 30) await wait(half - walkMs);
        if (!this.alive || this.resolved) return;
        this.partner.setFeet(fromX, fromY);
        this.partnerLadder.group.classList.add("partner-held");
    }

    async walkTo(actor, x, y, speed) {
        if (Math.abs(x - actor.x) > 1) actor.setPose(x < actor.x ? "left" : "right");
        const distance = Math.hypot(x - actor.x, y - actor.y);
        if (distance < 0.5) {
            actor.setFeet(x, y);
            return;
        }
        await this.moveActor(actor, x, y, distance / (speed || this.speed) * 1000, actor === this.partner && !this.efficient ? "walk" : null);
    }

    moveActor(actor, x, y, ms, human) {
        const fromX = actor.x;
        const fromY = actor.y;
        const plan = human ? this.buildControlPlan(human) : null;
        return tween(ms, (t) => {
            if (!plan) {
                actor.setFeet(lerp(fromX, x, t), lerp(fromY, y, t));
                return;
            }
            const step = this.controlPoint(fromX, fromY, x, y, t, plan);
            this.faceHorizontal(actor, step.x);
            actor.setFeet(step.x, step.y);
        }, () => this.alive && !this.resolved);
    }

    faceHorizontal(actor, x) {
        if (Math.abs(x - actor.x) < 0.2) return;
        actor.setPose(x < actor.x ? "left" : "right");
    }

    buildControlPlan(kind) {
        const spec = GenParam.partnerControl;
        const delay = uniform(spec.startDelay[0], spec.startDelay[1]);
        const pause = Math.random() < (kind === "drag" ? spec.dragPauseChance : spec.pauseChance);
        const pauseLen = pause ? uniform(spec.pauseLength[0], spec.pauseLength[1]) : 0;
        const roll = Math.random();
        const end = roll < spec.overshootChance ? "over" : roll < spec.overshootChance + spec.undershootChance ? "under" : "clean";
        const correction = end === "clean" ? 0 : uniform(spec.correctLength[0], spec.correctLength[1]);
        const travelEnd = 1 - correction;
        const points = [{ t: 0, u: 0 }, { t: delay, u: 0 }];
        let t = delay;
        if (pause && t + pauseLen < travelEnd - 0.08) {
            const pauseAt = uniform(0.34, 0.66);
            const moveSpan = travelEnd - t - pauseLen;
            const tMid = t + moveSpan * pauseAt;
            points.push({ t: tMid, u: pauseAt });
            points.push({ t: tMid + pauseLen, u: pauseAt });
            t = tMid + pauseLen;
        }
        if (end === "over") {
            points.push({ t: Math.max(t + 0.02, travelEnd), u: 1 + uniform(spec.overshoot[0], spec.overshoot[1]) });
        } else if (end === "under") {
            points.push({ t: Math.max(t + 0.02, travelEnd), u: 1 - uniform(spec.undershoot[0], spec.undershoot[1]) });
        }
        points.push({ t: 1, u: 1 });
        const cleaned = [points[0]];
        for (let i = 1; i < points.length; i++) {
            const prev = cleaned[cleaned.length - 1];
            const nextT = points[i].t <= prev.t ? Math.min(1, prev.t + 0.001) : points[i].t;
            cleaned.push({ t: nextT, u: points[i].u });
        }
        cleaned[cleaned.length - 1] = { t: 1, u: 1 };
        return cleaned;
    }

    samplePlan(plan, t) {
        if (t <= 0) return plan[0].u;
        for (let i = 1; i < plan.length; i++) {
            const next = plan[i];
            const prev = plan[i - 1];
            if (t <= next.t) {
                const span = next.t - prev.t;
                const k = span <= 0.0001 ? 1 : (t - prev.t) / span;
                return lerp(prev.u, next.u, k);
            }
        }
        return 1;
    }

    controlPoint(fromX, fromY, toX, toY, t, plan) {
        if (!plan) return { x: lerp(fromX, toX, t), y: lerp(fromY, toY, t) };
        const u = this.samplePlan(plan, t);
        const along = clamp(u, 0, 1);
        const over = u > 1 ? u - 1 : 0;
        return {
            x: lerp(fromX, toX, along) + (toX - fromX) * over,
            y: lerp(fromY, toY, along)
        };
    }

    showPickableApples() {
        const partnerApples = this.trial.practice && (this.support || this.stand);
        if (partnerApples) this.ensurePracticePartnerGlow();
        this.apples.forEach((apple) => {
            if (apple.dataset.picked === "1") return;
            apple.classList.add("apple-glow");
            if (partnerApples) apple.classList.add("practice-partner");
        });
    }

    enableApplesIfReady() {
        if (this.support) return;
        if (!this.climbDone || this.resolved) return;
        if (this.requiresBranch() && !this.branchDone) {
            this.setWaitCaption(this.branchWaitLine);
            this.showHint("wait");
            return;
        }
        const starting = this.phase !== "pick";
        this.phase = "pick";
        this.showPickableApples();
        this.apples.forEach((apple) => apple.classList.add("apple-ready"));
        this.showHint("pick");
        if (starting && this.fullPracticeGuide()) this.showPracticeBubble("apples");
    }

    pickApple(apple, event) {
        if (this.support && this.phase === "grab-branch" && this.branch && this.branch.contains(apple)) {
            this.onBranchPointer(event);
            return;
        }
        event.stopPropagation();
        if (this.resolved || !apple.classList.contains("apple-ready") || apple.dataset.picked === "1") return;
        apple.dataset.picked = "1";
        apple.classList.remove("apple-ready", "apple-glow", "practice-partner");
        apple.style.pointerEvents = "none";
        apple.style.transition = "opacity " + GenParam.appleFadeMs + "ms linear";
        apple.style.opacity = "0";
        this.picked += 1;
        if (this.picked >= this.apples.length) this.succeed();
    }

    updateTimer(now) {
        if (this.trial.alignTest) return;
        if (this.practiceOvertime) return;
        if (this.clockPaused) return;
        const elapsed = now - this.t0;
        const timeout = StimulusSettings.trialTimeoutMs;
        const left = timeout - elapsed;
        const fraction = 1 - elapsed / timeout;
        this.ring.setAttribute("stroke-dashoffset", String(this.clockLength * (1 - Math.max(0, fraction))));
        if (elapsed >= timeout) {
            this.setClockWarning(true);
            if (this.trial.practice) {
                this.practiceOvertime = true;
                return;
            }
            this.fail();
            return;
        }
        this.updateClockWarning(now, left);
    }

    updateClockWarning(now, left) {
        const warn = GenParam.timeoutFlashMs;
        if (left > warn) {
            this.warnPhase = 0;
            this.warnStamp = now;
            this.setClockWarning(false);
            return;
        }
        if (left <= 0) {
            this.setClockWarning(true);
            return;
        }
        const urgency = 1 - left / warn;
        const period = lerp(640, 90, urgency);
        const step = this.warnStamp ? Math.min(80, now - this.warnStamp) : 16;
        this.warnStamp = now;
        this.warnPhase = (this.warnPhase || 0) + step / period;
        const solid = urgency >= 0.88;
        this.setClockWarning(solid || (this.warnPhase % 1) < 0.5);
    }

    setClockWarning(active) {
        if (this.clockWarning === active) return;
        this.clockWarning = active;
        const red = GenParam.colors.failRed;
        this.ring.style.stroke = active ? red : "";
        this.clockTrack.style.stroke = active ? red : "";
        this.clockTrack.style.fill = active ? "#ffd0d0" : "";
    }

    succeed() {
        if (this.resolved) return;
        this.resolved = true;
        this.phase = "resolve";
        if (this.bubble) this.bubble.hide(true);
        const inTime = !this.practiceOvertime;
        const result = {
            completionTimeMs: this.elapsedMs(),
            rewardObtained: inTime
        };
        this.onOutcome(result);
        this.payoffEarned = inTime || this.helperPay;
        this.payoffTimedOut = !inTime;
        if (this.payoffEarned) this.clock.remove();
        this.showPayoff().then(() => this.close(result));
    }

    fail() {
        if (this.resolved) return;
        this.resolved = true;
        this.phase = "resolve";
        if (this.bubble) this.bubble.hide(true);
        this.highlightBranch(false);
        this.showBranchOutline(false);
        if (this.partner && this.partner.inner) this.partner.inner.classList.remove("partner-active");
        this.stopWind();
        const result = {
            completionTimeMs: this.elapsedMs(),
            rewardObtained: false
        };
        this.onOutcome(result);
        this.payoffEarned = !!this.helperPay;
        this.payoffTimedOut = true;
        if (this.helperPay) this.clock.remove();
        this.showPayoff().then(() => this.close(result));
    }

    // Two rows. The top row is the participant: the medal animation on a picker
    // trial, or the fixed amount on a helper trial. The bottom row is the partner.
    // A helper trial hides the offer, so a finished one shows ? and a timeout shows
    // the red circle. A picker trial pays the partner the fixed helper amount.
    async showPayoff() {
        if (!this.alive) return;
        const layout = this.payoffLayout();
        const earned = this.payoffEarned === true;
        const pickerFail = !earned && !this.helperPay;
        const fade = GenParam.fadeMs / 2;

        const fades = [
            tween(fade, (t) => { this.mask.style.opacity = String(t); }, () => this.alive)
        ];
        if (pickerFail) {
            fades.push(tween(fade, (t) => { this.medalSpin.style.opacity = String(1 - t); }, () => this.alive));
        }
        await Promise.all(fades);
        if (!this.alive) return;

        if (pickerFail) this.prepareFailClock();
        const board = this.buildPayoffBoard(layout, pickerFail);
        this.root.appendChild(this.medalSpin);
        if (this.clock.parentNode) this.root.appendChild(this.clock);

        await Promise.all([
            tween(fade, (t) => {
                this.mask.setAttribute("fill", lerpHex(GenParam.colors.mask, "#ffffff", t));
            }, () => this.alive),
            tween(fade, (t) => { board.style.opacity = String(t); }, () => this.alive)
        ]);
        if (!this.alive) return;

        if (this.helperPay) await this.fadeInPlayerMedal(layout);
        else if (earned) await this.playMedalToSlot(layout);
        else await this.playClockToSlot(layout);
        if (!this.alive) return;

        await this.fadeInPartnerToken(layout);
        if (!this.alive) return;

        if (pickerFail) {
            await tween(GenParam.fadeMs, (t) => { this.failCaption.style.opacity = String(t); }, () => this.alive);
            await wait(GenParam.failHoldMs);
            return;
        }
        await wait(GenParam.payoffHoldMs);
        if (!this.alive) return;
        await this.absorbMedalToScore();
    }

    payoffLayout() {
        const tokenHeight = 175;
        const clockDiameter = this.clockRadius * 2 + 12;
        return {
            portraitX: 600,
            nameX: 790,
            tokenX: 1240,
            playerY: 400,
            partnerY: 760,
            portraitHeight: 250,
            tokenHeight: tokenHeight,
            medalScale: tokenHeight / GenParam.medalHeightPx,
            clockScale: tokenHeight / clockDiameter
        };
    }

    buildPayoffBoard(layout, pickerFail) {
        const board = el("g", { class: "payoff-board" });
        board.style.opacity = "0";
        board.style.pointerEvents = "none";
        this.root.appendChild(board);
        this.addPayoffPerson(board, "player", layout.playerY, layout);
        this.addPayoffPerson(board, "partner", layout.partnerY, layout);
        if (pickerFail) {
            const caption = el("g", { class: "fail-caption-group" });
            caption.style.opacity = "0";
            const textY = layout.partnerY + layout.tokenHeight / 2 + 88;
            const centerX = GenParam.screen.width / 2;
            [
                "You ran out of time!",
                "You did not earn any points for this harvest."
            ].forEach((line, index) => {
                caption.appendChild(centerText(line, centerX, textY + index * 56, 42, "fail-caption"));
            });
            board.appendChild(caption);
            this.failCaption = caption;
        }
        this.payoffBoard = board;
        return board;
    }

    addPayoffPerson(board, who, y, layout) {
        const group = el("g", { class: "payoff-" + who });
        const icon = this.createIcon(who, "front");
        group.appendChild(icon);
        board.appendChild(group);
        placeByHeight(icon, layout.portraitX, y, layout.portraitHeight);
        const text = who === "player" ? this.payoffPlayerName() : (this.partnerName || "Your partner");
        const label = el("text", { x: layout.nameX, y: y, class: "payoff-name" });
        label.textContent = text;
        label.setAttribute("dominant-baseline", "central");
        label.setAttribute("font-size", "42");
        label.setAttribute("font-weight", "700");
        label.setAttribute("fill", "#1c1c1c");
        group.appendChild(label);
        const maxWidth = layout.tokenX - layout.tokenHeight / 2 - layout.nameX - 28;
        const width = label.getComputedTextLength();
        if (width > maxWidth && width > 0) {
            label.setAttribute("font-size", String(Math.max(26, Math.floor(42 * maxWidth / width))));
        }
    }

    payoffPlayerName() {
        const name = (this.playerName || "").trim();
        return name ? name + " (you)" : "You";
    }

    async fadeInPlayerMedal(layout) {
        const x = layout.tokenX;
        const y = layout.playerY;
        const scale = layout.medalScale;
        this.placeMedal(x, y, scale * 0.86);
        this.medalSpin.style.opacity = "0";
        this.medalSpin.style.visibility = "visible";
        await tween(GenParam.rewardMoveMs, (t) => {
            this.medalSpin.style.opacity = String(t);
            this.placeMedal(x, y, lerp(scale * 0.86, scale, t));
        }, () => this.alive);
    }

    async playMedalToSlot(layout) {
        const x = layout.tokenX;
        const y = layout.playerY;
        const scale = layout.medalScale;
        const fromX = this.medalX;
        const fromY = this.medalY;
        const fromScale = this.medalScale || 1;
        await tween(GenParam.rewardMoveMs / 2, (t) => {
            this.placeMedal(
                lerp(fromX, x, t),
                lerp(fromY, y, t),
                lerp(fromScale, scale, t)
            );
        }, () => this.alive);
        if (!this.alive) return;
        spawnSparkles(this.root, x, y);
        await tween(160, (t) => {
            const pulse = scale * (1 + 0.16 * Math.sin(t * Math.PI));
            this.medalSpin.setAttribute("transform", "translate(" + x + " " + y + ") scale(" + pulse + ")");
        }, () => this.alive);
        if (!this.alive) return;
        this.placeMedal(x, y, scale);
    }

    prepareFailClock() {
        const red = GenParam.colors.failRed;
        this.ring.setAttribute("stroke-dashoffset", "0");
        this.ring.style.stroke = red;
        this.clockTrack.style.stroke = red;
        this.clockTrack.style.fill = "#ffd5d5";
    }

    async playClockToSlot(layout) {
        const x = layout.tokenX;
        const y = layout.playerY;
        const fromX = this.clockX;
        const fromY = this.clockY;
        await tween(GenParam.failMoveMs, (t) => {
            const eased = t * t * (3 - 2 * t);
            this.placeClock(
                lerp(fromX, x, eased),
                lerp(fromY, y, eased),
                lerp(1, layout.clockScale, eased)
            );
        }, () => this.alive);
    }

    partnerPayoffToken() {
        if (this.helperPay) return this.payoffTimedOut ? makeFailBadge() : makeUnknownMedal();
        return makePointMedal(Number(StimulusSettings.helperReward));
    }

    async fadeInPartnerToken(layout) {
        const token = this.partnerPayoffToken();
        const holder = el("g", { class: "payoff-partner-token" });
        holder.style.opacity = "0";
        holder.style.pointerEvents = "none";
        holder.appendChild(token);
        this.payoffBoard.appendChild(holder);
        placeByHeight(token, layout.tokenX, layout.partnerY, layout.tokenHeight);
        await tween(GenParam.fadeMs / 2, (t) => {
            holder.style.opacity = String(t);
        }, () => this.alive);
    }

    async absorbMedalToScore() {
        const fromX = this.medalX;
        const fromY = this.medalY;
        const scoreX = GenParam.screen.width / 2;
        const scoreY = 72;
        const startScale = this.medalScale || 1;
        let landedAt = 0;
        const land = () => {
            if (landedAt || !this.onRewardLanded) return;
            landedAt = performance.now();
            this.onRewardLanded();
        };
        await tween(GenParam.rewardAbsorbMs, (t) => {
            const eased = t * t * (3 - 2 * t);
            this.placeMedal(
                lerp(fromX, scoreX, eased),
                lerp(fromY, scoreY, eased),
                lerp(startScale, 0.18, eased)
            );
            this.medalSpin.style.opacity = String(1 - eased);
            if (eased >= 0.4) land();
        }, () => this.alive);
        if (!this.alive) return;
        land();
        const remain = GenParam.rewardFlashMs - (landedAt ? performance.now() - landedAt : 0);
        if (remain > 0) await wait(remain);
    }

    close(result) {
        if (!this.alive) return;
        this.alive = false;
        if (this.bubble) this.bubble.hide(true);
        window.removeEventListener("keydown", this.onKeyDown);
        window.removeEventListener("keyup", this.onKeyUp);
        window.removeEventListener("blur", this.onBlur);
        this.root.remove();
        this.finish(result);
    }
}

// Same size as a point medal. Shown when a helper cannot see what the picker earned.
function makeUnknownMedal() {
    const group = el("g", { class: "unknown-medal" });
    group.appendChild(el("circle", {
        cx: 0,
        cy: 0,
        r: 50,
        fill: "#ffffff",
        stroke: "#8a8a8a",
        "stroke-width": 6
    }));
    const label = centerText("?", 0, 0, 58, "offer-unknown");
    label.style.pointerEvents = "none";
    group.appendChild(label);
    return group;
}

// The timed-out clock, drawn on its own so it can sit beside the partner.
function makeFailBadge() {
    const group = el("g", { class: "fail-badge" });
    const red = GenParam.colors.failRed;
    group.appendChild(el("circle", {
        cx: 0,
        cy: 0,
        r: 51,
        fill: "#ffd5d5",
        stroke: red,
        "stroke-width": 12
    }));
    group.appendChild(el("circle", {
        cx: 0,
        cy: 0,
        r: 51,
        fill: "none",
        stroke: red,
        "stroke-width": 12
    }));
    return group;
}
