# One row per participant for the exp1 retro pilot.
# Reads the CSVs written by extract_exp1_retro_pilot.R.
#
# Running this script overwrites:
#   output/ParticipantSummary.csv
#   tables/VariableSummary.csv
#
# Columns, in the order they are used:
#   subject_id, condition_label, age, gender, colorblind
#   total_duration_s, belief_stars_earned, memory_stars_earned, total_stars, bonus_usd
#   belief question, partner-knowledge question, reality question
#   two placement questions and three favorite-toy questions
#   n_check_errors
#   n_idle_events, idle_time_s, n_window_out_events, window_out_time_s
#
# bonus_usd is total_stars times BONUS_PER_STAR_USD.
# Response times are milliseconds from when the choices could be selected.
# Memory outcomes are correct, incorrect, or dont_remember.
# n_check_errors counts misses on all five feature-match trials: the shape
#   practice, the color practice, and the three fillers between questions.
# A window-out event with no start and no duration is an empty placeholder
# and is not counted. If the session total is missing but the events have
# durations, window_out_time_s is the sum of those durations.
# VariableSummary.csv has one row per column of ParticipantSummary.
# Numeric columns report mean, sample sd, median, minimum, and maximum.
# Other columns report how many participants have each value. A column with
# more than 12 distinct values, such as subject_id, lists the count only.

### Settings ----

PILOT_DIR = "c:/Users/Achiel/Dropbox/Programming/Scannimals v6/mentalizing/exp1_retro_pilot"
OUTPUT_DIR = file.path(PILOT_DIR, "output")
TABLES_DIR = file.path(PILOT_DIR, "tables")
SUMMARY_CSV = file.path(OUTPUT_DIR, "ParticipantSummary.csv")
VARIABLE_SUMMARY_CSV = file.path(TABLES_DIR, "VariableSummary.csv")
BONUS_PER_STAR_USD = 0.10

SHAPE_QUESTION_IDS = c(
  "practice_shape",
  "distractor_before_belief_X_b1",
  "distractor_before_partner_knowledge"
)
COLOR_QUESTION_IDS = c(
  "practice_color",
  "distractor_before_belief_X_reality"
)

### Supporting functions ----

new_row = function(...) {
  data.frame(..., stringsAsFactors = FALSE, check.names = FALSE)
}

bind_rows = function(rows) {
  if (length(rows) == 0) stop("Cannot bind an empty set of rows.")
  do.call(rbind, rows)
}

read_pilot_csv = function(path) {
  if (!file.exists(path)) {
    stop("Missing ", path, ". Run extract_exp1_retro_pilot.R first.")
  }
  read.csv(path, stringsAsFactors = FALSE)
}

is_true = function(x) {
  if (is.logical(x)) return(x)
  result = rep(NA, length(x))
  result[x == "TRUE"] = TRUE
  result[x == "FALSE"] = FALSE
  result
}

require_rows = function(Table, subject_id, expected_n, label) {
  if (nrow(Table) != expected_n) {
    stop("Session ", subject_id, " has ", nrow(Table), " rows for ", label, ".")
  }
  Table
}

# Shape and color matches are the practice trials and the fillers between questions.
count_feature_match_errors = function(Trials, subject_id, question_ids, match_rule) {
  rows = Trials[Trials$subject_id == subject_id & Trials$question_id %in% question_ids, ]
  rows = require_rows(rows, subject_id, length(question_ids), match_rule)
  if (any(rows$match_rule != match_rule)) {
    stop("Session ", subject_id, " has a ", match_rule, " question recorded under another rule.")
  }
  correct = is_true(rows$correct)
  if (anyNA(correct)) stop("Session ", subject_id, " has an unscored ", match_rule, " trial.")
  sum(!correct)
}

memory_outcome = function(answer, subject_id) {
  correct = is_true(answer$correct)
  if (length(correct) != 1 || is.na(correct)) {
    stop("Session ", subject_id, " has an unscored memory question.")
  }
  if (correct) return("correct")
  if (identical(answer$selected_role, "dont_remember")) return("dont_remember")
  "incorrect"
}

# A toy or Fennimal choice is stored on its own column. "I don't remember"
# is stored only as the selected id.
shown_choice = function(choice, selected) {
  if (!is.na(choice) && nzchar(as.character(choice))) return(as.character(choice))
  as.character(selected)
}

