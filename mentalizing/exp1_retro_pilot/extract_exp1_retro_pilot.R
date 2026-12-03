# Extract the mentalizing_exp1_retro pilot into one CSV per kind of row.
# The raw file is the completed export from 10 Nov 2026 (75 sessions).
#
# Running this script overwrites every CSV in OUTPUT_DIR.
# It does not modify the raw JSON.
#
# Participants.csv       one session
# Fennimals.csv          one Fennimal
# PhaseTimestamps.csv    one phase-completion stamp
# TourVisits.csv         one guided-tour visit
# WarehouseTrials.csv    one workshop repair or belief-formation placement
# PostcardTrials.csv     one postcard trial
# BeliefTrials.csv       one trial in the partner-belief block
# BeliefOptions.csv      one choice shown on a belief-block trial
# MemoryAnswers.csv      one written-memory question
# MemoryOptions.csv      one choice shown on a memory question
# AttentionEvents.csv    one idle period or window-out period
#
# On BeliefTrials, belief_response_class is filled only for trial_kind "belief":
#   correct_inference   selected toy A, the partner's belief
#   inference_error     selected toy B, placed after the partner left
#   retrieval_error     any other choice, including the empty box
# That coding assumes every session is a false belief: the partner's belief is
# toy A and the box really contains toy B. The script stops if a session differs.
# Memory trial_index is stored as recorded, and it starts at 0.
# Belief trial_index is stored as recorded, and it starts at 1.

suppressPackageStartupMessages(library(jsonlite))

### Settings ----

PILOT_DIR = "c:/Users/Achiel/Dropbox/Programming/Scannimals v6/mentalizing/exp1_retro_pilot"
RAW_JSON = file.path(PILOT_DIR, "raw", "mentalizing_exp1_retro_completed.json")
OUTPUT_DIR = file.path(PILOT_DIR, "output")

BELIEF_TRIAL_SEQUENCE = c(
  "practice", "practice", "distractor", "belief",
  "distractor", "partner_knowledge", "distractor", "reality"
)
PHASE_SEQUENCE = c(
  "instructions complete", "guided_tour", "warehouse_task", "warehouse_task",
  "postcard_task", "partner_belief_individual_boxes", "written_memory_page",
  "main phase complete"
)
MEMORY_QUESTION_IDS = c(
  "placement_first", "placement_second",
  "favorite_toy_A", "favorite_toy_B", "favorite_toy_C"
)

### Supporting functions ----

scalar_chr = function(x) {
  if (is.null(x) || length(x) == 0) return(NA_character_)
  as.character(x[[1]])
}

scalar_dbl = function(x) {
  if (is.null(x) || length(x) == 0) return(NA_real_)
  as.numeric(x[[1]])
}

scalar_int = function(x) {
  if (is.null(x) || length(x) == 0) return(NA_integer_)
  as.integer(x[[1]])
}

scalar_lgl = function(x) {
  if (is.null(x) || length(x) == 0) return(NA)
  as.logical(x[[1]])
}

# Wrong attempts on a placement are stored as a list. An empty list means
# the participant placed the object correctly on the first try.
collapse_chr = function(x) {
  if (is.null(x) || length(x) == 0) return(NA_character_)
  paste(vapply(x, scalar_chr, character(1)), collapse = ";")
}

list_length = function(x) {
  if (is.null(x)) return(NA_integer_)
  length(x)
}

new_row = function(...) {
  data.frame(..., stringsAsFactors = FALSE, check.names = FALSE)
}

bind_rows = function(rows) {
  if (length(rows) == 0) stop("Cannot bind an empty set of rows.")
  do.call(rbind, rows)
}

read_sessions = function(path) {
  if (!file.exists(path)) stop("Raw JSON not found: ", path)
  sessions = jsonlite::fromJSON(path, simplifyVector = FALSE)
  if (!is.null(sessions$pid)) stop("Expected a list of sessions, got one session object.")
  if (length(sessions) == 0) stop("The JSON contains no sessions.")
  sessions
}

blocks_of_type = function(session, block_type) {
  found = list()
  if (is.null(session$storedData)) {
    stop("Session ", session$pid, " has no storedData.")
  }
  for (block in session$storedData) {
    if (identical(block$type, block_type)) found[[length(found) + 1]] = block
  }
  found
}

