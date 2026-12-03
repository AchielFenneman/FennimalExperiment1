// Editable experiment design. One block is one day. The day ends when enough harvests
// have been accepted. Each day has a fixed offer set, shuffled at the start of the experiment.

const StimulusSettings = {
    // Firestore collection for attempt documents. Claims live in {code}_claims.
    experimentCode: "social_dm",
    // Harvest clock, counted from when the trial opens. The partner's opening
    // sequence is separate and does not change with this.
    trialTimeoutMs: 8000,
    // Waiting screen before an offer is presented.
    daySearchText: "Searching for trees with ripe apples",

    // Medal values. The legend lists these, and each day's reward counts refer to these names.
    rewardLevels: {
        lowest: 4,
        low: 6,
        medium: 7,
        high: 10
    },

    // One entry per day. The first day is helping: the partner accepts or rejects,
    // and the offer details stay hidden. The later days are picker days, where
    // the participant sees the offer and decides. Practice is separate and is not a day.
    // dayLength is how many accepted trials fill the sun's path.
    // rewardCounts is how often each reward appears for every social condition on that day.
    // A day with socialConditions uses that list. A picker day that leaves the list
    // off uses every condition without a helper role, including cooperation-required.
    // This pilot names alone and cooperation-optional, so cooperation-required stays
    // available and is not scheduled.
    // A rejected offer spends a place in the set and does not fill the day. When the
    // set runs out first, it is shuffled again and presented from the start.
    // Helping day: the apple height follows the picker days. Optional cooperation
    // gives middle apples, required cooperation gives high apples, and both
    // give a mix. windStandCount windy helper trials stand in for the alone trials.
    // The day plays that whole set once. Rejected offers are shown and do not
    // come back. dayLength is not used for this block.
    // The partner accepts only medium and high. Those two each appear twice, so
    // four helping harvests are played, plus the two rejected low offers.
    // Three wind trials stand in for the alone trials.
    // Picker day: one of each magnitude for alone and cooperation-optional, so 8 offers.
    blocks: [
        {
            blockType: "support",
            rewardCounts: { lowest: 1, low: 1, medium: 2, high: 2 },
            windStandCount: 3
        },
        { blockType: "picker", dayLength: 8, socialConditions: ["alone", "cooperation-optional"], rewardCounts: { lowest: 1, low: 1, medium: 1, high: 1 } },
        { blockType: "picker", dayLength: 8, socialConditions: ["alone", "cooperation-optional"], rewardCounts: { lowest: 1, low: 1, medium: 1, high: 1 } },
        { blockType: "picker", dayLength: 8, socialConditions: ["alone", "cooperation-optional"], rewardCounts: { lowest: 1, low: 1, medium: 1, high: 1 } }
    ],

    // Practice with the COMPUTER stand-in, before the days. A success adds its reward.
    // Picker practice comes first. Each picker trial starts with an offer for that same
    // trial, then helper practice. The first picker trial keeps every instruction box.
    // The first helping trial teaches the branch.
    practiceBlock: {
        enabled: true,
        rewardAmount: 10,
        sections: [
            {
                kind: "picker",
                // cooperation-required can be added back here for a later pilot.
                trials: [
                    { socialCondition: "alone", guide: "full" },
                    { socialCondition: "cooperation-optional", guide: "brief" }
                ]
            },
            {
                kind: "helper",
                // Rebuilt from the picker schedule. Optional only: middle apples.
                // Required only: high apples. Both: high apples, then middle apples.
                // A wind trial is added when the picker days include an alone trial.
                trials: [
                    { socialCondition: "support_middle", guide: "support" },
                    { socialCondition: "wind_stand", guide: "wind" }
                ]
            }
        ]
    },

    // Stand-in for the practice trials. Same gender as the real partner.
    // Skin, hair, and outfit are gray.
    computerPartner: {
        name: "COMPUTER",
        colors: {
            skin: "#c4c4c4",
            hair: "#8d8d8d",
            shirt: "#f3f3f3",
            jacket: "#9e9e9e",
            lapel: "#737373",
            pants: "#808080",
            shoes: "#5c5c5c"
        }
    },

    // Hidden helping-day offers. The partner accepts when the reward is at least this.
    // 4 and 6 are rejected. 7 and 10 are accepted.
    supportPartnerAcceptAtOrAbove: 7,
    // Fixed points on every accepted helping trial, including wind and a harvest
    // that runs out of time. The offer magnitude still decides whether the partner
    // accepts, and it is not what the participant earns.
    helperReward: 5,

    // Stand-in shown on the partner screen for pilots. Swap in a live id later.
    partnerPilot: {
        prolificId: "64b7e2a19c0f4d583a6e91c0"
    },

    // Points taken off the total when an offer is rejected. The instructions and the
    // first-offer caption mention it only when a cost is set.
    // false or 0: rejection is free. A positive number is the cost in points.
    cost_of_rejection: false,

    conditions: {
        alone: { apples: "middle_apple", swatch: "#e23b3b", wind: true },
        "cooperation-required": { apples: "upper_apple", swatch: "#2f6fed" },
        "cooperation-optional": { apples: "middle_apple", swatch: "#2f9e4f" },
        // support_middle matches cooperation-optional: on a real helping day the
        // partner can pick before the branch is down. support_high matches
        // cooperation-required, and the partner picks only after the branch is down.
        // Helper practice waits at every height, so the branch is always lowered first.
        // support_low stays available and is not scheduled by the helper day.
        support_low: { apples: "lower_apple", swatch: "#e07a2f", role: "support" },
        support_middle: { apples: "middle_apple", swatch: "#2a9d8f", role: "support" },
        support_high: { apples: "upper_apple", swatch: "#6b4fd8", role: "support" },
        // Windy helper trial. The participant stays on the right. The partner climbs and picks.
        wind_stand: { apples: "middle_apple", swatch: "#7aa0b8", wind: true, stand: true }
    },

    // Completion code: one word from each list, then the bonus in GBP pence.
    // HappyCat15 is a bonus of £0.15. The pence stay a plain number, as in Fennimals.
    completionCodeWords: {
        first: ["Happy", "Bright", "Clean", "Soft", "Warm", "Kind", "Sweet"],
        second: ["Cat", "Rabbit", "Owl", "Fox", "Koala", "Frog", "Panda"]
    },

    partnerNames: {
        male: ["Liam", "Matt", "Oliver", "James", "John"],
        female: ["Mary", "Jenn", "Linda", "Susan", "Sarah"]
    },

    characterPresets: {
        type: {
            label: "Gender",
            options: { male: "male", female: "female" }
        },
        skin_color: {
            label: "Skin color",
            options: { A: "#8d5524", B: "#e0ac69", C: "#f1c27d", D: "#ffdbac" }
        },
        hair_color: {
            label: "Hair color",
            options: { A: "#fde8b6", B: "#c37c56", C: "#8a6030", D: "#341f0a" }
        },
        outfit: {
            label: "Outfit",
            options: {
                A: { shirt: "#fef4f7", jacket: "#258522", lapel: "#2c432b", pants: "#5d655e", shoes: "#5d1506" },
                B: { shirt: "#e0e9f5", jacket: "#8a508d", lapel: "#642367", pants: "#ac9d93", shoes: "#784421" },
                C: { shirt: "#ffcc00", jacket: "#d68b00", lapel: "#d63e00", pants: "#63a2d5", shoes: "#784421" },
                D: { shirt: "#272626", jacket: "#aa0000", lapel: "#4d2413", pants: "#6d7d89", shoes: "#000000" }
            }
        }
    }
};

