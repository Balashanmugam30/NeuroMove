# Dataset provenance and recovery

## Primary corpus

[BCI Competition IV 2b](https://www.bbci.de/competition/iv/desc_2b.pdf) describes nine subjects, two screening and three feedback sessions per subject. Three bipolar EEG channels near C3, Cz and C4 and three EOG channels were recorded at 250 Hz. The task is left versus right hand imagery. The [competition portal](https://www.bbci.de/competition/iv/) describes competition data access, acknowledgment and publication obligations. This is a retrospective labeled subset evaluation. Do not submit or compare it as a blind competition result.

We used the MATLAB distribution of [BNCI 004-2014](https://bnci-horizon-2020.eu/database/data-sets), Institute for Knowledge Discovery, Graz University of Technology, attributed under CC BY-ND 4.0. Cite Leeb and colleagues and the source database in any publication. Review terms before any redistribution. Direct Graz transfer stalled. We obtained the six T/E files for public pseudonyms B01–B03 via [EEGDash at the pinned revision](https://huggingface.co/datasets/EEGDash/eeg-mi-datasets/tree/9cb977507faaecfb2bbfe5a6b52ee3f829fe54ea/BNCI2014_004). Digests match that mirror's LFS objects. This verifies consistency with the mirror, with no independent byte comparison against a fresh Graz download. The [MOABB dataset description](https://moabb.neurotechx.com/docs/generated/moabb.datasets.BNCI2014_004.html) identifies the BNCI distribution. The pinned MOABB converter handles MATLAB indexing and conversion to volts. We verify event markers against the MAT trial array, labels 1 and 2, session counts, sampling rate and trial length. The analysis converts EEG back to µV and excludes EOG.

## Secondary corpus

[Schalk, EEG Motor Movement/Imagery Dataset v1.0.0, PhysioNet](https://physionet.org/content/eegmmidb/1.0.0/) · [DOI](https://doi.org/10.13026/C28G6P) · ODC-By 1.0. Cite Schalk et al. and Goldberger et al. The catalog covers 109 subjects, 14 EDF runs each, 64 EEG channels at 160 Hz. The evaluation used S001–S005, runs 04, 08 and 12 for imagined left and right fist movements (T1 and T2). R01 supplied separate eyes-open baseline windows. R02 is eyes closed. Runs 03/07/11 use executed fists, 05/09/13 executed bilateral fists or feet and 06/10/14 imagined bilateral fists or feet. Those tasks never enter the binary benchmark. Preserve raw T0 rest and unmapped annotations. MNE standardizes electrode names. The matching names across corpora do not establish equal reference, amplifier behavior, montage or equivalence to NPG Lite.

## Provenance boundary

| Origin | Meaning in NM-01 |
|---|---|
| AUTHENTIC_PUBLIC_DATASET | Verified, supported public file with matching loader and metadata |
| AUTHENTIC_LOCAL_RECORDING | Reserved for an approved, documented future recording |
| SYNTHETIC_TEST_DATA | Generated fixtures, illustrative analytics, signal corruption tests |
| SIMULATED_TELEMETRY | Virtual controller, pose, distance, status and derived events |
| LIVE_DEVICE_DATA | Reserved for future verified acquisition |
| UNKNOWN_OR_UNVERIFIED | Unrecognized, missing or disputed evidence, excluded from research |

Integrity, scientific validity and deployment eligibility are independent. A matching checksum cannot promote a generated waveform. Synthetic test scores stay outside the public registry. Legacy compatibility fields such as RECORDED alone cannot establish provenance. The original acquisition bridge can report quality and abstention only. Replay inference and quality events carry their own signal origin within a simulated session.

## Acquisition and audit trail

From a clean checkout follow [reproduction](SCIENTIFIC_VALIDATION.md). First use requires network access and local cache space. The BNCI loader uses two connection retries, size bounds, temporary staging and pinned SHA-256 values in services/core/neuromove/foundation/bnci.json. The PhysioNet loader uses MNE's versioned EEGBCI checksum registry, an allowlisted recording ID, directory containment and a digest check before reading EDF. Missing or corrupt files and failed transfers are explicit failures. An intact file can be reused offline. Retry an interrupted transfer by reissuing the same request. Preserve a mismatched file separately for review before provisioning a clean cache.

The ignored cache under data/cache holds bnci004, physionet-eegbci, upstream MNE cache and nm01-models. No raw recording or learned weights belong in Git. [Machine-readable manifest](../reports/NM-01/scientific/benchmark.json) records URLs, revision, observed cache modification times in UTC, file names, pseudonyms, hashes, rates, units, class order, channels, processing parameters and per-partition trial identifiers. Cache timestamps are acquisition proxies and can change on copy. B01.4.0 means subject B01, fourth session, trial zero. PhysioNet identifiers include recording, run and annotation index. See also GET /api/datasets/physionet-eegbci/manifest for local catalog status. Catalog size is independent of the number downloaded.

Migration 019 adds a read-only historical_dataset_review view identifying legacy database rows as unverified. It never rewrites files or certifications. Ignore old placeholder EDF/NPY pairs, legacy synthetic markers and unverified derived models during evidence selection. Re-ingest from a verified source and recompute derivatives. The portable projection is digest-bound to the measured result. Keep local directories private and exclude them from shared or cloud-synced locations where consent would require it.

## Future local contract

Before recording require documented consent, withdrawal and deletion procedures, an approved purpose and retention period, pseudonym and separate identity key, session and trial IDs, task instructions, rest intervals, event clock, cue and actual onset, device and firmware, channel order, electrode positions, reference and ground, sampling rate, gain, units, clock offsets, dropouts and quality flags. Store raw samples and metadata separately under restricted local access with encryption and deletion controls appropriate to the approved protocol. Preserve original bytes, source hash and processing lineage. Do not upload identifiable recordings or mix trials from one session into independent test groups. No personal acquisition was performed.