block_of_type = function(session, block_type) {
  found = blocks_of_type(session, block_type)
  if (length(found) != 1) {
    stop(
      "Session ", session$pid, " has ", length(found),
      " blocks of type ", block_type, "."
    )
  }
  found[[1]]
}

# Two client versions ran on 10 Nov 2026 and overlapped for part of the afternoon.
# Equal weights stored a proportion of 0.5. The later pool gave indirect-direct
# weight 2, so the stored proportions are 2/3 and 1/3.
assignment_pool = function(weight_proportion) {
  if (is.na(weight_proportion)) stop("Missing condition weight proportion.")
  if (abs(weight_proportion - 0.5) < 1e-6) return("equal_weights")
  if (abs(weight_proportion - 1/3) < 1e-6 || abs(weight_proportion - 2/3) < 1e-6) {
    return("indirect_weighted")
  }
  stop("Unrecognized condition weight proportion: ", weight_proportion)
}

# Toy A is the partner's belief. Toy B is what was put in the box after the
# partner left. Every remaining choice is a retrieval error.
classify_belief_response = function(selected_content_code) {
  if (is.na(selected_content_code)) return(NA_character_)
  if (selected_content_code == "A") return("correct_inference")
  if (selected_content_code == "B") return("inference_error")
  "retrieval_error"
}

# selected_toy_code is omitted when the participant chooses the empty box.
# The option list still records that choice as toy_code "empty".
selected_content_code = function(answer, subject_id) {
  selected = scalar_chr(answer$selected)
  raw_code = scalar_chr(answer$selected_toy_code)
  matched_code = NA_character_
  option_ids = character(0)

  if (!is.null(answer$options)) {
    for (option in answer$options) {
      option_id = scalar_chr(option$id)
      option_ids = c(option_ids, option_id)
      if (identical(option_id, selected)) matched_code = scalar_chr(option$toy_code)
    }
  }
  if (anyDuplicated(option_ids)) {
    stop("Session ", subject_id, " has duplicate option ids on trial ", scalar_chr(answer$trial_index), ".")
  }
  if (!is.na(raw_code) && !is.na(matched_code) && raw_code != matched_code) {
    stop(
      "Session ", subject_id, " trial ", scalar_chr(answer$trial_index),
      " selected_toy_code ", raw_code, " does not match the option toy_code ", matched_code, "."
    )
  }
  if (!is.na(raw_code)) return(raw_code)
  matched_code
}

toy_code_for_asset = function(toy_map, toy_id, subject_id) {
  match = NA_character_
  for (code in names(toy_map)) {
    if (identical(scalar_chr(toy_map[[code]]), scalar_chr(toy_id))) {
      if (!is.na(match)) {
        stop("Session ", subject_id, " toy ", toy_id, " matches more than one feature-map code.")
      }
      match = code
    }
  }
  if (is.na(match)) stop("Session ", subject_id, " has no toy code for ", toy_id, ".")
  match
}

condition_of = function(session) {
  assignment = session$phaseRandomizations$belief_formation
  if (is.null(assignment)) stop("Session ", session$pid, " has no belief_formation assignment.")
  label = scalar_chr(assignment$label)
  if (!label %in% c("direct-direct", "indirect-direct")) {
    stop("Session ", session$pid, " has unexpected condition ", label, ".")
  }
  list(
    label = label,
    weight = scalar_dbl(assignment$weight),
    proportion = scalar_dbl(assignment$weight_proportion),
    pool = assignment_pool(scalar_dbl(assignment$weight_proportion))
  )
}

