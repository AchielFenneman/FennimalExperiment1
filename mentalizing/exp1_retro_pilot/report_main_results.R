# Main results for the exp1 retro pilot.
# Reads output/ParticipantSummary.csv.
#
# Running this script overwrites the tables and SVG figures listed below.
# It does not modify the participant summary.
#
# tables/AnalysisSamples.csv
#   one row per sample per condition
# tables/BeliefResponseByCondition.csv
#   counts and proportions for the three belief responses
# tables/BeliefResponseTests.csv
#   Fisher's exact test of condition by belief response
# tables/BeliefResponseTimeByCondition.csv
#   mean and median belief-trial response time, in milliseconds
# tables/BeliefResponseTimeTests.csv
#   Kruskal-Wallis test of response time across decision types, within condition
# tables/BeliefResponseTimePairs.csv
#   Holm-adjusted Wilcoxon tests between decision types, within condition
# tables/OtherBeliefTrialsByCondition.csv
#   partner knowledge and reality, counts and proportions
# tables/OtherBeliefTrialTests.csv
#   Fisher's exact tests for those two questions
# tables/MemoryProbesByCondition.csv
#   memory-probe outcomes, counts and proportions
# tables/MemoryProbeTests.csv
#   Fisher's exact test for each memory probe
# tables/DescriptivesByCondition.csv
#   n, age, gender, experiment duration, and bonus stars
# figures/BeliefResponseByCondition.svg
# figures/BeliefResponseTimeByCondition.svg
#
# Samples:
#   full                        every participant
#   at_most_one_check_error     n_check_errors <= MAX_CHECK_ERRORS
# Belief responses are correct_inference (toy A), inference_error (toy B),
# and retrieval_error (any other choice, including the empty box).
# Partner knowledge is scored against "no". Reality "correct_reality" is toy B,
# "partner_belief" is toy A, and "other" is any remaining choice.
# Memory outcomes are correct, incorrect, and dont_remember.
# Proportions use the condition's n as the denominator.
# Fisher's exact test is used because some cells are small.
# Response-time tests keep every observation, including the long tail.
# Saved tables keep full precision. Figure labels round for display.

suppressPackageStartupMessages(library(ggplot2))

### Settings ----

PILOT_DIR = "c:/Users/Achiel/Dropbox/Programming/Scannimals v6/mentalizing/exp1_retro_pilot"
OUTPUT_DIR = file.path(PILOT_DIR, "output")
TABLES_DIR = file.path(PILOT_DIR, "tables")
FIGURES_DIR = file.path(PILOT_DIR, "figures")
SUMMARY_CSV = file.path(OUTPUT_DIR, "ParticipantSummary.csv")
RANDOM_SEED = 1
MAX_CHECK_ERRORS = 1

CONDITIONS = c("direct-direct", "indirect-direct")
RESPONSE_CLASSES = c("correct_inference", "inference_error", "retrieval_error")
PARTNER_KNOWLEDGE_RESPONSES = c("no", "yes", "dont_know")
REALITY_RESPONSES = c("correct_reality", "partner_belief", "other")
MEMORY_OUTCOMES = c("correct", "incorrect", "dont_remember")
SAMPLE_TITLES = c(
  full = "Full sample",
  at_most_one_check_error = "At most one check error"
)
CONDITION_LABELS = c(
  "direct-direct" = "Direct-direct",
  "indirect-direct" = "Indirect-direct"
)
RESPONSE_LABELS = c(
  correct_inference = "Correct inference",
  inference_error = "Inference error",
  retrieval_error = "Retrieval error"
)
# Decision type is the comparison in both figures, so both use this palette.
RESPONSE_COLORS = c(
  correct_inference = "#003F5C",
  inference_error = "#BC5090",
  retrieval_error = "#B48900"
)
PARTNER_KNOWLEDGE_QUESTIONS = c(partner_knowledge_response = "partner_knowledge")
REALITY_QUESTIONS = c(reality_response = "reality")
MEMORY_QUESTIONS = c(
  placement_first_outcome = "placement_first",
  placement_second_outcome = "placement_second",
  favorite_toy_A_outcome = "favorite_toy_A",
  favorite_toy_B_outcome = "favorite_toy_B",
  favorite_toy_C_outcome = "favorite_toy_C"
)

### Supporting functions ----

new_row = function(...) {
  data.frame(..., stringsAsFactors = FALSE, check.names = FALSE)
}

