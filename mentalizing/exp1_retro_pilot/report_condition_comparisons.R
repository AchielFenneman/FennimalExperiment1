# Between-condition results for the exp1 retro pilot.
# Reads output/ParticipantSummary.csv.
#
# Running this script overwrites the comparison tables and figures.
# It does not modify the participant summary.
#
# tables/AnalysisSamples.csv
#   one row per sample per condition
# tables/BeliefResponseByCondition.csv
#   counts and proportions for the three belief responses
# tables/BeliefResponseTests.csv
#   Fisher's exact test of condition by belief response
# tables/BeliefResponseTimeByCondition.csv
#   mean and median response time on the belief question
# figures/belief_response_by_condition.png
# figures/belief_response_time.png
#
# Samples:
#   full                        every participant
#   at_most_one_check_error     n_check_errors <= 1
# The belief response is correct_inference (toy A), inference_error (toy B),
# or retrieval_error (any other choice). Proportions use the condition's n
# as the denominator. Fisher's exact test is used because some cells are small.
# Response-time summaries stay in milliseconds. The figure shows seconds.

suppressPackageStartupMessages(library(ggplot2))

### Settings ----

PILOT_DIR = "c:/Users/Achiel/Dropbox/Programming/Scannimals v6/mentalizing/exp1_retro_pilot"
OUTPUT_DIR = file.path(PILOT_DIR, "output")
TABLES_DIR = file.path(PILOT_DIR, "tables")
FIGURES_DIR = file.path(PILOT_DIR, "figures")
SUMMARY_CSV = file.path(OUTPUT_DIR, "ParticipantSummary.csv")
RANDOM_SEED = 1

CONDITIONS = c("direct-direct", "indirect-direct")
RESPONSE_CLASSES = c("correct_inference", "inference_error", "retrieval_error")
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
RESPONSE_COLORS = c(
  "Correct inference" = "#2F6F4E",
  "Inference error" = "#A33B3B",
  "Retrieval error" = "#B0893E"
)
CONDITION_COLORS = c(
  "Direct-direct" = "#3C6E9A",
  "Indirect-direct" = "#C47B3A"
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
  required = c("subject_id", "condition_label", "belief_response_class", "belief_rt_ms", "n_check_errors")
  missing = required[!required %in% names(summary)]
  if (length(missing) > 0) {
    stop("Participant summary is missing: ", paste(missing, collapse = ", "), ".")
  }
  if (anyNA(summary$n_check_errors)) stop("n_check_errors has missing values.")
  if (!all(summary$condition_label %in% CONDITIONS)) stop("Unexpected condition_label.")
  if (!all(summary$belief_response_class %in% RESPONSE_CLASSES)) stop("Unexpected belief_response_class.")
  summary
}

analysis_samples = function(ParticipantSummary) {
  samples = list()
  samples$full = ParticipantSummary
  samples$at_most_one_check_error = ParticipantSummary[ParticipantSummary$n_check_errors <= 1, ]
  if (nrow(samples$at_most_one_check_error) == 0) {
    stop("The check-error filter removed every participant.")
  }
  samples
}

