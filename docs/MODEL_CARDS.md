# Model cards · version 1

All six families are experimental classifiers for offline left/right motor imagery comparisons. All have deployment disabled. Use [the benchmark registry](../reports/NM-01/scientific/benchmark.json), [evaluation and limitations](SCIENTIFIC_VALIDATION.md) and [measured results](../reports/NM-01/report.md#7-model-competition-results) together. Do not select a model by taking the maximum score on a held-out participant.

| Family | Representation and fixed training policy | Interpretation and limitations |
|---|---|---|
| dummy | Most frequent training class | Sanity check. Balanced accuracy 0.5 on each binary split. No useful discrimination. |
| csp_lda | 8–30 Hz, MNE epoch covariance CSP with 0.1 regularization, three log-power features, least squares LDA with automatic shrinkage | Small, inspectable JSON projection. Chosen for replay parity and limited loading surface. Across-session margins vary by participant. |
| csp_svm | Same CSP, training-only standardization and linear SVC | Margins require probability mapping. Strongest raw PhysioNet run result had zero confidence coverage. |
| fbcsp | Separate CSP per 8–12, 12–18, 18–24 and 24–30 Hz band, feature concatenation and shrinkage LDA | Greater spectral flexibility with more fitted parameters. One confirmed rest window on the five-minute screen. |
| riemann | 8–30 Hz, per-trial OAS covariance, train-fitted Riemannian tangent space, standardization and logistic regression using [pyRiemann](https://github.com/pyRiemann/pyRiemann) | Covariance reference and scale depend on training data. Three confirmed rest windows. |
| eegnet | [EEGNet-inspired](https://pubmed.ncbi.nlm.nih.gov/29932424/) broadband temporal convolution with eight filters, depthwise spatial expansion to 16, separable temporal convolution, batch normalization, ELU, pooling 4 and 8 and dropout 0.4 | Compact PyTorch implementation for three channels. Adam 0.001, binary logits loss, batch 32, at most 32 epochs, patience six, best validation-loss checkpoint. Small training sets and participant variation limit inference. |

Shared input is ordered C3, Cz and C4 in µV, 500 samples per channel for Graz or 320 for PhysioNet. Models are specific to their training rate and protocol. An independent fitted sigmoid accompanies every candidate. Only the cross-session Graz CSP–LDA family is available to the virtual replay adapter. Its selection is an implementation decision, without a claim of clinical or general scientific superiority.

The identifier combines protocol, pseudonym or cohort and family. Each row carries measured metrics, rates, checkpoint byte count and digest, group results, calibration and experimental status. Global fields specify class order, channel order, filters and package versions. Exact training, stop, calibration, rejected and test trials are indexed by protocol and cohort. Timings exclude dataset loading. The local benchmark writes trusted research checkpoints to ignored storage. Do not open arbitrary joblib files. The application reads bounded, digest-verified JSON for public replay. Portable margins are checked against the pipeline on held-out windows and a calibrated probability is checked to absolute tolerance 1e-7.

Evaluate new participants, robust reference mapping, repeated session transfer, independently chosen confidence thresholds and an explicit idle protocol before revisiting selection. No inference about other movements, arbitrary thoughts, continuous control or physical suitability is supported.