bind_rows = function(rows) {
  if (length(rows) == 0) stop("Cannot bind an empty set of rows.")
  do.call(rbind, rows)
}

read_participant_summary = function(path) {
  if (!file.exists(path)) {
    stop("Missing ", path, ". Run compile_participant_summary.R first.")
  }
  summary = read.csv(path, stringsAsFactors = FALSE)
  required = c(
    "subject_id", "condition_label", "age", "gender",
    "total_duration_s", "total_stars",
    "belief_response_class", "belief_rt_ms", "n_check_errors",
    "partner_knowledge_response", "reality_selected_code",
    names(MEMORY_QUESTIONS)
  )
  missing = required[!required %in% names(summary)]
  if (length(missing) > 0) {
    stop("Participant summary is missing: ", paste(missing, collapse = ", "), ".")
  }
  if (anyDuplicated(summary$subject_id) > 0) stop("subject_id is not unique.")
  if (anyNA(summary$n_check_errors)) stop("n_check_errors has missing values.")
  if (anyNA(summary$belief_rt_ms)) stop("belief_rt_ms has missing values.")
  if (anyNA(summary$age) || anyNA(summary$total_duration_s) || anyNA(summary$total_stars)) {
    stop("Age, duration, or bonus stars have missing values.")
  }
  if (!all(summary$condition_label %in% CONDITIONS)) stop("Unexpected condition_label.")
  if (!all(summary$belief_response_class %in% RESPONSE_CLASSES)) stop("Unexpected belief_response_class.")
  summary
}

classify_reality_response = function(selected_code) {
  if (anyNA(selected_code)) stop("reality_selected_code has missing values.")
  response = rep("other", length(selected_code))
  response[selected_code == "B"] = "correct_reality"
  response[selected_code == "A"] = "partner_belief"
  response
}

add_reality_response = function(ParticipantSummary) {
  data = ParticipantSummary
  data$reality_response = classify_reality_response(data$reality_selected_code)
  data
}

analysis_samples = function(ParticipantSummary, max_check_errors) {
  samples = list()
  samples$full = ParticipantSummary
  keep = ParticipantSummary$n_check_errors <= max_check_errors
  samples$at_most_one_check_error = ParticipantSummary[keep, , drop = FALSE]
  if (nrow(samples$at_most_one_check_error) == 0) {
    stop("The check-error filter removed every participant.")
  }
  samples
}

sample_labels = function(Samples) {
  labels = character(length(Samples))
  names(labels) = names(Samples)
  for (sample_name in names(Samples)) {
    labels[sample_name] = paste0(
      SAMPLE_TITLES[[sample_name]],
      " (n = ",
      nrow(Samples[[sample_name]]),
      ")"
    )
  }
  labels
}

summarize_sample_sizes = function(Samples) {
  rows = list()
  for (sample_name in names(Samples)) {
    data = Samples[[sample_name]]
    for (condition in CONDITIONS) {
      rows[[length(rows) + 1]] = new_row(
        sample = sample_name,
        condition_label = condition,
        n = sum(data$condition_label == condition),
        n_sample = nrow(data)
      )
    }
  }
  bind_rows(rows)
}

count_levels_by_condition = function(Samples, outcome_column, outcome_levels) {
  rows = list()
  for (sample_name in names(Samples)) {
    data = Samples[[sample_name]]
    outcome = data[[outcome_column]]
    if (anyNA(outcome)) stop(outcome_column, " has missing values.")
    unknown = unique(outcome[!outcome %in% outcome_levels])
    if (length(unknown) > 0) {
      stop("Unexpected ", outcome_column, ": ", paste(unknown, collapse = ", "), ".")
    }
    for (condition in CONDITIONS) {
      in_condition = data$condition_label == condition
      n_condition = sum(in_condition)
      if (n_condition == 0) stop("Sample ", sample_name, " has no ", condition, " participants.")
      for (level in outcome_levels) {
        n = sum(outcome[in_condition] == level)
        rows[[length(rows) + 1]] = new_row(
          sample = sample_name,
          condition_label = condition,
          response = level,
          n = n,
          n_condition = n_condition,
          proportion = n / n_condition
        )
      }
      proportion = sapply(outcome_levels, function(level) sum(outcome[in_condition] == level) / n_condition)
      if (abs(sum(proportion) - 1) > 1e-8) {
        stop("Proportions for ", sample_name, " ", condition, " do not sum to 1.")
      }
    }
  }
  bind_rows(rows)
}