// Classic scripts do not share lexical bindings with the Firebase module.
window.EXPERIMENT_CODE = StimulusSettings.experimentCode;

function partnerIntroText(name) {
    return name + " will be your partner for this experiment";
}

function partnerIdLineParts(name) {
    const id = String(StimulusSettings.partnerPilot.prolificId || "");
    const cut = Math.ceil(id.length / 2);
    return {
        clear: name + " is a real participant, prolific ID: " + id.slice(0, cut),
        blurred: id.slice(cut)
    };
}

function trialLimitText() {
    const seconds = StimulusSettings.trialTimeoutMs / 1000;
    const shown = Math.round(seconds * 10) / 10;
    const label = Number.isInteger(shown) ? String(shown) : shown.toFixed(1);
    return label + " " + (shown === 1 ? "second" : "seconds");
}

function generalInstructionParagraphs() {
    const fixed = StimulusSettings.helperReward;
    const pointWord = fixed === 1 ? "point" : "points";
    const dayCount = StimulusSettings.blocks.length;
    const dayWords = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
    const dayPhrase = (dayWords[dayCount - 1] || String(dayCount)) + " harvesting " + (dayCount === 1 ? "day" : "days");
    return [
        "This is a harvest task, and your goal is to harvest apples together with a partner. During a day you receive offers to pick different trees. Each offer has a reward, which is what the picker earns for that harvest. There is a limited time to pick the apples, and the picker earns the reward only when all of them are picked before the time runs out.",
        "The two of you take different roles. The picker decides which offers to accept, climbs a ladder, and picks the apples. The helper does not choose the trees, and holds the branch down when the apples are high up. The helper earns a fixed " + fixed + " " + pointWord + " for each harvest. At the end of the experiment, your bonus is " + bonusRateText() + ".",
        "You will practice both roles with a computer first, and the points from that practice are added to your total. Afterwards you are matched with a partner for " + dayPhrase + ". At the start of each day, one of you is selected to be the picker and the other the helper."
    ];
}