sample_labels = function(Samples) {
  labels = character(length(Samples))
  names(labels) = names(Samples)
  for (sample_name in names(Samples)) {
    labels[sample_name] = paste0(SAMPLE_TITLES[[sample_name]], " (n = ", nrow(Samples[[sample_name]]), ")")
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

count_belief_responses = function(Samples) {
  rows = list()
  for (sample_name in names(Samples)) {
    data = Samples[[sample_name]]
    for (condition in CONDITIONS) {
      in_condition = data[data$condition_label == condition, ]
      n_condition = nrow(in_condition)
      if (n_condition == 0) stop("Sample ", sample_name, " has no ", condition, " participants.")
      for (response_class in RESPONSE_CLASSES) {
        n = sum(in_condition$belief_response_class == response_class)
        rows[[length(rows) + 1]] = new_row(
          sample = sample_name,
          condition_label = condition,
          belief_response_class = response_class,
          n = n,
          n_condition = n_condition,
          proportion = n / n_condition
        )
      }
    }
  }

  counts = bind_rows(rows)
  for (sample_name in names(Samples)) {
    for (condition in CONDITIONS) {
      proportion = counts$proportion[counts$sample == sample_name & counts$condition_label == condition]
      if (abs(sum(proportion) - 1) > 1e-8) {
        stop("Belief proportions for ", sample_name, " ", condition, " do not sum to 1.")
      }
    }
  }
  counts
}

test_belief_responses = function(Samples) {
  rows = list()
  for (sample_name in names(Samples)) {
    data = Samples[[sample_name]]
    counts = table(
      factor(data$condition_label, levels = CONDITIONS),
      factor(data$belief_response_class, levels = RESPONSE_CLASSES)
    )
    result = fisher.test(counts)
    rows[[length(rows) + 1]] = new_row(
      sample = sample_name,
      n = nrow(data),
      test = "fisher_exact",
      p_value = unname(result$p.value)
    )
  }
  bind_rows(rows)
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

theme_comparison = function() {
  theme_classic() +
    theme(
      strip.background = element_blank(),
      strip.text = element_text(size = 11),
      legend.position = "bottom"
    )
}

plot_belief_responses = function(BeliefCounts, sample_labels) {
  plot_data = BeliefCounts
  plot_data$sample_label = factor(sample_labels[plot_data$sample], levels = sample_labels)
  plot_data$condition_label = factor(CONDITION_LABELS[plot_data$condition_label], levels = CONDITION_LABELS)
  plot_data$response_label = factor(RESPONSE_LABELS[plot_data$belief_response_class], levels = RESPONSE_LABELS)
  plot_data$percent_label = sprintf("%.0f%%", 100 * plot_data$proportion)

  ggplot(plot_data, aes(x = condition_label, y = proportion, fill = response_label)) +
    geom_col(position = position_dodge(width = 0.8), width = 0.7) +
    geom_text(
      aes(label = percent_label),
      position = position_dodge(width = 0.8),
      vjust = -0.4,
      size = 3
    ) +
    facet_wrap(~ sample_label) +
    scale_y_continuous(expand = expansion(mult = c(0, 0.12))) +
    scale_fill_manual(values = RESPONSE_COLORS, name = "Belief response") +
    labs(
      title = "Belief response by condition",
      x = "Condition",
      y = "Proportion of participants"
    ) +
    theme_comparison()
}

plot_belief_times = function(Samples, sample_labels) {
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
  plot_data$sample_label = factor(sample_labels[plot_data$sample], levels = sample_labels)
  plot_data$condition_label = factor(CONDITION_LABELS[plot_data$condition_label], levels = CONDITION_LABELS)
  plot_data$response_label = factor(RESPONSE_LABELS[plot_data$belief_response_class], levels = RESPONSE_LABELS)

  ggplot(plot_data, aes(x = response_label, y = rt_s, color = condition_label)) +
    geom_point(
      position = position_jitterdodge(jitter.width = 0.15, dodge.width = 0.6, seed = RANDOM_SEED),
      size = 1.7,
      alpha = 0.75
    ) +
    stat_summary(
      fun = median,
      geom = "crossbar",
      width = 0.45,
      linewidth = 0.4,
      position = position_dodge(width = 0.6),
      show.legend = FALSE
    ) +
    facet_wrap(~ sample_label) +
    scale_y_log10(breaks = c(2, 5, 10, 20, 40, 80)) +
    scale_color_manual(values = CONDITION_COLORS, name = "Condition") +
    labs(
      title = "Belief-question response time",
      x = "Belief response",
      y = "Response time (seconds, log scale)"
    ) +
    theme_comparison()
}

write_result_csv = function(Table, path) {
  write.csv(Table, path, row.names = FALSE, fileEncoding = "UTF-8")
  cat(basename(path), " ", nrow(Table), " rows\n", sep = "")
}

### Main analysis ----

ParticipantSummary = read_participant_summary(SUMMARY_CSV)
Samples = analysis_samples(ParticipantSummary)
labels = sample_labels(Samples)

SampleSizes = summarize_sample_sizes(Samples)
BeliefCounts = count_belief_responses(Samples)
BeliefTests = test_belief_responses(Samples)
BeliefTimes = summarize_belief_times(Samples)
ResponsePlot = plot_belief_responses(BeliefCounts, labels)
TimePlot = plot_belief_times(Samples, labels)

dir.create(TABLES_DIR, recursive = TRUE, showWarnings = FALSE)
dir.create(FIGURES_DIR, recursive = TRUE, showWarnings = FALSE)
write_result_csv(SampleSizes, file.path(TABLES_DIR, "AnalysisSamples.csv"))
write_result_csv(BeliefCounts, file.path(TABLES_DIR, "BeliefResponseByCondition.csv"))
write_result_csv(BeliefTests, file.path(TABLES_DIR, "BeliefResponseTests.csv"))
write_result_csv(BeliefTimes, file.path(TABLES_DIR, "BeliefResponseTimeByCondition.csv"))

ggsave(
  filename = file.path(FIGURES_DIR, "belief_response_by_condition.png"),
  plot = ResponsePlot,
  width = 8,
  height = 4.6,
  dpi = 300,
  bg = "white"
)
ggsave(
  filename = file.path(FIGURES_DIR, "belief_response_time.png"),
  plot = TimePlot,
  width = 8.4,
  height = 5,
  dpi = 300,
  bg = "white"
)

cat("\nSamples:\n")
print(SampleSizes)
cat("\nFisher's exact tests:\n")
print(BeliefTests)