extract_participants = function(Sessions) {
  rows = list()
  for (session in Sessions) {
    subject_id = scalar_chr(session$pid)
    if (is.na(subject_id)) stop("A session is missing pid.")
    if (!identical(scalar_chr(session$expCode), "mentalizing_exp1_retro")) {
      stop("Session ", subject_id, " is not mentalizing_exp1_retro.")
    }
    if (!identical(session$experimentCompleted, TRUE)) {
      stop("Session ", subject_id, " is not marked completed.")
    }

    condition = condition_of(session)
    belief = block_of_type(session, "partner_belief_individual_boxes")
    memory = block_of_type(session, "written_memory_page")
    if (length(session$questionnaire) != 1) {
      stop("Session ", subject_id, " does not have exactly one questionnaire record.")
    }
    questionnaire = session$questionnaire[[1]]
    age_text = scalar_chr(questionnaire$age)
    age = suppressWarnings(as.integer(age_text))
    if (is.na(age) || as.character(age) != age_text) {
      stop("Session ", subject_id, " has a non-integer age: ", age_text, ".")
    }

    rows[[length(rows) + 1]] = new_row(
      subject_id = subject_id,
      document_id = scalar_chr(session$Document_ID),
      attempt_doc_id = scalar_chr(session$attemptDocId),
      session_id = scalar_chr(session$sessionId),
      experiment_seed = scalar_chr(session$experimentSeed),
      exp_code = scalar_chr(session$expCode),
      browser = scalar_chr(session$browser),
      start_date = scalar_chr(session$startDate),
      total_duration_s = scalar_dbl(session$totalDuration),
      experiment_completed = TRUE,
      session_restart_count = scalar_int(session$sessionRestartCount),
      assignment_restored = scalar_lgl(session$assignmentRestored),
      condition_label = condition$label,
      condition_weight = condition$weight,
      condition_weight_proportion = condition$proportion,
      assignment_pool = condition$pool,
      player_avatar_type = scalar_chr(session$avatar$player$type),
      partner_name = scalar_chr(session$avatar$partner$name),
      partner_avatar_type = scalar_chr(session$avatar$partner$type),
      age = age,
      gender = scalar_chr(questionnaire$gender),
      colorblind = scalar_chr(questionnaire$colorblind),
      belief_stars_earned = scalar_dbl(belief$bonus_stars_earned),
      memory_stars_earned = scalar_dbl(memory$bonus_stars_earned),
      memory_stars_possible = scalar_dbl(memory$bonus_stars_possible),
      memory_n_dont_remember = scalar_int(memory$memory_page_dont_remember),
      memory_n_incorrect = scalar_int(memory$memory_page_incorrect),
      total_stars = scalar_dbl(session$paymentData$totalStars),
      completion_code = scalar_chr(session$paymentData$completionCode),
      total_time_idle_s = scalar_dbl(session$attentionData$total_time_idle),
      total_time_window_out_s = scalar_dbl(session$attentionData$total_time_window_out),
      idle_time_threshold_s = scalar_dbl(session$attentionData$idle_time_threshold)
    )
  }
  bind_rows(rows)
}

extract_fennimals = function(Sessions) {
  rows = list()
  for (session in Sessions) {
    subject_id = scalar_chr(session$pid)
    toy_map = session$featureMap$toy
    if (is.null(toy_map)) stop("Session ", subject_id, " has no toy feature map.")
    if (length(session$fennimals) != 3) {
      stop("Session ", subject_id, " does not have exactly three Fennimals.")
    }
    for (fennimal in session$fennimals) {
      fennimal_id = scalar_chr(fennimal$id)
      toy_code = toy_code_for_asset(toy_map, fennimal$toy, subject_id)
      # Toy code A belongs to Fennimal A, and likewise for B and C.
      # The belief classes use these same codes.
      if (!identical(toy_code, fennimal_id)) {
        stop("Session ", subject_id, " assigns toy code ", toy_code, " to Fennimal ", fennimal_id, ".")
      }
      rows[[length(rows) + 1]] = new_row(
        subject_id = subject_id,
        fennimal_id = fennimal_id,
        name = scalar_chr(fennimal$name),
        head = scalar_chr(fennimal$head),
        body = scalar_chr(fennimal$body),
        region = scalar_chr(fennimal$region),
        location = scalar_chr(fennimal$location),
        toy_id = scalar_chr(fennimal$toy),
        toy_code = toy_code,
        color_scheme_origin = scalar_chr(fennimal$color_scheme_origin)
      )
    }
  }
  bind_rows(rows)
}

extract_phase_timestamps = function(Sessions) {
  rows = list()
  for (session in Sessions) {
    subject_id = scalar_chr(session$pid)
    stamps = session$timeStamps
    if (length(stamps) != length(PHASE_SEQUENCE)) {
      stop("Session ", subject_id, " has ", length(stamps), " phase stamps.")
    }
    for (i in seq_along(stamps)) {
      phase_type = scalar_chr(stamps[[i]]$type)
      if (!identical(phase_type, PHASE_SEQUENCE[i])) {
        stop("Session ", subject_id, " phase stamp ", i, " is ", phase_type, ".")
      }
      rows[[length(rows) + 1]] = new_row(
        subject_id = subject_id,
        stamp_order = i,
        elapsed_s = scalar_dbl(stamps[[i]]$time),
        phase_type = phase_type
      )
    }
  }
  bind_rows(rows)
}