summarize_attention = function(Events, subject_id, idle_time_s, window_out_time_s) {
  idle = Events[Events$subject_id == subject_id & Events$event_type == "idle", ]
  window = Events[Events$subject_id == subject_id & Events$event_type == "window_out", ]
  idle_from_events = if (nrow(idle) == 0) 0 else sum(idle$duration_s)
  if (is.na(idle_time_s) || idle_from_events != idle_time_s) {
    stop("Session ", subject_id, " idle time does not match its idle events.")
  }

  known = window$duration_s[!is.na(window$duration_s)]
  known_time = if (length(known) == 0) 0 else sum(known)
  if (!is.na(window_out_time_s) && known_time != window_out_time_s) {
    stop("Session ", subject_id, " window-out time does not match its events.")
  }

  resolved_window_time = window_out_time_s
  if (is.na(window_out_time_s)) {
    resolved_window_time = if (length(known) == 0) NA_real_ else known_time
  }

  list(
    n_idle_events = nrow(idle),
    idle_time_s = idle_time_s,
    n_window_out_events = length(known),
    window_out_time_s = resolved_window_time
  )
}

compile_participant_summary = function(Participants, BeliefTrials, MemoryAnswers, AttentionEvents) {
  if (anyDuplicated(Participants$subject_id)) stop("Participants has a duplicate subject_id.")
  if (!setequal(Participants$subject_id, unique(BeliefTrials$subject_id))) {
    stop("BeliefTrials does not cover the same participants as Participants.")
  }
  if (!setequal(Participants$subject_id, unique(MemoryAnswers$subject_id))) {
    stop("MemoryAnswers does not cover the same participants as Participants.")
  }

  rows = list()
  for (i in seq_len(nrow(Participants))) {
    participant = Participants[i, ]
    subject_id = participant$subject_id
    trials = BeliefTrials[BeliefTrials$subject_id == subject_id, ]
    memory = MemoryAnswers[MemoryAnswers$subject_id == subject_id, ]

    belief = require_rows(trials[trials$trial_kind == "belief", ], subject_id, 1, "belief")
    knowledge = require_rows(trials[trials$trial_kind == "partner_knowledge", ], subject_id, 1, "partner knowledge")
    reality = require_rows(trials[trials$trial_kind == "reality", ], subject_id, 1, "reality")
    require_rows(memory, subject_id, 5, "memory")

    if (abs(participant$belief_stars_earned + participant$memory_stars_earned - participant$total_stars) > 1e-6) {
      stop("Session ", subject_id, " block stars do not add up to total_stars.")
    }

    placement_first = require_rows(memory[memory$question_id == "placement_first", ], subject_id, 1, "placement_first")
    placement_second = require_rows(memory[memory$question_id == "placement_second", ], subject_id, 1, "placement_second")
    favorite_a = require_rows(memory[memory$question_id == "favorite_toy_A", ], subject_id, 1, "favorite_toy_A")
    favorite_b = require_rows(memory[memory$question_id == "favorite_toy_B", ], subject_id, 1, "favorite_toy_B")
    favorite_c = require_rows(memory[memory$question_id == "favorite_toy_C", ], subject_id, 1, "favorite_toy_C")
    attention = summarize_attention(
      AttentionEvents,
      subject_id,
      participant$total_time_idle_s,
      participant$total_time_window_out_s
    )
    n_check_errors = count_feature_match_errors(trials, subject_id, SHAPE_QUESTION_IDS, "shape") +
      count_feature_match_errors(trials, subject_id, COLOR_QUESTION_IDS, "color")

    rows[[length(rows) + 1]] = new_row(
      subject_id = subject_id,
      condition_label = participant$condition_label,
      age = participant$age,
      gender = participant$gender,
      colorblind = participant$colorblind,
      total_duration_s = participant$total_duration_s,
      belief_stars_earned = participant$belief_stars_earned,
      memory_stars_earned = participant$memory_stars_earned,
      total_stars = participant$total_stars,
      bonus_usd = participant$total_stars * BONUS_PER_STAR_USD,
      belief_response_class = belief$belief_response_class,
      belief_selected_code = belief$selected_content_code,
      belief_rt_ms = belief$reaction_time_ms,
      partner_knowledge_response = knowledge$selected,
      partner_knowledge_correct = is_true(knowledge$correct),
      partner_knowledge_rt_ms = knowledge$reaction_time_ms,
      reality_selected_code = reality$selected_content_code,
      reality_correct = is_true(reality$correct),
      reality_rt_ms = reality$reaction_time_ms,
      placement_first_outcome = memory_outcome(placement_first, subject_id),
      placement_first_selected = shown_choice(placement_first$selected_fennimal, placement_first$selected),
      placement_first_rt_ms = placement_first$response_ms,
      placement_second_outcome = memory_outcome(placement_second, subject_id),
      placement_second_selected = shown_choice(placement_second$selected_fennimal, placement_second$selected),
      placement_second_rt_ms = placement_second$response_ms,
      favorite_toy_A_outcome = memory_outcome(favorite_a, subject_id),
      favorite_toy_A_selected = shown_choice(favorite_a$selected_toy_code, favorite_a$selected),
      favorite_toy_A_rt_ms = favorite_a$response_ms,
      favorite_toy_B_outcome = memory_outcome(favorite_b, subject_id),
      favorite_toy_B_selected = shown_choice(favorite_b$selected_toy_code, favorite_b$selected),
      favorite_toy_B_rt_ms = favorite_b$response_ms,
      favorite_toy_C_outcome = memory_outcome(favorite_c, subject_id),
      favorite_toy_C_selected = shown_choice(favorite_c$selected_toy_code, favorite_c$selected),
      favorite_toy_C_rt_ms = favorite_c$response_ms,
      n_check_errors = n_check_errors,
      n_idle_events = attention$n_idle_events,
      idle_time_s = attention$idle_time_s,
      n_window_out_events = attention$n_window_out_events,
      window_out_time_s = attention$window_out_time_s
    )
  }

  bind_rows(rows)
}

