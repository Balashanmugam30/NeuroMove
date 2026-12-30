# Scientific validation · NM-01

## Reproduce on CPU

Use a separate clean checkout with Python 3.13.6 and the repository lock. The benchmark requires the optional scientific stack. Allow space for its CPU packages, verified public recordings and local checkpoints. Run from the root in PowerShell.

```powershell
uv sync --frozen --extra dev
uv pip install --python .venv/Scripts/python.exe -r scripts/nm01-requirements.txt
$env:PYTHONPATH = "services/core"
$env:OPENBLAS_NUM_THREADS = "1"
$env:OMP_NUM_THREADS = "1"
.venv/Scripts/python -m neuromove.foundation.benchmark --smoke
.venv/Scripts/python -m neuromove.foundation.benchmark
.venv/Scripts/python -m scripts.nm01_verify
.venv/Scripts/python -m pytest services/core/tests/test_nm01.py -q
```

Use the virtual environment executable directly after installing optional packages. A new exact sync can remove extras. Preserve existing evidence before rerunning. The scripts replace their local outputs. The full run provisions the three JSON projections for public replay. The smoke pass checks all six families on B01 session 1, with two epochs for EEGNet. It neither selects nor deploys a model. [Smoke results](../reports/NM-01/scientific/smoke.json) and [full results](../reports/NM-01/scientific/benchmark.json) include versions, partition IDs, digests and timing. Seed 422, one Torch thread, deterministic Torch algorithms, no GPU dependence. Absolute timings, serialization digests and floating point details can vary across hosts. No exact repeated-training assertion is made.

## Inputs and protocol

See [source and file integrity](DATASET_PROVENANCE.md). Use left imagery as 0 and right imagery as 1. Select C3, Cz, C4 in that order, preserving native references and rates. Each accepted trial yields one non-overlapping two-second window. For Graz take [4,6) seconds from the trial start, one second after the cue. For PhysioNet take [1,3) seconds after T1/T2 onset. Drop flagged Graz trials. Screen both datasets using the same fixed signal rules, independent of labels. Do not impute missing channels or resample. EEGNet sees broadband windows and training-only channel normalization. Classical spatial models apply causal fourth-order Butterworth band-pass SOS per trial after subtracting its first sample. This permits startup transients but prevents access to later samples. No notch or ICA is fitted to pooled data. The separately accessible zero-phase DSP tools are for offline inspection.

The quality inspector checks finite samples, peak magnitude, repeated extrema, flat channels, first differences, line-band power and broadband high-frequency power. Among the heuristic thresholds are span below 0.5 µV, peak above 150 µV, differences above 90 µV, 50/60 Hz ±1 Hz above 35% or power above 35 Hz exceeding 60%. These are conservative engineering heuristics. Rejections can change the effective population. No quality percentage or clinical interpretation is inferred. See foundation/signal.py for exact comparison rules.

| Protocol | Train | Early stop | Sigmoid fit | Final test | Excluded |
|---|---:|---:|---:|---:|---:|
| B01 across sessions | 200 | 65 | 59 | 228 | 168 |
| B02 across sessions | 198 | 69 | 62 | 245 | 106 |
| B03 across sessions | 178 | 64 | 54 | 230 | 194 |
| B01 within session | 57 | 11 | 17 | 17 | 18 |
| Held subject B03 | 324 | 98 | 231 | 296 | 251 |
| PhysioNet across runs | 31 | 24 | 15 | 40 | 115 |

- Across sessions, train on sessions 1–2. Divide session 3 by original trial index at 80 for early stopping and calibration. Keep sessions 4 and 5 untouched until test.
- Within session, use chronological boundaries 66, 80, 100 on B01 session 1 before quality exclusion. The final 17 examples are too few to establish reliability.
- Across subjects, restrict to sessions 1–3. Train on B01, stop on B02 session 1, calibrate on B02 sessions 2–3 and test on B03. This is one held participant.
- Across runs, pool the same five subjects, train on R04, stop on R08 of S001–S002, calibrate on R08 of S003–S005 and test on R12. This assesses run transfer within a known cohort. The QC exclusion count is large relative to retained trials.

Each family receives identical partitions per comparison. Spatial filters, covariance reference, scaling and weights are learned exclusively on training inputs. Both classes must occur in every retained partition. The splitter rejects reused trial IDs. No overlap exists between the roles of any one protocol. Protocols reuse some trials across separate experiments, so their results cannot be pooled as independent replications. No hyperparameter sweep, model promotion or threshold fitting used test results.

## How to read the evidence

Accuracy, balanced accuracy, macro F1, precision, recall, confusion and per-group results use the raw classifier's binary decision. A separate logistic sigmoid fitted on held-out scores estimates P(right). Report Brier loss, five equal-width probability bins with counts, mean predicted probability and observed right frequency, and weighted absolute calibration error (ECE). Calibration can invert a weak raw margin. Accepted accuracy uses the calibrated decision, which can differ from the raw one. The calibration object's Brier value is a diagnostic on the stopping partition. The top-level trial metrics are from the final test partition. The model's counts field refers to training examples. See split IDs for the separate sigmoid sample. No claim that sigmoid is superior to isotonic or temperature scaling.

Use 0.75 as a fixed exploratory confidence threshold. Coverage is the fraction meeting that threshold before temporal gates. When none qualify, accepted accuracy is null. Neither a successful fit nor high balanced accuracy guarantees usable coverage. Timings separate fit, batch prediction including probability mapping and mean batch cost per trial. Actual replay times for filtering, classification and decision use a monotonic nanosecond counter. Acquisition and physical communication times are unavailable.

## Calibration, abstention and idle

Missing artifacts return NOT_STARTED. COLLECTING advances to VALIDATING, requiring five retained training trials per class, then TRAINING and EVALUATING. Insufficient data prevents fitting. Failed computations raise and cannot create a new ready projection. Only verified participant-specific cross-session CSP–LDA projections with compatible calibration can enter READY_FOR_REPLAY. Other benchmark entries are EXPIRED for runtime use. Missing or changed artifact, model ID/version, participant, rate, device, origin or channel order prevents use. A synthetic cue exercise has no path to this status.

Replay uses nonoverlapping [3,5) and [5,7) second windows from a verified session 4 trial. This deliberately tests a four-second temporal decision and differs from the single central benchmark window. Their operating accuracy is unvalidated. Missing packets, disconnection, age outside 0–250 ms, bad QC, channel mismatch, missing model, invalid calibration, nonfinite score, low confidence or instability cause abstention. Require two adjacent agreeing windows in one stream with positive separation ≤2200 ms. Changing streams or breaking continuity clears the streak. Four seconds of observation precede any proposal. Only a confirmed left/right proposal can reach virtual arbitration. Its TTL is 300 simulated ms. No online personalization claim follows from offline calibration.

R01 supplied 150 disjoint two-second eyes-open windows over five minutes. Seventy-one were rejected by QC. Across-run models above threshold and successive same-class confirmations were respectively dummy 0/0, CSP–LDA 2/0, CSP–SVM 0/0, filter-bank CSP 8/1, Riemannian 9/3 and EEGNet 0/0. The two nonzero rates are 0.2 and 0.6 confirmed windows per minute of total recording. Adjacent confirmations may belong to one episode. These are potential false activations, with no controller attached. A short offline rest screen cannot establish asynchronous idle detection, safe continuous operation or performance on the Graz models.