function pickerPracticeParagraphs() {
    const rejection = rejectCostSentence();
    const choice = rejection
        ? "On a harvesting day you can accept or reject each offer. " + rejection
        : "On a harvesting day you can accept or reject each offer. Rejecting is free, and that tree is not harvested.";
    return [
        "We will first practice what you do as the picker. You decide which offers to accept. You then climb the ladder and pick the apples. The reward on the offer is what you earn if you finish in time.",
        "The pictures below are what an offer can show. " + choice
    ];
}

function helperPracticeParagraphs() {
    const fixed = StimulusSettings.helperReward;
    const pointWord = fixed === 1 ? "point" : "points";
    const reach = "You move the ladder on the right, climb it, and press S to lower the branch. Your partner climbs the ladder on the left and picks the apples after the branch is down.";
    return [
        "Next we will practice the helper. You do not choose the offers. Your partner decides, and you do not see the details. " + reach + " You earn a fixed " + fixed + " " + pointWord + " for each harvest. On a windy harvest, your partner climbs the ladder and picks the apples."
    ];
}

function blockRolePaySentence(helping, partnerName) {
    const fixed = StimulusSettings.helperReward;
    const pointWord = fixed === 1 ? "point" : "points";
    const partner = partnerName || "Your partner";
    if (helping) {
        return "You earn a fixed " + fixed + " " + pointWord + " for helping on each harvest. " + partner + " earns points based on the offers they accept.";
    }
    return "You earn points based on the offered amounts, when the apples are picked in time. " + partner + " earns a fixed " + fixed + " " + pointWord + " for helping.";
}

function overviewPartnerLegendText(partnerIcon) {
    if (partnerIcon) return partnerIconText(null);
    return windIconText(null);
}