extract_tour_visits = function(Sessions) {
  rows = list()
  for (session in Sessions) {
    subject_id = scalar_chr(session$pid)
    tour = block_of_type(session, "guided_tour")
    if (length(tour$Data) != 3) stop("Session ", subject_id, " does not have three tour visits.")
    for (i in seq_along(tour$Data)) {
      visit = tour$Data[[i]]
      rows[[length(rows) + 1]] = new_row(
        subject_id = subject_id,
        visit_in_phase = i,
        fennimal_id = scalar_chr(visit$id),
        fennimal_name = scalar_chr(visit$name),
        interaction_type = scalar_chr(visit$interaction_type),
        hide_held_toy = scalar_lgl(visit$hide_held_toy),
        time_since_start_s = scalar_dbl(visit$time_since_start)
      )
    }
  }
  bind_rows(rows)
}

extract_warehouse_trials = function(Sessions) {
  rows = list()
  for (session in Sessions) {
    subject_id = scalar_chr(session$pid)
    blocks = blocks_of_type(session, "warehouse_task")
    if (length(blocks) != 2) stop("Session ", subject_id, " does not have two warehouse blocks.")
    n_workshop = 0L
    n_cleanup = 0L
    for (block in blocks) {
      for (i in seq_along(block$Data)) {
        trial = block$Data[[i]]
        role = if (identical(trial$interaction_type, "broken_toy_workshop")) {
          "workshop"
        } else if (identical(trial$interaction_type, "warehouse_cleanup")) {
          "belief_formation"
        } else {
          stop("Session ", subject_id, " has warehouse interaction ", trial$interaction_type, ".")
        }
        if (role == "workshop") n_workshop = n_workshop + 1L
        if (role == "belief_formation") n_cleanup = n_cleanup + 1L
        rows[[length(rows) + 1]] = new_row(
          subject_id = subject_id,
          phasenum = scalar_int(block$phasenum),
          warehouse_role = role,
          manipulation_label = scalar_chr(trial$manipulation_label),
          condition_weight = scalar_dbl(trial$condition_weight),
          condition_weight_proportion = scalar_dbl(trial$condition_weight_proportion),
          trial_in_phase = i,
          interaction_type = scalar_chr(trial$interaction_type),
          fennimal_id = scalar_chr(trial$fennimal_id),
          fennimal_name = scalar_chr(trial$fennimal_name),
          toy_id = scalar_chr(trial$toy),
          toy_code = scalar_chr(trial$toy_code),
          box_code = scalar_chr(trial$box_code),
          toybox_id = scalar_chr(trial$toybox),
          reveal_toy = scalar_lgl(trial$reveal_toy),
          partner_leaves_during_interaction = scalar_lgl(trial$partner_leaves_during_interaction),
          placement_move = scalar_chr(trial$placement_move),
          placement_correct_answer = scalar_chr(trial$placement_correct_answer),
          object_quiz = scalar_chr(trial$object_quiz),
          object_placement_correct = scalar_chr(trial$object_placement_correct),
          n_object_placement_errors = list_length(trial$object_placement_errors),
          object_placement_errors = collapse_chr(trial$object_placement_errors),
          n_placement_errors = list_length(trial$placement_errors),
          placement_errors = collapse_chr(trial$placement_errors),
          time_since_start_s = scalar_dbl(trial$time_since_start),
          toys_asked = collapse_chr(trial$toys_asked),
          fennimals_asked = collapse_chr(trial$fennimals_asked)
        )
      }
    }
    if (n_workshop != 3L || n_cleanup != 2L) {
      stop("Session ", subject_id, " has ", n_workshop, " workshop trials and ", n_cleanup, " belief-formation trials.")
    }
  }
  bind_rows(rows)
}