count_question_set = function(Samples, questions, outcome_levels) {
  rows = list()
  for (column_name in names(questions)) {
    counts = count_levels_by_condition(Samples, column_name, outcome_levels)
    counts$question = unname(questions[[column_name]])
    rows[[length(rows) + 1]] = counts
  }
  combined = bind_rows(rows)
  combined[c("question", "sample", "condition_label", "response", "n", "n_condition", "proportion")]
}

fisher_p_value = function(condition, outcome, condition_levels, outcome_levels) {
  counts = table(
    factor(condition, levels = condition_levels),
    factor(outcome, levels = outcome_levels)
  )
  counts = counts[rowSums(counts) > 0, colSums(counts) > 0, drop = FALSE]
  if (nrow(counts) < 2 || ncol(counts) < 2) return(NA_real_)
  unname(fisher.test(counts)$p.value)
}

test_outcome_by_condition = function(Samples, outcome_column, outcome_levels) {
  rows = list()
  for (sample_name in names(Samples)) {
    data = Samples[[sample_name]]
    rows[[length(rows) + 1]] = new_row(
      sample = sample_name,
      n = nrow(data),
      test = "fisher_exact",
      p_value = fisher_p_value(
        data$condition_label,
        data[[outcome_column]],
        CONDITIONS,
        outcome_levels
      )
    )
  }
  bind_rows(rows)
}

test_question_set = function(Samples, questions, outcome_levels) {
  rows = list()
  for (column_name in names(questions)) {
    tests = test_outcome_by_condition(Samples, column_name, outcome_levels)
    tests$question = unname(questions[[column_name]])
    rows[[length(rows) + 1]] = tests
  }
  combined = bind_rows(rows)
  combined[c("question", "sample", "n", "test", "p_value")]
}

summarize_belief_times = function(Samples) {
  rows = list()
  for (sample_name in names(Samples)) {
    data = Samples[[sample_name]]
    for (condition in CONDITIONS) {
      for (response_class in RESPONSE_CLASSES) {
        times = data$belief_rt_ms[
          data$condition_label == condition & data$belief_response_class == response_class
        ]
        rows[[length(rows) + 1]] = new_row(
          sample = sample_name,
          condition_label = condition,
          belief_response_class = response_class,
          n = length(times),
          mean_rt_ms = if (length(times) == 0) NA_real_ else mean(times),
          median_rt_ms = if (length(times) == 0) NA_real_ else median(times)
        )
      }
    }
  }
  bind_rows(rows)
}

test_belief_times = function(Samples) {
  rows = list()
  for (sample_name in names(Samples)) {
    data = Samples[[sample_name]]
    for (condition in CONDITIONS) {
      in_condition = data[data$condition_label == condition, , drop = FALSE]
      n_classes = length(unique(in_condition$belief_response_class))
      if (n_classes < 2 || nrow(in_condition) < 2) {
        statistic = NA_real_
        p_value = NA_real_
      } else {
        result = kruskal.test(belief_rt_ms ~ belief_response_class, data = in_condition)
        statistic = unname(result$statistic)
        p_value = unname(result$p.value)
      }
      rows[[length(rows) + 1]] = new_row(
        sample = sample_name,
        condition_label = condition,
        n = nrow(in_condition),
        test = "kruskal_wallis",
        statistic = statistic,
        p_value = p_value
      )
    }
  }
  bind_rows(rows)
}

test_belief_time_pairs = function(Samples) {
  rows = list()
  for (sample_name in names(Samples)) {
    data = Samples[[sample_name]]
    for (condition in CONDITIONS) {
      in_condition = data[data$condition_label == condition, , drop = FALSE]
      class_n = table(factor(in_condition$belief_response_class, levels = RESPONSE_CLASSES))
      usable = names(class_n)[class_n >= 1]
      if (length(usable) < 2) next
      compared = in_condition[in_condition$belief_response_class %in% usable, , drop = FALSE]
      compared$belief_response_class = factor(compared$belief_response_class, levels = usable)
      pairs = pairwise.wilcox.test(
        compared$belief_rt_ms,
        compared$belief_response_class,
        p.adjust.method = "holm",
        paired = FALSE,
        exact = FALSE
      )
      p_matrix = pairs$p.value
      for (response_b in rownames(p_matrix)) {
        for (response_a in colnames(p_matrix)) {
          p_value = p_matrix[response_b, response_a]
          if (is.na(p_value)) next
          rows[[length(rows) + 1]] = new_row(
            sample = sample_name,
            condition_label = condition,
            response_a = response_a,
            response_b = response_b,
            n_a = unname(class_n[[response_a]]),
            n_b = unname(class_n[[response_b]]),
            test = "wilcoxon_rank_sum",
            p_adjustment = "holm",
            p_value = unname(p_value)
          )
        }
      }
    }
  }
  if (length(rows) == 0) stop("No response-time pairs were tested.")
  bind_rows(rows)
}