// Partner-icon wording follows which cooperation trials this experiment schedules.
function partnerIconText(name) {
    const named = name || "your partner";
    const leading = name ? name.charAt(0).toUpperCase() + name.slice(1) : "Your partner";
    const possessive = name ? name + "'s" : "your partner's";
    const schedule = cooperationSchedule();
    if (schedule.required && schedule.optional) {
        return leading + " will help by pulling down the branch. Some branches cannot be reached without " + possessive + " help.";
    }
    if (schedule.required) {
        return "You can reach the apples only after " + named + " has lowered the branch.";
    }
    if (schedule.optional) {
        return leading + " helps on this harvest, but you can pick the apples yourself as well.";
    }
    return leading + " will take part in this harvest.";
}

function windIconText(name) {
    const helper = name || "your partner";
    return "A strong wind is blowing, so " + helper + " can't help. You can still pick the apples yourself.";
}

function cooperationSchedule() {
    const names = scheduledPickerConditions();
    return {
        required: names.indexOf("cooperation-required") !== -1,
        optional: names.indexOf("cooperation-optional") !== -1
    };
}

// Picker days and picker practice. Helper days are left out, because their
// apple height is chosen from this list.
function scheduledPickerConditions() {
    const seen = [];
    const add = (name) => {
        if (!name || seen.indexOf(name) !== -1) return;
        if (isSupportCondition(name) || isStandTrial(name)) return;
        seen.push(name);
    };
    (StimulusSettings.blocks || []).forEach((block) => {
        if (!block || block.blockType === "support" || isSupportBlock(block)) return;
        const listed = block.socialConditions;
        if (listed && listed.length) {
            listed.forEach(add);
            return;
        }
        Object.keys(StimulusSettings.conditions).forEach((name) => {
            const condition = conditionOf(name);
            if (condition && !condition.role && !condition.stand) add(name);
        });
    });
    const sections = (StimulusSettings.practiceBlock && StimulusSettings.practiceBlock.sections) || [];
    sections.forEach((part) => {
        if (!part || part.kind === "helper") return;
        (part.trials || []).forEach((spec) => add(spec && spec.socialCondition));
    });
    return seen;
}

// Middle apples mirror cooperation-optional. High apples mirror cooperation-required.
function helperSocialConditions() {
    const schedule = cooperationSchedule();
    const names = [];
    if (schedule.optional) names.push("support_middle");
    if (schedule.required) names.push("support_high");
    return names;
}

function bonusRateText() {
    const rate = GenParam.bonusExchange;
    return bonusMoneyText(rate.dollars) + " per " + rate.points + " earned points";
}

function bonusMoneyText(amount, currency) {
    const code = currency || "USD";
    return Number(amount).toLocaleString(code === "GBP" ? "en-GB" : "en-US", {
        style: "currency",
        currency: code
    });
}

function rewardLegendText(points) {
    return "This task offers a reward of " + points + " points.";
}

function appleLegendText(row) {
    if (row === "upper") {
        return "The apples are up high. You can pick them only after the branch has been lowered.";
    }
    if (row === "lower") {
        return "These apples are low on the tree. Your partner climbs up and picks them.";
    }
    return "These apples are in the middle of the tree. You can pick them once you have climbed the ladder.";
}

function dayClockBubbleText() {
    return "Accepted harvests take time. Each accepted offer moves the day forward, whether the apples are picked in time or the clock runs out.";
}

// 0 when rejection is free (false, 0, or anything that is not a positive number).
function rejectionCostAmount() {
    const cost = StimulusSettings.cost_of_rejection;
    if (cost === false || cost == null || cost === "") return 0;
    const amount = Number(cost);
    if (!isFinite(amount) || amount <= 0) return 0;
    return amount;
}

function rejectCostSentence() {
    const cost = rejectionCostAmount();
    if (!cost) return "";
    const word = cost === 1 ? "point" : "points";
    return "Rejecting an offer costs " + cost + " " + word + ".";
}

