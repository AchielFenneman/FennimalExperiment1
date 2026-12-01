// Persists the session to Firestore, using the same attempt / claim layout as Fennimals.
// A refresh of an unfinished Prolific id keeps the character and the offer order, then restarts progress.
// A finished id is turned away until the claim expires. Add FORCE_NEW_SESSION=1 to the URL to start over.
// Add SKIP_TO=questions to open the final questionnaire without playing the harvests.
// Add SKIP_TO=block2 to open day 2 and continue from there.

const OPEN_RESPONSE_FIELDS = [
    "partnerHelpful",
    "cooperationDifference",
    "instructionsAndTaskClear",
    "generalComments",
    "partnerRealBelief"
];

function emptyOpenResponses() {
    const responses = {};
    OPEN_RESPONSE_FIELDS.forEach((field) => {
        responses[field] = field === "partnerRealBelief" ? null : "";
    });
    return responses;
}

function normalizeOpenResponse(field, value) {
    if (field === "partnerRealBelief") {
        if (value == null || value === "") return null;
        const number = Number(value);
        if (!isFinite(number)) return null;
        return Math.max(0, Math.min(100, Math.round(number)));
    }
    return value ? String(value) : "";
}

function detectBrowser() {
    const userAgent = navigator.userAgent || "";
    if (/Edg\//.test(userAgent)) return "Edge";
    if (/Chrome\//.test(userAgent) && !/Chromium/.test(userAgent)) return "Chrome";
    if (/Firefox\//.test(userAgent)) return "Firefox";
    if (/Safari\//.test(userAgent)) return "Safari";
    return "Unknown";
}

function localSessionKey(pid) {
    const prefix = window.SESSION_LOCAL_PREFIX
        || ((StimulusSettings.experimentCode || "social_dm") + "_session_v1_");
    return prefix + pid;
}

function copyValue(value) {
    if (value == null) return value;
    return JSON.parse(JSON.stringify(value));
}

class DataController {
    constructor() {
        this.startTime = Date.now();
        this.trials = [];
        this.totalPoints = 0;
        this.openQuestions = emptyOpenResponses();
        this.attemptDocId = null;
        this.refreshGuardArmed = false;
        this.questionsMarked = false;
        this.completionRequested = false;
        this.responseTimer = 0;
        this.saveChain = Promise.resolve();
        this.experimentData = {
            storageVersion: 1,
            expCode: this.getExpFolderName(),
            startDate: new Date().toString(),
            browser: detectBrowser(),
            pid: null,
            prolificPid: null,
            prolificStudyId: null,
            prolificSessionId: null,
            sessionId: null,
            attemptDocId: null,
            assignmentRestored: false,
            sessionRestartCount: 0,
            progressResetReason: null,
            cast: null,
            trialsByBlock: null,
            trials: this.trials,
            openQuestions: this.openQuestions,
            totalPoints: 0,
            paymentData: null,
            timeStamps: [],
            totalDuration: 0,
            experimentCompleted: false,
            entryUrl: window.location.href
        };
        this.readIdentity();
        this.installRefreshGuard();
    }

    getExpFolderName() {
        return (typeof StimulusSettings !== "undefined" && StimulusSettings.experimentCode) || "social_dm";
    }

    readIdentity() {
        let params;
        try {
            params = new URL(window.location.href).searchParams;
        } catch (error) {
            params = new URLSearchParams();
        }
        const rawPid = params.get("PROLIFIC_PID");
        this.experimentData.prolificPid = rawPid || null;
        this.experimentData.pid = rawPid ? rawPid.substring(0, 10) : null;
        this.experimentData.prolificStudyId = params.get("STUDY_ID") || null;
        this.experimentData.prolificSessionId = params.get("SESSION_ID") || null;
    }

    async finalizeSession(earlySession) {
        earlySession = earlySession || { mode: "anonymous" };
        const pid = this.experimentData.pid;

        if (earlySession.mode === "anonymous" || !pid) {
            this.experimentData.sessionId = earlySession.sessionId || String(this.startTime);
            this.attemptDocId = "NO_PID_" + this.experimentData.sessionId;
            this.experimentData.attemptDocId = this.attemptDocId;
            this.recordTimestamp("session_started");
            await this.storeAllData(false);
            return;
        }

        if (earlySession.mode === "continue_assignment") {
            this.experimentData.sessionId = earlySession.sessionId;
            this.attemptDocId = earlySession.attemptDocId || (pid + "__" + earlySession.sessionId);
            this.experimentData.attemptDocId = this.attemptDocId;
            this.experimentData.sessionRestartCount = (earlySession.priorRestartCount || 0) + 1;
            this.experimentData.progressResetReason = "layer1_same_assignment_restart";
            this.experimentData.experimentCompleted = false;
            const assignment = earlySession.assignment || {};
            if (assignment.cast) {
                this.experimentData.cast = copyValue(assignment.cast);
                this.experimentData.assignmentRestored = true;
                this.refreshGuardArmed = true;
            }
            if (assignment.trialsByBlock) {
                this.experimentData.trialsByBlock = copyValue(assignment.trialsByBlock);
            }
            this.trials.length = 0;
            this.totalPoints = 0;
            this.openQuestions = emptyOpenResponses();
        } else {
            this.experimentData.sessionId = earlySession.sessionId || String(this.startTime);
            this.attemptDocId = pid + "__" + this.experimentData.sessionId;
            this.experimentData.attemptDocId = this.attemptDocId;
            this.experimentData.sessionRestartCount = 0;
            this.experimentData.assignmentRestored = false;
        }

        this.recordTimestamp("session_started");
        await this.writeSessionClaim(false);
        await this.storeAllData(false);
    }

    hasRestoredCast() {
        return !!(this.experimentData.assignmentRestored && this.experimentData.cast && this.experimentData.cast.partner);
    }

    applyCast(cast) {
        const saved = this.experimentData.cast;
        if (!saved) return;
        cast.player.gender = saved.player.gender;
        cast.player.colors = Object.assign({}, saved.player.colors);
        cast.player.name = saved.player.name || "";
        cast.partner.gender = saved.partner.gender;
        cast.partner.colors = Object.assign({}, saved.partner.colors);
        cast.partner.name = saved.partner.name;
    }

    async lockCast(cast) {
        this.experimentData.cast = {
            player: {
                gender: cast.player.gender,
                colors: Object.assign({}, cast.player.colors),
                name: cast.player.name || ""
            },
            partner: {
                gender: cast.partner.gender,
                colors: Object.assign({}, cast.partner.colors),
                name: cast.partner.name
            }
        };
        this.recordTimestamp("character_confirmed");
        this.refreshGuardArmed = true;
        await this.writeSessionClaim(false);
        await this.storeAllData(false);
    }

    // Draws each day's offer order once. A refresh keeps that order and restarts progress.
    // Each day is stored as {offers: [...]}, never as an array inside the block array.
    async ensureTrialOrder() {
        const saved = this.experimentData.trialsByBlock;
        if (trialOrderMatchesSettings(saved)) {
            if (trialOrderIsPacked(saved)) return;
            this.experimentData.trialsByBlock = saved.map((day) => packDayOffers(dayOfferList(day)));
        } else {
            this.experimentData.trialsByBlock = StimulusSettings.blocks.map((block, index) => {
                return packDayOffers(shuffle(buildDayTrialSet(block, index + 1)));
            });
        }
        await this.writeSessionClaim(false);
        await this.storeAllData(false);
    }

    recordTrial(entry) {
        const accepted = entry.accepted === true;
        const cost = entry.decidedBy === "partner" ? 0 : rejectionCostAmount();
        const payout = entry.payoutAmount != null ? entry.payoutAmount : entry.rewardAmount;
        const helperFee = accepted && earnsFixedHelperReward(entry);
        const pointsAwarded = helperFee || entry.completedInTime
            ? payout
            : (accepted || !cost ? 0 : -cost);
        this.trials.push({
            blockNumber: entry.blockIndex == null ? null : entry.blockIndex + 1,
            trialNumber: entry.trialIndex == null ? null : entry.trialIndex + 1,
            rewardAmount: entry.rewardAmount,
            payoutAmount: payout,
            socialCondition: entry.socialCondition,
            accepted: accepted,
            decisionTimeMs: entry.decisionTimeMs == null ? null : entry.decisionTimeMs,
            readyTimeMs: entry.readyTimeMs == null ? null : entry.readyTimeMs,
            completionTimeMs: accepted && entry.completionTimeMs != null ? entry.completionTimeMs : null,
            completedInTime: accepted && entry.completedInTime === true,
            pointsAwarded: pointsAwarded,
            practice: !!entry.practice,
            decidedBy: entry.decidedBy || null
        });
        this.totalPoints += pointsAwarded;
        this.storeAllData(false);
    }

    recordOpenResponses(responses) {
        const next = emptyOpenResponses();
        OPEN_RESPONSE_FIELDS.forEach((field) => {
            next[field] = normalizeOpenResponse(field, responses && responses[field]);
        });
        this.openQuestions = next;
        clearTimeout(this.responseTimer);
        this.responseTimer = setTimeout(() => this.storeAllData(false), 800);
    }

    markQuestionsReached() {
        if (this.questionsMarked) return;
        this.questionsMarked = true;
        this.recordTimestamp("questions_reached");
        this.storeAllData(false);
    }

    // Called once, after the final questions. The code suffix is the bonus in GBP pence.
    preparePayment() {
        if (this.experimentData.paymentData && this.experimentData.paymentData.completionCode) {
            return copyValue(this.experimentData.paymentData);
        }
        const rate = GenParam.bonusExchange;
        const points = this.totalPoints;
        // Rejections can leave the total below zero. The bonus is paid only on points that remain.
        const payablePoints = Math.max(0, points);
        const bonusCents = Math.round(payablePoints * (rate.dollars / rate.points) * 100);
        if (!(rate.gbpPerUsd > 0)) throw new Error("Missing GBP per USD rate.");
        const bonusGbpCents = Math.round(bonusCents * rate.gbpPerUsd);
        const words = StimulusSettings.completionCodeWords;
        const word1 = shuffle(words.first)[0];
        const word2 = shuffle(words.second)[0];
        this.experimentData.paymentData = {
            totalPoints: points,
            bonusDollars: bonusCents / 100,
            bonusCents: bonusCents,
            gbpPerUsd: rate.gbpPerUsd,
            bonusGbp: bonusGbpCents / 100,
            bonusGbpCents: bonusGbpCents,
            completionWords: [word1, word2],
            completionCode: word1 + word2 + bonusGbpCents
        };
        this.recordTimestamp("payment_ready");
        this.storeAllData(false);
        return copyValue(this.experimentData.paymentData);
    }

    prolificReturnUrl() {
        const code = this.experimentData.paymentData.completionCode;
        return "https://app.prolific.com/submissions/complete?cc=" + encodeURIComponent(code);
    }

    complete() {
        clearTimeout(this.responseTimer);
        this.completionRequested = true;
        this.recordTimestamp("experiment_completed");
        return this.storeAllData(true);
    }

    recordTimestamp(eventName) {
        this.experimentData.timeStamps.push({
            type: eventName,
            time: Math.round((Date.now() - this.startTime) / 1000)
        });
    }

    async writeSessionClaim(experimentCompleted) {
        if (!this.experimentData.pid || !window.saveToFirebase || !window.SESSION_CLAIM_COLLECTION) {
            return false;
        }
        const payload = {
            pid: this.experimentData.pid,
            expCode: this.getExpFolderName(),
            activeSessionId: this.experimentData.sessionId,
            attemptDocId: this.attemptDocId,
            experimentCompleted: experimentCompleted === true,
            updatedAt: new Date().toISOString()
        };
        try {
            localStorage.setItem(localSessionKey(this.experimentData.pid), JSON.stringify({
                expCode: payload.expCode,
                sessionId: payload.activeSessionId,
                experimentCompleted: payload.experimentCompleted,
                updatedAt: payload.updatedAt,
                sessionRestartCount: this.experimentData.sessionRestartCount || 0,
                assignment: {
                    cast: this.experimentData.cast,
                    trialsByBlock: this.experimentData.trialsByBlock
                }
            }));
        } catch (error) { /* private mode / quota */ }
        return window.saveToFirebase(window.SESSION_CLAIM_COLLECTION, this.experimentData.pid, payload);
    }

    storeAllData(experimentCompleted) {
        const completed = experimentCompleted === true;
        if (!completed && this.completionRequested) return this.saveChain;

        this.experimentData.totalDuration = Math.round((Date.now() - this.startTime) / 1000);
        this.experimentData.totalPoints = this.totalPoints;
        this.experimentData.trials = this.trials;
        this.experimentData.openQuestions = this.openQuestions;
        this.experimentData.attemptDocId = this.attemptDocId;
        if (completed) this.experimentData.experimentCompleted = true;

        let payload;
        try {
            payload = JSON.parse(JSON.stringify(this.experimentData));
        } catch (error) {
            console.error("Could not snapshot experiment data", error);
            if (completed) this.experimentData.experimentCompleted = false;
            return Promise.resolve(false);
        }
        // Keep the leave-page warning up until the completed write lands.
        if (completed) this.experimentData.experimentCompleted = false;

        const folder = this.getExpFolderName();
        const docName = this.attemptDocId
            || (this.experimentData.pid
                ? (this.experimentData.pid + "__" + (this.experimentData.sessionId || this.startTime))
                : ("NO_PID_" + this.startTime));
        const pid = this.experimentData.pid;

        const run = async () => {
            console.log("Storing data...");
            let ok = false;
            try {
                ok = window.saveToFirebase
                    ? await window.saveToFirebase(folder, docName, payload)
                    : false;
                if (!window.saveToFirebase) console.warn("Firebase helpers missing; data kept in memory only");
            } catch (error) {
                console.error(error);
                ok = false;
            }
            if (completed && ok) {
                this.experimentData.experimentCompleted = true;
                this.refreshGuardArmed = false;
                if (pid) {
                    try {
                        await this.writeSessionClaim(true);
                    } catch (error) {
                        console.error(error);
                    }
                }
            } else if (completed) {
                this.refreshGuardArmed = true;
            }
            return ok;
        };

        this.saveChain = this.saveChain.then(run, run);
        return this.saveChain;
    }

    installRefreshGuard() {
        window.addEventListener("beforeunload", (event) => {
            if (!this.refreshGuardArmed) return;
            if (this.experimentData.experimentCompleted) return;
            event.preventDefault();
            event.returnValue = "";
        });
    }
}

function waitForFirebaseSessionHelpers(timeoutMs) {
    const limit = timeoutMs || 8000;
    const start = Date.now();
    return new Promise((resolve) => {
        function poll() {
            if (typeof window.resolveParticipantSessionClaim === "function") {
                resolve(true);
                return;
            }
            if (Date.now() - start > limit) {
                console.warn("Firebase session helpers not ready; session lock may be inactive this load");
                resolve(false);
                return;
            }
            setTimeout(poll, 40);
        }
        poll();
    });
}

function showStudyCompletedScreen(message) {
    const overlay = document.createElement("div");
    overlay.id = "session_blocked_overlay";
    overlay.style.cssText = [
        "position:fixed",
        "inset:0",
        "z-index:99999",
        "display:flex",
        "align-items:center",
        "justify-content:center",
        "padding:32px",
        "box-sizing:border-box",
        "background:#f7f4ef",
        "font-family:'Source Sans 3', 'PT Sans', sans-serif",
        "color:#1f2a33"
    ].join(";");

    const card = document.createElement("div");
    card.style.cssText = [
        "max-width:640px",
        "width:100%",
        "background:#fff",
        "border:1px solid #d7d2c8",
        "padding:36px 40px",
        "line-height:1.5"
    ].join(";");

    const title = document.createElement("h1");
    title.textContent = "Study already completed";
    title.style.cssText = "margin:0 0 16px 0;font-size:28px;font-weight:700;";

    const body = document.createElement("p");
    body.textContent = message || "You have already completed this study.";
    body.style.cssText = "margin:0;font-size:18px;";

    card.appendChild(title);
    card.appendChild(body);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
}

console.log("Ready")