"""Verify measured benchmark evidence against the local public files and model cache."""

import hashlib
import json
import time

from neuromove.foundation.corpus import CACHE, REPORT, digest


def verify():
    started = time.perf_counter()
    doc = json.loads((REPORT / "benchmark.json").read_text())
    assert doc["smoke"] is False and len(doc["files"]) == 26
    for item in doc["files"]:
        assert item["provenance"] == "AUTHENTIC_PUBLIC_DATASET"
        base = "bnci004" if item["rate"] == 250 else "physionet-eegbci/" + item["subject"]
        assert digest(CACHE / base / item["file"]) == item["sha256"]
    assert len(doc["results"]) == 36
    portable = 0
    for key, split in doc["splits"].items():
        ids = [i for part in split.values() for i in part]
        assert len(ids) == len(set(ids))
        cohort = [r for r in doc["results"] if r["id"].startswith(key + "-")]
        assert len(cohort) == len({r["model"] for r in cohort}) == 6
        for row in cohort:
            assert row["provenance"] == "AUTHENTIC_PUBLIC_DATASET"
            assert not row["deployment"] and row["status"] == "experimental"
            assert sum(map(sum, row["confusion"])) == row["n"] == len(split["test"])
            assert sum(b[1] for b in row["bins"]) == row["n"]
            assert sum(g["n"] for g in row["by_group"].values()) == row["n"]
            assert row["model"] != "dummy" or row["balanced_accuracy"] == 0.5
            path = CACHE / "nm01-models" / row["id"]
            assert digest(path.with_suffix(".joblib")) == row["sha256"]
            if "portable_sha256" in row:
                portable += 1
                assert digest(path.with_suffix(".json")) == row["portable_sha256"]
                assert row["calibration"]["state"] == "READY_FOR_REPLAY"
    assert portable == 3
    return {
        "benchmark_sha256": hashlib.sha256(
            (REPORT / "benchmark.json").read_text().encode()
        ).hexdigest(),
        "public_files_checked": len(doc["files"]),
        "disjoint_partitions_checked": len(doc["splits"]),
        "models_and_confusion_totals_checked": len(doc["results"]),
        "portable_projections_checked": portable,
        "seconds": time.perf_counter() - started,
    }


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Verification requires assertions")
    report = verify()
    (REPORT / "integrity.json").write_text(json.dumps(report, indent=2) + "\n")
    print(report)