summarize_descriptives = function(Samples) {
  rows = list()
  for (sample_name in names(Samples)) {
    data = Samples[[sample_name]]
    for (condition in CONDITIONS) {
      in_condition = data[data$condition_label == condition, , drop = FALSE]
      n_woman = sum(in_condition$gender == "woman")
      n_man = sum(in_condition$gender == "man")
      n_other = sum(in_condition$gender == "other")
      n_prefer_not_to_say = sum(in_condition$gender == "don't want to say")
      n_gender = n_woman + n_man + n_other + n_prefer_not_to_say
      if (n_gender != nrow(in_condition)) {
        stop("Unrecognized gender in ", sample_name, " ", condition, ".")
      }
      rows[[length(rows) + 1]] = new_row(
        sample = sample_name,
        condition_label = condition,
        n = nrow(in_condition),
        mean_age = mean(in_condition$age),
        sd_age = sd(in_condition$age),
        n_woman = n_woman,
        n_man = n_man,
        n_other = n_other,
        n_prefer_not_to_say = n_prefer_not_to_say,
        mean_total_duration_s = mean(in_condition$total_duration_s),
        sd_total_duration_s = sd(in_condition$total_duration_s),
        mean_total_stars = mean(in_condition$total_stars),
        sd_total_stars = sd(in_condition$total_stars)
      )
    }
  }
  bind_rows(rows)
}

percentage_point_gap = function(BeliefCounts, sample_name, response_class) {
  direct = BeliefCounts$proportion[
    BeliefCounts$sample == sample_name &
      BeliefCounts$condition_label == "direct-direct" &
      BeliefCounts$belief_response_class == response_class
  ]
  indirect = BeliefCounts$proportion[
    BeliefCounts$sample == sample_name &
      BeliefCounts$condition_label == "indirect-direct" &
      BeliefCounts$belief_response_class == response_class
  ]
  100 * (indirect - direct)
}

describe_gap = function(pp) {
  if (pp < 0) sprintf("%.1f percentage points lower", abs(pp))
  else sprintf("%.1f percentage points higher", pp)
}

belief_choice_caption = function(BeliefCounts) {
  sentences = character(length(SAMPLE_TITLES))
  for (i in seq_along(SAMPLE_TITLES)) {
    sample_name = names(SAMPLE_TITLES)[i]
    sentences[i] = paste0(
      SAMPLE_TITLES[[sample_name]],
      ": in indirect-direct, correct inferences were ",
      describe_gap(percentage_point_gap(BeliefCounts, sample_name, "correct_inference")),
      ",\ninference errors were ",
      describe_gap(percentage_point_gap(BeliefCounts, sample_name, "inference_error")),
      ", and retrieval errors were ",
      describe_gap(percentage_point_gap(BeliefCounts, sample_name, "retrieval_error")),
      " than in direct-direct."
    )
  }
  paste(sentences, collapse = "\n")
}

belief_time_caption = function(BeliefTimes) {
  full = BeliefTimes[BeliefTimes$sample == "full", ]
  parts = character(length(CONDITIONS))
  for (i in seq_along(CONDITIONS)) {
    condition = CONDITIONS[i]
    medians = character(length(RESPONSE_CLASSES))
    for (j in seq_along(RESPONSE_CLASSES)) {
      response_class = RESPONSE_CLASSES[j]
      ms = full$median_rt_ms[
        full$condition_label == condition & full$belief_response_class == response_class
      ]
      medians[j] = sprintf("%s %.1f s", RESPONSE_LABELS[[response_class]], ms / 1000)
    }
    parts[i] = paste0(CONDITION_LABELS[[condition]], ": ", paste(medians, collapse = "; "))
  }
  paste0(
    "Each point is one participant. Violins show the full response-time distribution\n",
    "on a logarithmic scale, and every observation is included.\n",
    "Full-sample medians. ",
    parts[1],
    ".\n",
    parts[2],
    "."
  )
}