extract_postcard_trials = function(Sessions) {
  rows = list()
  for (session in Sessions) {
    subject_id = scalar_chr(session$pid)
    postcards = block_of_type(session, "postcard_task")
    if (length(postcards$Data) != 6) stop("Session ", subject_id, " does not have six postcard trials.")
    for (i in seq_along(postcards$Data)) {
      trial = postcards$Data[[i]]
      rows[[length(rows) + 1]] = new_row(
        subject_id = subject_id,
        trial_in_phase = i,
        fennimal_id = scalar_chr(trial$fennimal_id),
        fennimal_name = scalar_chr(trial$fennimal_name),
        postcard_block_index = scalar_int(trial$postcard_block_index),
        postcard_type = scalar_chr(trial$postcard_type),
        sticker_mistakes = scalar_int(trial$sticker_mistakes),
        video_played = scalar_lgl(trial$video_played),
        interaction_type = scalar_chr(trial$interaction_type)
      )
    }
  }
  bind_rows(rows)
}

extract_belief_block = function(Sessions) {
  trial_rows = list()
  option_rows = list()

  for (session in Sessions) {
    subject_id = scalar_chr(session$pid)
    condition = condition_of(session)
    block = block_of_type(session, "partner_belief_individual_boxes")
    answers = block$answers
    if (length(answers) != length(BELIEF_TRIAL_SEQUENCE)) {
      stop("Session ", subject_id, " has ", length(answers), " belief-block trials.")
    }

    for (i in seq_along(answers)) {
      answer = answers[[i]]
      trial_kind = scalar_chr(answer$trial_kind)
      if (!identical(trial_kind, BELIEF_TRIAL_SEQUENCE[i])) {
        stop("Session ", subject_id, " belief trial ", i, " is ", trial_kind, ".")
      }
      content_code = selected_content_code(answer, subject_id)
      response_class = NA_character_

      if (trial_kind %in% c("belief", "reality")) {
        if (scalar_chr(answer$belief_answer_code) != "A" || scalar_chr(answer$reality_answer_code) != "B") {
          stop("Session ", subject_id, " does not have belief A and reality B.")
        }
        if (is.na(content_code)) {
          stop("Session ", subject_id, " ", trial_kind, " trial has no selected content code.")
        }
      }
      if (trial_kind == "belief") {
        response_class = classify_belief_response(content_code)
        scored_correct = identical(scalar_lgl(answer$correct), TRUE)
        if (scored_correct != (content_code == "A")) {
          stop("Session ", subject_id, " belief score does not match toy A.")
        }
      }
      if (trial_kind == "reality") {
        scored_correct = identical(scalar_lgl(answer$correct), TRUE)
        if (scored_correct != (content_code == "B")) {
          stop("Session ", subject_id, " reality score does not match toy B.")
        }
      }
      if (trial_kind == "partner_knowledge") {
        scored_correct = identical(scalar_lgl(answer$correct), TRUE)
        if (scored_correct != (scalar_chr(answer$selected) == "no")) {
          stop("Session ", subject_id, " partner-knowledge score does not match No.")
        }
      }

      trial_rows[[length(trial_rows) + 1]] = new_row(
        subject_id = subject_id,
        condition_label = condition$label,
        condition_weight = condition$weight,
        assignment_pool = condition$pool,
        trial_index = scalar_int(answer$trial_index),
        trial_kind = trial_kind,
        question_id = scalar_chr(answer$question_id),
        block_index = scalar_int(answer$block_index),
        reaction_time_ms = scalar_dbl(answer$reaction_time_ms),
        selected = scalar_chr(answer$selected),
        selected_toy_code = scalar_chr(answer$selected_toy_code),
        selected_content_code = content_code,
        belief_response_class = response_class,
        correct = scalar_lgl(answer$correct),
        correct_option_id = scalar_chr(answer$correct_option_id),
        correct_option_code = scalar_chr(answer$correct_option_code),
        belief_answer_code = scalar_chr(answer$belief_answer_code),
        reality_answer_code = scalar_chr(answer$reality_answer_code),
        target_box = scalar_chr(answer$target_box),
        target_box_code = scalar_chr(answer$target_box_code),
        match_rule = scalar_chr(answer$match_rule),
        target_shape = scalar_chr(answer$target$shape),
        target_color_id = scalar_chr(answer$target$color_id)
      )

      if (is.null(answer$options) || length(answer$options) == 0) {
        stop("Session ", subject_id, " trial ", trial_kind, " has no options.")
      }
      for (j in seq_along(answer$options)) {
        option = answer$options[[j]]
        option_rows[[length(option_rows) + 1]] = new_row(
          subject_id = subject_id,
          trial_index = scalar_int(answer$trial_index),
          trial_kind = trial_kind,
          option_index = j,
          option_id = scalar_chr(option$id),
          role = scalar_chr(option$role),
          toy_code = scalar_chr(option$toy_code),
          label = scalar_chr(option$label),
          shape = scalar_chr(option$shape),
          color_id = scalar_chr(option$color_id),
          x = scalar_int(option$x),
          y = scalar_int(option$y)
        )
      }
    }
  }

  result = list()
  result$trials = bind_rows(trial_rows)
  result$options = bind_rows(option_rows)
  return(result)
}