frequency_values = function(x) {
  observed = x[!is.na(x)]
  if (length(observed) == 0) return(NA_character_)
  if (length(unique(observed)) > 12) return(NA_character_)
  counts = table(observed)
  counts = counts[order(-as.integer(counts), names(counts))]
  paste(paste0(names(counts), " = ", as.integer(counts)), collapse = "; ")
}

summarize_participant_variables = function(ParticipantSummary) {
  rows = list()
  for (variable in names(ParticipantSummary)) {
    x = ParticipantSummary[[variable]]
    observed = x[!is.na(x)]
    numeric_value = is.numeric(x)
    rows[[length(rows) + 1]] = new_row(
      variable = variable,
      n = length(x),
      n_missing = sum(is.na(x)),
      n_unique = length(unique(observed)),
      mean = if (numeric_value && length(observed) > 0) mean(observed) else NA_real_,
      sd = if (numeric_value && length(observed) > 1) stats::sd(observed) else NA_real_,
      median = if (numeric_value && length(observed) > 0) median(observed) else NA_real_,
      minimum = if (numeric_value && length(observed) > 0) min(observed) else NA_real_,
      maximum = if (numeric_value && length(observed) > 0) max(observed) else NA_real_,
      values = if (numeric_value) NA_character_ else frequency_values(x)
    )
  }
  result = bind_rows(rows)
  if (nrow(result) != ncol(ParticipantSummary)) {
    stop("Variable summary does not have one row per participant-summary column.")
  }
  result
}

### Main analysis ----

Participants = read_pilot_csv(file.path(OUTPUT_DIR, "Participants.csv"))
BeliefTrials = read_pilot_csv(file.path(OUTPUT_DIR, "BeliefTrials.csv"))
MemoryAnswers = read_pilot_csv(file.path(OUTPUT_DIR, "MemoryAnswers.csv"))
AttentionEvents = read_pilot_csv(file.path(OUTPUT_DIR, "AttentionEvents.csv"))

ParticipantSummary = compile_participant_summary(
  Participants, BeliefTrials, MemoryAnswers, AttentionEvents
)

VariableSummary = summarize_participant_variables(ParticipantSummary)

dir.create(TABLES_DIR, recursive = TRUE, showWarnings = FALSE)
write.csv(ParticipantSummary, SUMMARY_CSV, row.names = FALSE, fileEncoding = "UTF-8")
write.csv(VariableSummary, VARIABLE_SUMMARY_CSV, row.names = FALSE, fileEncoding = "UTF-8")
cat("ParticipantSummary.csv ", nrow(ParticipantSummary), " rows\n", sep = "")
cat("VariableSummary.csv ", nrow(VariableSummary), " variables\n", sep = "")
cat("\nBelief responses:\n")
print(table(ParticipantSummary$condition_label, ParticipantSummary$belief_response_class))
cat("\nFeature-match errors (out of 5):\n")
print(table(ParticipantSummary$n_check_errors))