theme_results = function() {
  theme_classic() +
    theme(
      strip.background = element_blank(),
      strip.text = element_text(size = 11),
      legend.position = "bottom",
      plot.caption = element_text(hjust = 0, size = 8.5, lineheight = 1.15),
      plot.caption.position = "plot",
      plot.margin = margin(8, 12, 8, 8)
    )
}

plot_belief_responses = function(BeliefCounts, Samples) {
  plot_data = BeliefCounts
  plot_data$percent = 100 * plot_data$proportion
  plot_data$percent_label = sprintf("%.1f", plot_data$percent)
  plot_data$sample = factor(plot_data$sample, levels = names(SAMPLE_TITLES))
  plot_data$condition_label = factor(plot_data$condition_label, levels = CONDITIONS)
  plot_data$belief_response_class = factor(plot_data$belief_response_class, levels = RESPONSE_CLASSES)

  ggplot(plot_data, aes(x = condition_label, y = percent, fill = belief_response_class)) +
    geom_col(position = position_dodge(width = 0.75), width = 0.68) +
    geom_text(
      aes(label = percent_label),
      position = position_dodge(width = 0.75),
      vjust = -0.4,
      size = 3.1,
      color = "#1A1A1A",
      show.legend = FALSE
    ) +
    facet_wrap(~ sample, labeller = labeller(sample = sample_labels(Samples))) +
    scale_x_discrete(labels = CONDITION_LABELS) +
    scale_y_continuous(
      limits = c(0, 100),
      breaks = seq(0, 100, 25),
      expand = expansion(mult = c(0, 0.04))
    ) +
    scale_fill_manual(
      values = RESPONSE_COLORS,
      breaks = RESPONSE_CLASSES,
      labels = unname(RESPONSE_LABELS),
      name = "Decision type"
    ) +
    labs(
      x = "Condition",
      y = "Percent within condition",
      caption = belief_choice_caption(BeliefCounts)
    ) +
    theme_results()
}

prepare_belief_time_plot = function(Samples) {
  rows = list()
  for (sample_name in names(Samples)) {
    data = Samples[[sample_name]]
    rows[[length(rows) + 1]] = new_row(
      sample = sample_name,
      condition_label = data$condition_label,
      belief_response_class = data$belief_response_class,
      rt_s = data$belief_rt_ms / 1000
    )
  }
  plot_data = bind_rows(rows)
  plot_data$sample = factor(plot_data$sample, levels = names(SAMPLE_TITLES))
  plot_data$condition_label = factor(plot_data$condition_label, levels = CONDITIONS)
  plot_data$belief_response_class = factor(plot_data$belief_response_class, levels = RESPONSE_CLASSES)
  plot_data
}

plot_belief_times = function(Samples, BeliefTimes) {
  # Response time is the continuous axis so the violin can show its distribution.
  # Decision type keeps the colors from the choice figure, and condition is on x.
  plot_data = prepare_belief_time_plot(Samples)
  ggplot(plot_data, aes(x = condition_label, y = rt_s)) +
    geom_violin(
      aes(fill = belief_response_class),
      color = "#4D4D4D",
      linewidth = 0.25,
      alpha = 0.45,
      width = 0.72,
      scale = "width",
      trim = TRUE,
      position = position_dodge(width = 0.8)
    ) +
    geom_point(
      aes(fill = belief_response_class),
      shape = 21,
      color = "#FFFFFF",
      stroke = 0.35,
      alpha = 1,
      size = 2.2,
      show.legend = FALSE,
      position = position_jitterdodge(dodge.width = 0.8, jitter.width = 0.16, seed = RANDOM_SEED)
    ) +
    facet_wrap(~ sample, labeller = labeller(sample = sample_labels(Samples))) +
    scale_x_discrete(labels = CONDITION_LABELS) +
    scale_y_log10(breaks = c(2, 5, 10, 20, 40, 80)) +
    scale_fill_manual(
      values = RESPONSE_COLORS,
      breaks = RESPONSE_CLASSES,
      labels = unname(RESPONSE_LABELS),
      name = "Decision type"
    ) +
    guides(fill = guide_legend(override.aes = list(alpha = 1))) +
    labs(
      x = "Condition",
      y = "Response time (seconds, log scale)",
      caption = belief_time_caption(BeliefTimes)
    ) +
    theme_results()
}