function offerBubbleText(partnerName, trial) {
    if (isSupportCondition(trial.socialCondition)) {
        const high = conditionOf(trial.socialCondition).apples === "upper_apple";
        return {
            intro: "This is a helping offer. You lower the branch, and " + partnerName + " picks the apples.",
            reward: "This medal is the reward for this harvest. Those points are added to your total.",
            apples: high
                ? "The apples are up high. " + partnerName + " picks them after you lower the branch."
                : "The apples are in the middle of the tree. " + partnerName + " climbs up and picks them.",
            partner: "You take the ladder on the right. " + partnerName + " takes the ladder on the left and picks the apples.",
            reject: rejectionCostCaption()
        };
    }
    const upper = trial.socialCondition === "cooperation-required";
    const helping = trial.socialCondition !== "alone";
    return {
        intro: "This is the offer screen. Accept or reject.",
        reward: "This medal is the reward for finishing the harvest in time. Those points are added to your total.",
        apples: upper
            ? "The apples are up high. You can climb the ladder right away, and pick them once " + partnerName + " has lowered the branch."
            : "The apples are in the middle of the tree. You can pick them once you have climbed the ladder.",
        partner: helping
            ? partnerIconText(partnerName)
            : windIconText(partnerName),
        reject: rejectionCostCaption()
    };
}

function rejectionCostCaption() {
    const cost = rejectCostSentence();
    return cost ? cost + " That cost is taken off your total." : "";
}

function practiceBubbleText(trial) {
    if (trial && isStandTrial(trial.socialCondition)) {
        return {
            difference: "A strong wind is blowing. The computer climbs the ladder and picks the apples. You earn the fixed points for this harvest."
        };
    }
    if (trial && isSupportCondition(trial.socialCondition)) {
        return {
            time: "Let's practice helping. This circle shows the time you have to lower the branch. Climb the ladder on the right, then press S.",
            reward: "This medal is the reward for this harvest. Those points are added to your total.",
            total: "This is the total points you have earned during the experiment.",
            partner: "You are helping the computer. You climb the ladder on the right and press S to lower the branch. The computer climbs the ladder on the left and picks the apples after the branch is down.",
            ladder: "Walk to the ladder on the right with A and D, then hold space to drag it to the tree. You climb it automatically, and the rope attaches on its own.",
            branch: "",
            pull: "Press S to lower the branch. It comes down on its own and locks at the bottom.",
            apples: "",
            difference: trial.socialCondition === "support_high"
                ? "This time the apples are up high. You lower the branch, and the computer picks them after the branch is down."
                : "This time the apples are in the middle of the tree. You lower the branch, and the computer picks them after the branch is down."
        };
    }
    return {
        time: "Let's practice. This circle shows the time you have left. If it runs out before you finish, you do not earn the reward.",
        reward: "This medal is the reward for picking all the apples in time. Those points are added to your total.",
        total: "This is the total points you have earned during the experiment.",
        partner: "This is the computer. A strong wind is blowing, so the computer can't help. You can still climb the ladder and pick the apples yourself.",
        ladder: "First, walk to your ladder with A and D, then hold space to drag it over to the tree. You climb it automatically.",
        apples: "Then click each apple to pick it.",
        difference: practiceDifferenceText(trial)
    };
}

function practiceListsCondition(name) {
    const sections = (StimulusSettings.practiceBlock && StimulusSettings.practiceBlock.sections) || [];
    for (let s = 0; s < sections.length; s++) {
        const trials = practiceSectionTrials(sections[s]);
        for (let i = 0; i < trials.length; i++) {
            if (trials[i] && trials[i].socialCondition === name) return true;
        }
    }
    return false;
}

// True when a scheduled day or a practice trial uses this condition.
function designIncludesCondition(name) {
    const blocks = StimulusSettings.blocks || [];
    for (let i = 0; i < blocks.length; i++) {
        if (blockSocialConditions(blocks[i]).indexOf(name) !== -1) return true;
    }
    return practiceListsCondition(name);
}

