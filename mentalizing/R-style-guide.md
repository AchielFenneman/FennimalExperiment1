# Writing R for Achiel

Use this guide when writing, running, or reviewing R analyses for Achiel. Keep the main script easy to read from top to bottom and easy to run one stage at a time. The naming, function, plotting, and output conventions apply across studies. Use the actual study’s conditions, units, and analysis decisions. When extending an existing script, preserve names used by its callers, imported data, and published outputs. Apply the conventions below to objects you introduce.

## Build the analysis from small functions

Start by writing the main analysis as a short sequence of research steps. Give each substantial step a verb-named function and assign its return value to an object I can inspect. I should be able to read the main section to see **which sample was used, what was calculated, and in what order**, then open one helper to see how a particular calculation works.

- **Extract a helper even if it is called once** when the block implements a research rule, changes what one row represents, or produces a result worth checking on a small example. Turning recalled items into within-participant transitions qualifies on all three grounds.
- **Keep one level of detail together.** In a simulation, the function for one participant handles individual draws. The dataset function calls it for each participant and combines the results. The power function calls the dataset function across repetitions. Use loops and named intermediate values inside each helper wherever they make that operation easier to follow.
- **Keep simple decisions visible at the call site.** A one-line sample filter, a unit conversion, or a call to `ggsave()` can usually stay inline. Extract even a short expression when it defines a shared scientific rule, such as the exclusion criterion used in several analyses. Choose boundaries by what I would want to inspect or test, without imposing a line limit.
- **Make helpers easy to find and source.** In a small standalone script, group definitions under `### Supporting functions ----`, followed by `### Main analysis ----`. When a related group grows or multiple scripts use it, put those definitions together in a file named for the task and source it near the top of the main script. Sourcing that file should make the functions available without running the analysis.

The worked example at the end puts this structure into practice. It selects the observations to analyze, turns recalled items into transitions within each participant, then counts the two kinds of transition. All three results are available for inspection.

## Name objects by what they hold

| Kind | Convention | Examples |
| --- | --- | --- |
| Standalone data frames, including function arguments and local tables | Use a noun in PascalCase. Name what a row represents when it matters. | `RecalledItems`, `RecallSteps`, `ParticipantSummary`, `StepFrequencies` |
| Vectors, scalars, matrices, lists, plots, and fitted models | Use a noun in lower_snake_case. Add a descriptive suffix when it helps distinguish related objects. | `valid_ids`, `simulated_distribution`, `transition_counts_matrix`, `hypothesis_1A_result`, `step_frequency_plot` |
| User-written functions | Use a verb in lower_snake_case. Describe the research operation. | `extract_time_stamps()`, `make_recall_steps()`, `count_step_types()` |
| Columns and named list fields | Use lower_snake_case. Include units where a conversion could be ambiguous. | `subject_id`, `recall_time_ms`, `result$observed_frequencies`, `result$plot` |
| Fixed, script-level settings | Use UPPER_SNAKE_CASE for values deliberately set by the analyst. A value derived from the data follows the rule for its kind. | `N_SIMULATIONS`, `RANDOM_SEED` |

Use study labels as suffixes when they distinguish related objects. For a study with cued and uncued recall, `RecallSteps_Cued` and `RecallSteps_Uncued` identify the samples. If the study calls a hypothesis 1A, preserve that label in `test_hypothesis_1A()`. A data frame keeps PascalCase when passed to a function. A table stored in a list follows the field convention, as in `result$step_frequencies`.

## Structure an analysis around things I can inspect

- Identify the sample, prepare the observations, calculate the result, then build or save the figure. Give an intermediate result its own name when I might inspect it, reuse it, or ask what one row represents. Recalled items and transitions between items deserve distinct tables.
- Prefer ordinary data frames, `$`, `table()`, logical indexing, and other familiar base R operations. Use a vector expression for a simple column calculation. Use an explicit loop when it helps me follow one participant, trial, or simulation draw. Give known-size outputs their shape and column names early.
- When several calculations use the same rows, give the subset a meaningful name. For example, suppose `ParticipantAccuracy` has one row per participant and condition, with columns `condition` and `accuracy_pct`. Set `in_condition = ParticipantAccuracy$condition == "Cued"` and create `ConditionParticipants = ParticipantAccuracy[in_condition, , drop = FALSE]` once. Then calculate `nrow(ConditionParticipants)` and `mean(ConditionParticipants$accuracy_pct)` from it. This gives me the actual sample to open if the result looks odd. A one-off calculation can use the logical index directly.
- Use `=` for assignment and function definitions, two spaces for indentation, a space after commas, and spaces around binary operators. Write `if (condition) {` and `function(RecallSteps) {`. Keep comparable calculations on parallel lines when that makes conditions, denominators, or units easy to check.
- Use headings such as `### Main analysis ----`. Put a short comment above a substantive block when it explains the sample, unit, assumption, or reason for a calculation. For a script that writes files, identify the outputs and any overwrite behavior near the top.