### Main analysis ----

ParticipantSummary = read_participant_summary(SUMMARY_CSV)
AnalysisData = add_reality_response(ParticipantSummary)
Samples = analysis_samples(AnalysisData, max_check_errors = MAX_CHECK_ERRORS)

SampleSizes = summarize_sample_sizes(Samples)
BeliefCounts = count_levels_by_condition(Samples, "belief_response_class", RESPONSE_CLASSES)
names(BeliefCounts)[names(BeliefCounts) == "response"] = "belief_response_class"
BeliefTests = test_outcome_by_condition(Samples, "belief_response_class", RESPONSE_CLASSES)
BeliefTimes = summarize_belief_times(Samples)
BeliefTimeTests = test_belief_times(Samples)
BeliefTimePairs = test_belief_time_pairs(Samples)

# Partner knowledge and reality use different response levels, so count them apart.
PartnerKnowledgeCounts = count_question_set(Samples, PARTNER_KNOWLEDGE_QUESTIONS, PARTNER_KNOWLEDGE_RESPONSES)
RealityCounts = count_question_set(Samples, REALITY_QUESTIONS, REALITY_RESPONSES)
OtherBeliefCounts = bind_rows(list(PartnerKnowledgeCounts, RealityCounts))
OtherBeliefTests = bind_rows(list(
  test_question_set(Samples, PARTNER_KNOWLEDGE_QUESTIONS, PARTNER_KNOWLEDGE_RESPONSES),
  test_question_set(Samples, REALITY_QUESTIONS, REALITY_RESPONSES)
))

MemoryCounts = count_question_set(Samples, MEMORY_QUESTIONS, MEMORY_OUTCOMES)
MemoryTests = test_question_set(Samples, MEMORY_QUESTIONS, MEMORY_OUTCOMES)
Descriptives = summarize_descriptives(Samples)

belief_response_plot = plot_belief_responses(BeliefCounts, Samples)
belief_time_plot = plot_belief_times(Samples, BeliefTimes)

dir.create(TABLES_DIR, recursive = TRUE, showWarnings = FALSE)
dir.create(FIGURES_DIR, recursive = TRUE, showWarnings = FALSE)

write.csv(SampleSizes, file.path(TABLES_DIR, "AnalysisSamples.csv"), row.names = FALSE)
write.csv(BeliefCounts, file.path(TABLES_DIR, "BeliefResponseByCondition.csv"), row.names = FALSE)
write.csv(BeliefTests, file.path(TABLES_DIR, "BeliefResponseTests.csv"), row.names = FALSE)
write.csv(BeliefTimes, file.path(TABLES_DIR, "BeliefResponseTimeByCondition.csv"), row.names = FALSE)
write.csv(BeliefTimeTests, file.path(TABLES_DIR, "BeliefResponseTimeTests.csv"), row.names = FALSE)
write.csv(BeliefTimePairs, file.path(TABLES_DIR, "BeliefResponseTimePairs.csv"), row.names = FALSE)
write.csv(OtherBeliefCounts, file.path(TABLES_DIR, "OtherBeliefTrialsByCondition.csv"), row.names = FALSE)
write.csv(OtherBeliefTests, file.path(TABLES_DIR, "OtherBeliefTrialTests.csv"), row.names = FALSE)
write.csv(MemoryCounts, file.path(TABLES_DIR, "MemoryProbesByCondition.csv"), row.names = FALSE)
write.csv(MemoryTests, file.path(TABLES_DIR, "MemoryProbeTests.csv"), row.names = FALSE)
write.csv(Descriptives, file.path(TABLES_DIR, "DescriptivesByCondition.csv"), row.names = FALSE)

ggsave(
  filename = file.path(FIGURES_DIR, "BeliefResponseByCondition.svg"),
  plot = belief_response_plot,
  width = 8.2,
  height = 6.6,
  bg = "white"
)
ggsave(
  filename = file.path(FIGURES_DIR, "BeliefResponseTimeByCondition.svg"),
  plot = belief_time_plot,
  width = 8.6,
  height = 7.0,
  bg = "white"
)

print(BeliefTests)
print(BeliefTimeTests)
print(OtherBeliefTests)
print(MemoryTests)
