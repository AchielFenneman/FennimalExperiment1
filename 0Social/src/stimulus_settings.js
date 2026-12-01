// Editable experiment design. One block is one day. The day ends when enough harvests
// have been accepted. Each day has a fixed offer set, shuffled at the start of the experiment.

const StimulusSettings = {
    // Firestore collection for attempt documents. Claims live in {code}_claims.
    experimentCode: "social_dm",
    // Harvest clock, counted from when the trial opens. The partner's opening
    // sequence is separate and does not change with this.
    trialTimeoutMs: 9500,
    // Waiting screen before an offer is presented.
    daySearchText: "Searching for trees with ripe apples",

    // Medal values. The legend lists these, and each day's reward counts refer to these names.
    rewardLevels: {
        lowest: 4,
        low: 6,
        medium: 8,
        high: 10,
        highest: 15
    },

    // One entry per day. The first day is helping: the partner accepts or rejects,
    // and the offer details stay hidden. The next two days are harvest days, where
    // the participant sees the offer and decides. Practice is separate and is not a day.
    // dayLength is how many accepted trials fill the sun's path.
    // rewardCounts is how often each reward appears for every social condition on that day.
    // A day with socialConditions uses that list. A harvest day uses alone,
    // cooperation-required, and cooperation-optional.
    // A rejected offer spends a place in the set and does not fill the day. When the
    // set runs out first, it is shuffled again and presented from the start.
    // Helping day: one of each magnitude for support_low and support_high, so 10 offers.
    // Harvest day: one of each magnitude for each of the three conditions, so 15 offers.
    blocks: [
        {
            blockType: "support",
            dayLength: 10,
            socialConditions: ["support_low", "support_high"],
            rewardCounts: { lowest: 1, low: 1, medium: 1, high: 1, highest: 1 }
        },
        { blockType: "picker", dayLength: 15, rewardCounts: { lowest: 1, low: 1, medium: 1, high: 1, highest: 1 } },
        { blockType: "picker", dayLength: 15, rewardCounts: { lowest: 1, low: 1, medium: 1, high: 1, highest: 1 } }
    ],

    // Five practice trials before the days, played with the COMPUTER stand-in.
    // A success adds its reward. The first trial keeps every instruction box.
    // The first helping trial teaches the branch. The last trial only points out the lower apples.
    practiceBlock: {
        enabled: true,
        rewardAmount: 10,
        trials: [
            { socialCondition: "alone", guide: "full" },
            { socialCondition: "cooperation-required", guide: "brief" },
            { socialCondition: "cooperation-optional", guide: "brief" },
            { socialCondition: "support_high", guide: "support" },
            { socialCondition: "support_low", guide: "brief" }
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
    // 4 and 6 are rejected. 8, 10, and 15 are accepted.
    supportPartnerAcceptAtOrAbove: 8,

    // Stand-in shown on the partner screen for pilots. Swap in a live id later.
    partnerPilot: {
        prolificId: "64b7e2a19c0f4d583a6e91c0"
    },

    // Points taken off the total when an offer is rejected. The instructions and the
    // first-offer caption mention it only when a cost is set.
    // false or 0: rejection is free. A positive number is the cost in points.
    cost_of_rejection: false,

    conditions: {
        alone: { apples: "middle_apple", swatch: "#e23b3b" },
        "cooperation-required": { apples: "upper_apple", swatch: "#2f6fed" },
        "cooperation-optional": { apples: "middle_apple", swatch: "#2f9e4f" },
        // Helping trials. The player lowers the branch. The partner picks.
        support_low: { apples: "lower_apple", swatch: "#e07a2f", role: "support" },
        support_high: { apples: "upper_apple", swatch: "#6b4fd8", role: "support" }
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

function overviewInstructionParagraphs() {
    return [
        "You earn points by harvesting apples. Your bonus is " + bonusRateText() + ".",
        "You will practice with a computer first, so you can learn the task. After the practice, you are matched with a partner for the rest of the experiment.",
        "An offer shows a reward, where the apples are, and whether Partner takes part. Sometimes you pick the apples. Sometimes you lower a branch so they can be picked. Each trial lasts " + trialLimitText() + "."
    ];
}

function overviewPartnerLegendText(helping) {
    if (helping) return "Partner takes part in this harvest.";
    return "A strong wind is blowing. Partner can't help, and you wait a short while for the wind to die down.";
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

function blockInstructionParagraphs(block, partner, blockIndex, blockCount) {
    const pronoun = partner.gender === "female" ? "she" : "he";
    const day = "This is day " + (blockIndex + 1) + " of " + blockCount + ".";
    const limit = trialLimitText();
    if (isSupportBlock(block)) {
        return [
            day + " Your goal is still to earn as many points as possible. You earn a bonus of " + bonusRateText() + ".",
            "You will not see the details of an offer. A question mark stands in for the reward, the apples, and who would be picking. " + partner.name + " accepts or rejects.",
            "When " + partner.name + " accepts, you have " + limit + " to lower the branch. Drag the ladder on the right to the tree, climb it, click the branch, climb down, and hold S. " + partner.name + " then picks the apples. If the branch is not down in time, you earn nothing. Once it is down, " + pronoun + " can finish picking even if that runs past the clock."
        ];
    }
    const cost = rejectCostSentence();
    return [
        day + " The points you collect determine your bonus. You earn " + bonusRateText() + ".",
        "Before you accept or reject, you will see the reward, where the apples are, and whether " + partner.name + " takes part." + (cost ? " " + cost : ""),
        "Each harvest has to be completed in " + limit + ". Drag the ladder and pick the apples before the time runs out. If you take longer, you earn nothing. " + partner.name + " helps when " + pronoun + " is available."
    ];
}

function rewardLegendText(points) {
    return "This task offers a reward of " + points + " points.";
}

function appleLegendText(row) {
    if (row === "upper") {
        return "The apples are up high. A branch has to come down before they can be picked.";
    }
    if (row === "lower") {
        return "These apples are low on the tree. Your partner picks them after you lower the branch.";
    }
    return "These apples are in the middle of the tree, you can reach them by climbing on the ladder.";
}

function partnerLegendText(name, helping) {
    if (helping) return name + " will participate in this harvest.";
    return "There's a strong wind blowing. " + name + " can't help you pick the apples, and you have to wait a short while to let the wind die down.";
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
        const high = trial.socialCondition === "support_high";
        return {
            intro: "This is a helping offer. You lower the branch, and " + partnerName + " picks the apples.",
            reward: "This medal is the reward if you lower the branch in time. Those points are added to your total.",
            apples: high
                ? "The apples are up high. " + partnerName + " will climb up and pick them after you lower the branch."
                : "The apples are low on the tree. " + partnerName + " will pick them after you lower the branch.",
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
            ? "The apples are up high. " + partnerName + " will pull a branch down so you can reach them."
            : "The apples are in the middle of the tree. You can reach them by climbing the ladder.",
        partner: helping
            ? partnerName + " will take part in this harvest."
            : "A strong wind is blowing, so " + partnerName + " can't help you. You have to wait a short while for the wind to die down.",
        reject: rejectionCostCaption()
    };
}

function rejectionCostCaption() {
    const cost = rejectCostSentence();
    return cost ? cost + " That cost is taken off your total." : "";
}

function practiceBubbleText(trial) {
    if (trial && isSupportCondition(trial.socialCondition)) {
        return {
            time: "Let's practice helping. This circle shows the time you have to lower the branch. Once the branch is down, the computer picks the apples and you earn the reward, even if that takes a little longer.",
            reward: "This medal is the reward for lowering the branch in time. Those points are added to your total.",
            total: "This is the total points you have earned during the experiment.",
            partner: "You are helping the computer. You take the ladder on the right and lower the branch. The computer takes the ladder on the left and picks the apples.",
            ladder: "Walk to the ladder on the right with A and D, then hold space to drag it to the tree. You climb it automatically.",
            branch: "Click the highlighted branch.",
            pull: "Hold S to lower the branch. Let go to pause. It locks when it is all the way down.",
            apples: "",
            difference: trial.socialCondition === "support_low"
                ? "This time the apples are low on the tree. You still lower the branch, and the computer picks them."
                : "This time the apples are up high. You lower the branch, and the computer picks them."
        };
    }
    return {
        time: "Let's practice. This circle shows the time you have left. If it runs out before you finish, you do not earn the reward.",
        reward: "This medal is the reward for picking all the apples in time. Those points are added to your total.",
        total: "This is the total points you have earned during the experiment.",
        partner: "This is the computer. A strong wind is blowing, so the computer can't help you. Wait for the wind to die down, then pick the apples in the middle of the tree.",
        ladder: "First, walk to your ladder with A and D, then hold space to drag it over to the tree.",
        apples: "Then click each apple to pick it.",
        difference: practiceDifferenceText(trial)
    };
}

function practiceDifferenceText(trial) {
    const condition = trial && trial.socialCondition;
    if (condition === "cooperation-required") {
        return "This time the apples are up high. The computer will pull a branch down so you can reach them.";
    }
    if (condition === "cooperation-optional") {
        return "This time the apples are in the middle of the tree. You can reach them by climbing the ladder. The computer will still take part in this harvest.";
    }
    if (condition === "alone") {
        return "This time a strong wind is blowing, so the computer can't help you. Wait for the wind to die down, then pick the apples in the middle of the tree.";
    }
    return "";
}

function isSupportCondition(name) {
    const condition = StimulusSettings.conditions[name];
    return !!(condition && condition.role === "support");
}

function blockSocialConditions(block) {
    if (block && Array.isArray(block.socialConditions) && block.socialConditions.length) {
        return block.socialConditions;
    }
    return Object.keys(StimulusSettings.conditions).filter((name) => !isSupportCondition(name));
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