## Give each function an explicit interface

- Pass every dataset, ID vector, threshold, and analysis setting a function needs through its arguments. Give defaults literal values or derive them from other arguments. A helper may call other declared helpers and package functions. Keep file reads, writes, paths, and simulation seed setup visible in the main script or in a function specifically named for that task.
- Put the main data argument first. It may be positional. Name settings, switches, and secondary inputs whose roles could be confused. Use full argument names and spell out `TRUE` and `FALSE`. Ordinary calls such as `mean(x)` stay compact.
- At a hypothesis call, make the analysis choices visible together. For a simulation-based test, pass the observed data first, name any secondary input such as a stimulus table, and spell out settings such as `k_samples = 10000` and `include_plot = TRUE`. Choose values appropriate to the analysis.
- Make a single result the direct return value. For several related results, build a named list one field at a time and use an explicit `return(result)`. Return a plot as a plot object so the caller controls display and export.
- For a simulation-based test, give the observed statistic and the simulated distribution distinct names. Calculate the same statistic for the observations and each simulated dataset. Return the observed value, the number of simulations, and the comparison result in named fields so I can check what the test compared.
- Keep helpers sourceable on their own. For interactive debugging, create a small input and use `debugonce(helper_name)` before calling the helper with it. This puts the arguments and local objects in reach. For simulations, set the seed once at the run or test entry point so successive replicates draw fresh samples.

## Protect the research result

- **Match the unit and its key.** When combining independently built participant tables, align by `subject_id` and check the expected match for every participant. For a one-to-one join, check that the keys are present and unique on both sides. Use a compound key such as participant plus trial when that identifies a row. If building transitions, order within each participant and check that every transition connects two observations from that participant.
- **Keep returned numbers at full precision.** Apply rounding in display tables, labels, and formatted reports. Thresholds, classifications, and subsequent calculations use the original numeric value.
- **Test the assumption most likely to fail silently.** Use a tiny input with a hand-checkable answer. For a participant join, reverse one input’s order. For a transition helper, include two participants, one of whom recalled a single item. Decide how empty input and missing values should behave when they affect the analysis. Use `seq_along(x)`, `seq_len(nrow(Data))`, or a loop over the values so an empty input performs zero iterations.
- **Check required columns in reusable helpers.** Give a short, specific error when an essential column is absent. For a computed column name, use `Data[[column_name]]`. Keep checks close to the point where a wrong input could yield a plausible answer.
- Use `subset()` freely for a quick inspection. Inside a reusable helper, qualify columns in filter expressions. For example, `keep = RecallSteps$subject_id %in% valid_ids` makes the table column and the function argument distinguishable even when the caller has similarly named objects.

## Build ggplot figures in visible stages

Use the ggplot2 package for plotting. The main plotting script can attach it once with `library(ggplot2)`.

- Prepare a named plotting table for a figure that reports a calculated result. Make denominators, units, factor levels, and display labels easy to inspect. A quick diagnostic can go straight from the analysis table to `ggplot()`.
- Put shared mappings in `ggplot(..., aes(...))`, layer-specific mappings with their layer, and fixed visual settings outside `aes()`. Put `+` at the end of the line and indent the next layer. Start finished figures with `theme_classic()`. When color identifies a study condition, use a named manual palette so the mapping survives a change in factor order.
- Give a finished figure a meaningful name or a named result field. In `ggsave()`, name `filename`, `plot`, `width`, and `height`.

### Choose the palette for the comparison