extract_memory_block = function(Sessions) {
  answer_rows = list()
  option_rows = list()

  for (session in Sessions) {
    subject_id = scalar_chr(session$pid)
    condition = condition_of(session)
    block = block_of_type(session, "written_memory_page")
    answers = block$answers
    if (length(answers) != 5) stop("Session ", subject_id, " does not have five memory answers.")
    question_ids = vapply(answers, function(answer) scalar_chr(answer$question_id), character(1))
    if (!identical(question_ids[1], "placement_first") || !identical(question_ids[2], "placement_second")) {
      stop("Session ", subject_id, " does not open memory with the two placement questions.")
    }
    if (!setequal(question_ids, MEMORY_QUESTION_IDS)) {
      stop("Session ", subject_id, " has unexpected memory questions.")
    }

    for (answer in answers) {
      scored_correct = identical(scalar_lgl(answer$correct), TRUE)
      if (scored_correct != (scalar_chr(answer$selected) == scalar_chr(answer$correct_option_id))) {
        stop("Session ", subject_id, " memory score does not match the selected option on ", answer$question_id, ".")
      }
      answer_rows[[length(answer_rows) + 1]] = new_row(
        subject_id = subject_id,
        condition_label = condition$label,
        condition_weight = condition$weight,
        assignment_pool = condition$pool,
        trial_index = scalar_int(answer$trial_index),
        trial_kind = scalar_chr(answer$trial_kind),
        question_id = scalar_chr(answer$question_id),
        page_id = scalar_chr(answer$page_id),
        place = scalar_chr(answer$place),
        response_ms = scalar_dbl(answer$response_ms),
        selected = scalar_chr(answer$selected),
        selected_role = scalar_chr(answer$selected_role),
        selected_fennimal = scalar_chr(answer$selected_fennimal),
        selected_toy_code = scalar_chr(answer$selected_toy_code),
        correct = scalar_lgl(answer$correct),
        correct_option_id = scalar_chr(answer$correct_option_id),
        correct_fennimal = scalar_chr(answer$correct_fennimal),
        correct_toy_code = scalar_chr(answer$correct_toy_code),
        target_fennimal = scalar_chr(answer$target_fennimal),
        target_fennimal_name = scalar_chr(answer$target_fennimal_name),
        target_box = scalar_chr(answer$target_box),
        target_box_code = scalar_chr(answer$target_box_code),
        stars_earned = scalar_dbl(answer$stars_earned)
      )

      if (is.null(answer$options) || length(answer$options) == 0) {
        stop("Session ", subject_id, " memory question ", answer$question_id, " has no options.")
      }
      for (j in seq_along(answer$options)) {
        option = answer$options[[j]]
        option_rows[[length(option_rows) + 1]] = new_row(
          subject_id = subject_id,
          trial_index = scalar_int(answer$trial_index),
          question_id = scalar_chr(answer$question_id),
          option_index = j,
          option_id = scalar_chr(option$id),
          role = scalar_chr(option$role),
          kind = scalar_chr(option$kind),
          position = scalar_int(option$position),
          fennimal_id = scalar_chr(option$fennimal_id),
          toy_id = scalar_chr(option$toy_id),
          toy_code = scalar_chr(option$toy_code)
        )
      }
    }
  }

  result = list()
  result$answers = bind_rows(answer_rows)
  result$options = bind_rows(option_rows)
  return(result)
}