// Helper practice follows the picker cooperation types, plus a wind trial when
// the picker role includes an alone trial.
function practiceSectionTrials(part) {
    const trials = (part && part.trials) || [];
    if (!part || part.kind !== "helper") return trials;
    const schedule = cooperationSchedule();
    const kept = [];
    if (schedule.required) {
        kept.push({ socialCondition: "support_high", guide: "support" });
    }
    if (schedule.optional) {
        kept.push({ socialCondition: "support_middle", guide: schedule.required ? "brief" : "support" });
    }
    if (scheduledPickerConditions().indexOf("alone") !== -1) {
        kept.push({ socialCondition: "wind_stand", guide: "wind" });
    }
    return kept;
}

function practiceDifferenceText(trial) {
    const condition = trial && trial.socialCondition;
    if (condition === "cooperation-required") {
        return "This time the apples are up high. You climb the ladder right away. You can pick them only after the computer has lowered the branch.";
    }
    if (condition === "cooperation-optional") {
        return "This time the apples are in the middle of the tree. The computer helps by pulling a branch down, but you can pick the apples yourself once you have climbed the ladder.";
    }
    if (condition === "alone") {
        return "This time a strong wind is blowing, so the computer can't help. You can still climb the ladder and pick the apples yourself.";
    }
    return "";
}

function conditionOf(name) {
    return StimulusSettings.conditions[name] || null;
}

function isSupportCondition(name) {
    const condition = conditionOf(name);
    return !!(condition && condition.role === "support");
}

function isWindyCondition(name) {
    const condition = conditionOf(name);
    return !!(condition && condition.wind);
}

function isStandTrial(name) {
    const condition = conditionOf(name);
    return !!(condition && condition.stand);
}

function earnsFixedHelperReward(trial) {
    if (!trial) return false;
    const name = trial.socialCondition;
    return isSupportCondition(name) || isStandTrial(name);
}

// Helping trials, including a stand-still wind trial, pay a fixed amount.
// Picker trials pay the offered magnitude.
function payoutAmount(trial) {
    if (earnsFixedHelperReward(trial)) {
        const amount = Number(StimulusSettings.helperReward);
        if (isFinite(amount)) return amount;
    }
    return trial ? trial.rewardAmount : 0;
}

// Apple rows on the picker-practice legend, from the picker days that are scheduled.
function pickerLegendAppleRows() {
    const order = ["upper", "middle", "lower"];
    const seen = {};
    (StimulusSettings.blocks || []).forEach((block) => {
        if (isSupportBlock(block)) return;
        blockSocialConditions(block).forEach((name) => {
            const condition = conditionOf(name);
            if (!condition || !condition.apples) return;
            seen[condition.apples.replace("_apple", "")] = true;
        });
    });
    const rows = order.filter((row) => seen[row]);
    return rows.length ? rows : ["middle"];
}

function blockSocialConditions(block) {
    if (block && block.blockType === "support") return helperSocialConditions();
    if (block && Array.isArray(block.socialConditions) && block.socialConditions.length) {
        return block.socialConditions;
    }
    return Object.keys(StimulusSettings.conditions).filter((name) => {
        const condition = conditionOf(name);
        return condition && !condition.role && !condition.stand;
    });
}

function isSupportBlock(block) {
    if (block && block.blockType === "support") return true;
    if (block && block.blockType === "picker") return false;
    const names = blockSocialConditions(block);
    return names.length > 0 && names.every((name) => isSupportCondition(name));
}

function partnerAcceptsOffer(trial) {
    const cutoff = Number(StimulusSettings.supportPartnerAcceptAtOrAbove);
    if (!isFinite(cutoff)) return true;
    return !!(trial && trial.rewardAmount >= cutoff);
}