| What the figure compares | Starting palette and use |
| --- | --- |
| Two groups of equal interest | Pair muted purple `#58508D` or dark navy-blue `#003F5C` with deep goldenrod `#B48900`. Give both groups the same point size, line weight, and labeling. Use the same pair throughout a study. |
| One focal category among several | Keep the focal category’s identity color. Light gray `#BEBEBE` works for a genuine pooled “other” category or for background observations. Purple can be the focal color too. Choose the focal category from the research question before looking at its estimate. |
| Several distinct study categories | Reuse the named study palette when the project has one. A five-color starting palette is navy `#003F5C`, purple `#58508D`, berry `#BC5090`, coral `#FF6361`, and amber `#FFA600`. Use only as many colors as the comparison needs. |
| An ordered quantity or signed difference | For an ordered measure, use a sequence with an evident light-to-dark order and give the color key units. For a signed deviation, use a diverging scale with a light neutral midpoint at the meaningful reference, such as zero change. |

Define mappings once with the actual data values as names. For example, `CONDITION_COLORS = c(Uncued = "#58508D", Cued = "#B48900")` can feed both `scale_color_manual(values = CONDITION_COLORS)` and `scale_fill_manual(values = CONDITION_COLORS)`. The mapping belongs to that study. If a later panel emphasizes a different group, keep its identity color and add a direct label, outline, or heavier mark. Use direct labels, point shapes, or line types when readers need another way to distinguish groups. Check the exported figure at its intended size and in grayscale.

### Show the reader what to compare

- **Put the relevant benchmark on the data scale.** Use a thin, dark gray dashed line for chance, a simulated expectation, or a target when it answers the question. Name the benchmark beside the line, for example “Random-walk mean” or “80% power.” Draw it from the same result or setting used in the analysis. With stacked bars, compare a segment to a reference line only when both start from the same baseline. A point for the focal rate makes that comparison easy when the segment is in the middle of a stack.
- **Put emphasis on the finding itself.** Label the focal estimate, the transition at a switch, or the difference between conditions next to the relevant mark. Use a quieter gray for context and place a dark label just outside a light fill if that reads better. Dark text works on deep goldenrod and light gray. White works on the navy and purple fills above. Draw the viewer's attention to a contrast even when its estimate is close to zero. If using significance symbols, identify the tested contrast and give its estimate and uncertainty where available.
- **Keep marks, labels, and captions in agreement.** Derive a mark and its numeric label from the same summary column. Label a mean with the mean and a median with the median. Keep rates on one scale across marks and reference lines, formatting proportions as percentages only for display. Say what a point represents, what the whiskers or ribbon show, and what the benchmark means. A caption could read “Dots show each participant’s proportion of within-region transitions. The dashed line marks the mean from random walks matched to participants’ recall counts.”
- **Give related panels the same visual vocabulary.** Align factor order, units, and scales when readers compare magnitudes across panels. Use facets or lettered panels for related questions that would crowd a single axis. Keep a legend when a mapping needs explanation. A direct label or labeled axis often does the job for two groups. When zooming a response-time distribution, state the displayed range and whether all observations contributed to the summary.
- **Write a caption that answers the comparison.** For a finished results figure, open with the direction and size of the observed contrast when the estimates support that reading. Give the unit and benchmark. In a percentage plot, describe a subtraction as a difference in percentage points. A diagnostic caption can instead state the question the plot helps check.

## Decide what to save, plot, and present

For an analysis run, use the project's established output folders. For a new project, use the layout below and create each folder when the script first writes an artifact of that kind. A quick console question can stay a quick console answer.

| Project-relative location | What belongs there |
| --- | --- |
| `outputs/cleaned_data/` | A dataset I may reopen, audit, or pass to another analysis. Name its unit, as in `recall_steps.csv`. Keep original inputs separate. |
| `outputs/tables/` | Numerical results I will look up or report, such as `accuracy_by_condition.csv`. Include sample sizes and units where they affect interpretation. Keep numeric exports at full precision and round the displayed version. |
| `outputs/figures/` | Figures that answer the research questions. Give a figure and its corresponding table the same filename stem when they summarize the same result. |
| `outputs/figures/diagnostics/` | Figures that check how a result arose, such as the number of answered trials per participant. Use `outputs/figures/exploratory/` for a new question prompted by the data when those figures are worth keeping. |