extract_attention_events = function(Sessions) {
  rows = list()
  for (session in Sessions) {
    subject_id = scalar_chr(session$pid)
    attention = session$attentionData
    if (is.null(attention)) stop("Session ", subject_id, " has no attentionData.")
    event_lists = list(
      idle = attention$IdleEvents,
      window_out = attention$OutFocusEvents
    )
    for (event_type in names(event_lists)) {
      events = event_lists[[event_type]]
      if (is.null(events)) next
      for (i in seq_along(events)) {
        event = events[[i]]
        rows[[length(rows) + 1]] = new_row(
          subject_id = subject_id,
          event_type = event_type,
          event_index = i,
          start_s = scalar_dbl(event$start),
          duration_s = scalar_dbl(event$dur)
        )
      }
    }
  }
  bind_rows(rows)
}

check_unique_ids = function(subject_id, label) {
  if (anyNA(subject_id)) stop(label, " has a missing subject_id.")
  if (anyDuplicated(subject_id)) stop(label, " has a duplicate subject_id.")
}

check_known_ids = function(subject_id, known_ids, label) {
  unknown = setdiff(unique(subject_id), known_ids)
  if (length(unknown) > 0) {
    stop(label, " contains subject_id values that are not in Participants.")
  }
}

check_rows_per_id = function(subject_id, known_ids, expected_n, label) {
  check_known_ids(subject_id, known_ids, label)
  counts = table(subject_id)
  if (length(counts) != length(known_ids) || any(counts != expected_n)) {
    stop(label, " does not have ", expected_n, " rows for every participant.")
  }
}

check_option_keys = function(Trials, Options, label) {
  trial_key = paste(Trials$subject_id, Trials$trial_index, sep = "\t")
  option_key = paste(Options$subject_id, Options$trial_index, sep = "\t")
  if (length(setdiff(unique(option_key), trial_key)) > 0) {
    stop(label, " has options with no matching trial.")
  }
  if (length(setdiff(trial_key, unique(option_key))) > 0) {
    stop(label, " has a trial with no options.")
  }
}

check_condition_agrees = function(Participants, Trials, label) {
  compared = merge(
    Trials[, c("subject_id", "condition_label")],
    Participants[, c("subject_id", "condition_label")],
    by = "subject_id",
    suffixes = c("_trial", "_participant")
  )
  if (nrow(compared) != nrow(Trials)) stop(label, " did not match every row to a participant.")
  if (any(compared$condition_label_trial != compared$condition_label_participant)) {
    stop(label, " condition_label disagrees with Participants.")
  }
}

check_attention_totals = function(Participants, AttentionEvents) {
  for (i in seq_len(nrow(Participants))) {
    subject_id = Participants$subject_id[i]
    idle = AttentionEvents$duration_s[
      AttentionEvents$subject_id == subject_id & AttentionEvents$event_type == "idle"
    ]
    idle_total = if (length(idle) == 0) 0 else sum(idle)
    if (idle_total != Participants$total_time_idle_s[i]) {
      stop("Session ", subject_id, " idle events do not sum to total_time_idle_s.")
    }

    window_total = Participants$total_time_window_out_s[i]
    if (!is.na(window_total)) {
      durations = AttentionEvents$duration_s[
        AttentionEvents$subject_id == subject_id &
          AttentionEvents$event_type == "window_out" &
          !is.na(AttentionEvents$duration_s)
      ]
      known_total = if (length(durations) == 0) 0 else sum(durations)
      if (known_total != window_total) {
        stop("Session ", subject_id, " window-out events do not sum to total_time_window_out_s.")
      }
    }
  }
}