// One copy of the day's offer set, before it is shuffled. Each condition on that
// day gets the same reward profile.
function buildDayTrialSet(block, dayNumber) {
    const dayLabel = dayNumber ? "Day " + dayNumber : "A day";
    const levels = StimulusSettings.rewardLevels;
    const counts = block && block.rewardCounts;
    if (!counts) throw new Error(dayLabel + " is missing reward counts.");
    const conditions = blockSocialConditions(block);
    if (!conditions.length) throw new Error("No social conditions are defined.");
    conditions.forEach((name) => {
        if (!StimulusSettings.conditions[name]) throw new Error(dayLabel + " uses an unknown condition: " + name);
    });

    const profile = [];
    Object.keys(counts).forEach((name) => {
        if (!Object.prototype.hasOwnProperty.call(levels, name)) {
            throw new Error(dayLabel + " counts an unknown reward: " + name);
        }
        const count = Number(counts[name]);
        if (!isFinite(count) || count < 0 || Math.floor(count) !== count) {
            throw new Error(dayLabel + " count for " + name + " must be a whole number that is zero or above.");
        }
        for (let i = 0; i < count; i++) profile.push(levels[name]);
    });
    if (!profile.length) throw new Error(dayLabel + " reward counts produce an empty set.");

    const trials = [];
    conditions.forEach((socialCondition) => {
        profile.forEach((rewardAmount) => {
            trials.push({
                rewardAmount: rewardAmount,
                socialCondition: socialCondition
            });
        });
    });
    return trials.concat(windStandTrials(block));
}

// Stand-still wind offers use rewards the partner accepts, so they are played.
function windStandTrials(block) {
    const count = block && Number(block.windStandCount);
    if (!count || count < 0) return [];
    if (!conditionOf("wind_stand")) throw new Error("The wind_stand condition is missing.");
    const cutoff = Number(StimulusSettings.supportPartnerAcceptAtOrAbove);
    const amounts = Object.keys(StimulusSettings.rewardLevels)
        .map((name) => StimulusSettings.rewardLevels[name])
        .filter((amount) => !(cutoff > 0) || amount >= cutoff)
        .sort((a, b) => a - b);
    if (!amounts.length) throw new Error("No reward is high enough for a wind trial.");
    const trials = [];
    for (let i = 0; i < count; i++) {
        trials.push({
            rewardAmount: amounts[i % amounts.length],
            socialCondition: "wind_stand"
        });
    }
    return trials;
}

function trialKey(trial) {
    return trial && trial.rewardAmount + "|" + trial.socialCondition;
}

function sameTrialMultiset(left, right) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
    const counts = {};
    left.forEach((trial) => {
        const key = trialKey(trial);
        counts[key] = (counts[key] || 0) + 1;
    });
    for (let i = 0; i < right.length; i++) {
        const key = trialKey(right[i]);
        if (!counts[key]) return false;
        counts[key] -= 1;
    }
    return true;
}

// Firestore rejects an array inside an array. A day's offers are one array, held
// on an object, so the block list is an array of objects. Reads also accept the
// two older shapes: a bare array, and the {values: [...]} wrapper the previous
// save added on the way into Firestore.
function dayOfferList(day) {
    if (Array.isArray(day)) return day;
    if (day && Array.isArray(day.offers)) return day.offers;
    if (day && Array.isArray(day.values)) return day.values;
    return null;
}

function packDayOffers(offers) {
    return {
        offers: (offers || []).map((trial) => ({
            rewardAmount: trial.rewardAmount,
            socialCondition: trial.socialCondition
        }))
    };
}

function trialOrderIsPacked(order) {
    return Array.isArray(order) && order.length > 0 && order.every((day) => {
        return !!day && !Array.isArray(day) && Array.isArray(day.offers);
    });
}

// True when the saved order is one shuffled copy of each day's current set.
function trialOrderMatchesSettings(order) {
    const blocks = StimulusSettings.blocks;
    if (!Array.isArray(order) || order.length !== blocks.length) return false;
    return blocks.every((block, index) => sameTrialMultiset(dayOfferList(order[index]), buildDayTrialSet(block, index + 1)));
}