- **Make reruns predictable.** Construct paths from the project root with `file.path()`. Keep export calls visible in the main script. Use stable filenames for regenerated outputs and distinct names for specifications or subsets worth comparing. Keep hand-edited figures and tables separate from regenerated files. Use CSV for flat tables, RDS when downstream R code needs types or structure preserved, SVG for editable figures, and PNG for dense figures or quick inspection.
- **Take initiative with plots.** Make an additional plot whenever you can name the question it answers about the result. If trial counts vary, inspect how many observations each participant contributes. For a within-participant comparison, show paired observations or participant-level differences. For a simulation-based test, plot the simulated distribution and mark the observed statistic. One figure can answer both the research question and a diagnostic question.
- **Inspect what you generate.** Render and look at the figures. Check that the plotted summary agrees with its table, units and group labels are clear, and observations and summaries represent the intended units. If a diagnostic changes the interpretation, bring it into the main response. Label follow-ups prompted by the data as exploratory and keep the originally requested result identifiable.
- **Give me a short route through the outputs.** Lead with the answer, the most informative figure or table, and the sample behind it. Mention checks that materially affect my reading, with links to the evidence. Link the script and output location for a deeper look. When a run spans several hypotheses or many figures, a lightweight local `outputs/overview.html` can group results by question with previews and relative links to the underlying tables.

## Worked example with recalled items and transitions

Run this block in a fresh R session (base R 4.0 or later). Each input row records one item recalled by one participant, its position in that participant’s single recall sequence, and the region associated with the item. The question is how often consecutive items come from the same region. A participant who recalls one item contributes zero transitions. If either item's region is missing, keep the transition in the table and omit it from the two classified counts.

```r
### Supporting functions ----

make_recall_steps = function(RecalledItems) {
  required_columns = c("subject_id", "recall_position", "region")
  if (!all(required_columns %in% names(RecalledItems))) {
    stop("RecalledItems must contain subject_id, recall_position, and region.")
  }

  PositionKeys = RecalledItems[c("subject_id", "recall_position")]
  if (anyNA(PositionKeys) || anyDuplicated(PositionKeys) > 0L) {
    stop("Each recall needs a participant and a unique position within that participant.")
  }
  if (!is.numeric(RecalledItems$recall_position)) {
    stop("recall_position must be numeric so that recall order is unambiguous.")
  }

  recall_order = order(RecalledItems$subject_id, RecalledItems$recall_position)
  OrderedItems = RecalledItems[recall_order, , drop = FALSE]

  # Within each participant, only the second and later items have a predecessor.
  to_row = which(duplicated(OrderedItems$subject_id))
  from_row = to_row - 1L
  from_region = OrderedItems$region[from_row]
  to_region = OrderedItems$region[to_row]

  RecallSteps = data.frame(
    subject_id = OrderedItems$subject_id[to_row],
    from_position = OrderedItems$recall_position[from_row],
    to_position = OrderedItems$recall_position[to_row],
    step_type = rep(NA_character_, length(to_row))
  )
  RecallSteps$step_type[which(from_region == to_region)] = "within_region"
  RecallSteps$step_type[which(from_region != to_region)] = "between_regions"

  return(RecallSteps)
}

count_step_types = function(RecallSteps, step_types) {
  if (!"step_type" %in% names(RecallSteps)) {
    stop("RecallSteps must contain step_type.")
  }

  counts = integer(length(step_types))
  names(counts) = step_types
  for (i in seq_along(step_types)) {
    counts[i] = sum(RecallSteps$step_type == step_types[i], na.rm = TRUE)
  }

  return(counts)
}

### Example data ----

RecalledItems = data.frame(
  subject_id = c("A", "B", "A", "A", "C"),
  recall_position = c(2L, 1L, 1L, 3L, 1L),
  region = c("north", "south", "north", "south", "north"),
  phase = c("test", "test", "test", "test", "practice")
)

### Main analysis ----

TestItems = subset(RecalledItems, phase == "test")
RecallSteps = make_recall_steps(TestItems)
step_counts = count_step_types(RecallSteps, step_types = c("within_region", "between_regions"))

### Check the result ----

# A recalled north, north, south. B recalled one item. C contributed only practice data.
stopifnot(
  identical(RecallSteps$subject_id, c("A", "A")),
  identical(RecallSteps$from_position, c(1L, 2L)),
  identical(RecallSteps$to_position, c(2L, 3L)),
  identical(step_counts, c(within_region = 1L, between_regions = 1L))
)
```