check_pilot_tables = function(Participants, Fennimals, PhaseTimestamps, TourVisits,
                              WarehouseTrials, PostcardTrials, BeliefTrials, BeliefOptions,
                              MemoryAnswers, MemoryOptions, AttentionEvents) {
  check_unique_ids(Participants$subject_id, "Participants")
  known_ids = Participants$subject_id
  check_rows_per_id(Fennimals$subject_id, known_ids, 3, "Fennimals")
  check_rows_per_id(PhaseTimestamps$subject_id, known_ids, length(PHASE_SEQUENCE), "PhaseTimestamps")
  check_rows_per_id(TourVisits$subject_id, known_ids, 3, "TourVisits")
  check_rows_per_id(WarehouseTrials$subject_id, known_ids, 5, "WarehouseTrials")
  check_rows_per_id(PostcardTrials$subject_id, known_ids, 6, "PostcardTrials")
  check_rows_per_id(BeliefTrials$subject_id, known_ids, length(BELIEF_TRIAL_SEQUENCE), "BeliefTrials")
  check_rows_per_id(MemoryAnswers$subject_id, known_ids, 5, "MemoryAnswers")
  check_known_ids(AttentionEvents$subject_id, known_ids, "AttentionEvents")
  check_option_keys(BeliefTrials, BeliefOptions, "BeliefOptions")
  check_option_keys(MemoryAnswers, MemoryOptions, "MemoryOptions")
  check_condition_agrees(Participants, BeliefTrials, "BeliefTrials")
  check_condition_agrees(Participants, MemoryAnswers, "MemoryAnswers")
  check_attention_totals(Participants, AttentionEvents)

  belief_rows = BeliefTrials[BeliefTrials$trial_kind == "belief", ]
  if (nrow(belief_rows) != length(known_ids)) stop("Expected one belief trial per participant.")
  if (anyNA(belief_rows$belief_response_class)) stop("A belief trial is missing belief_response_class.")
  other_rows = BeliefTrials[BeliefTrials$trial_kind != "belief", ]
  if (any(!is.na(other_rows$belief_response_class))) {
    stop("belief_response_class is filled on a trial that is not the belief question.")
  }
}

write_pilot_csv = function(Table, path) {
  write.csv(Table, path, row.names = FALSE, fileEncoding = "UTF-8")
  cat(basename(path), " ", nrow(Table), " rows\n", sep = "")
}

### Main analysis ----

Sessions = read_sessions(RAW_JSON)

Participants = extract_participants(Sessions)
Fennimals = extract_fennimals(Sessions)
PhaseTimestamps = extract_phase_timestamps(Sessions)
TourVisits = extract_tour_visits(Sessions)
WarehouseTrials = extract_warehouse_trials(Sessions)
PostcardTrials = extract_postcard_trials(Sessions)
BeliefBlock = extract_belief_block(Sessions)
BeliefTrials = BeliefBlock$trials
BeliefOptions = BeliefBlock$options
MemoryBlock = extract_memory_block(Sessions)
MemoryAnswers = MemoryBlock$answers
MemoryOptions = MemoryBlock$options
AttentionEvents = extract_attention_events(Sessions)

check_pilot_tables(
  Participants, Fennimals, PhaseTimestamps, TourVisits,
  WarehouseTrials, PostcardTrials, BeliefTrials, BeliefOptions,
  MemoryAnswers, MemoryOptions, AttentionEvents
)

dir.create(OUTPUT_DIR, recursive = TRUE, showWarnings = FALSE)
write_pilot_csv(Participants, file.path(OUTPUT_DIR, "Participants.csv"))
write_pilot_csv(Fennimals, file.path(OUTPUT_DIR, "Fennimals.csv"))
write_pilot_csv(PhaseTimestamps, file.path(OUTPUT_DIR, "PhaseTimestamps.csv"))
write_pilot_csv(TourVisits, file.path(OUTPUT_DIR, "TourVisits.csv"))
write_pilot_csv(WarehouseTrials, file.path(OUTPUT_DIR, "WarehouseTrials.csv"))
write_pilot_csv(PostcardTrials, file.path(OUTPUT_DIR, "PostcardTrials.csv"))
write_pilot_csv(BeliefTrials, file.path(OUTPUT_DIR, "BeliefTrials.csv"))
write_pilot_csv(BeliefOptions, file.path(OUTPUT_DIR, "BeliefOptions.csv"))
write_pilot_csv(MemoryAnswers, file.path(OUTPUT_DIR, "MemoryAnswers.csv"))
write_pilot_csv(MemoryOptions, file.path(OUTPUT_DIR, "MemoryOptions.csv"))
write_pilot_csv(AttentionEvents, file.path(OUTPUT_DIR, "AttentionEvents.csv"))

# One belief question per participant. Rows are conditions, columns are response classes.
BeliefResponses = BeliefTrials[BeliefTrials$trial_kind == "belief", ]
cat("\nBelief responses:\n")
print(table(BeliefResponses$condition_label, BeliefResponses$belief_response_class))
