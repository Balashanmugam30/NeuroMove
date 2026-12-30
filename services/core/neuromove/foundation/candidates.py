"""Fixed-budget candidates. Fit every spatial transform exclusively on training trials."""

import copy
from functools import partial
from time import perf_counter

import numpy as np
import torch
from mne.decoding import CSP
from pyriemann.estimation import Covariances
from pyriemann.tangentspace import TangentSpace
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import FeatureUnion, make_pipeline
from sklearn.preprocessing import FunctionTransformer, StandardScaler
from sklearn.svm import LinearSVC
from torch import nn

from .signal import BANDS, bandpass

SEED = 422
EPOCHS = 32
PATIENCE = 6


class EEGNet:
    """Compact EEGNet-style temporal, depthwise spatial and separable temporal convolutions."""

    def __init__(self, rate: int, epochs: int):
        torch.manual_seed(SEED)
        self.epochs = epochs
        self.best_epoch = 0
        self.net = nn.Sequential(
            nn.Conv2d(1, 8, (1, rate // 2 + 1), padding=(0, rate // 4), bias=False),
            nn.BatchNorm2d(8),
            nn.Conv2d(8, 16, (3, 1), groups=8, bias=False),
            nn.BatchNorm2d(16),
            nn.ELU(),
            nn.AvgPool2d((1, 4)),
            nn.Dropout(0.4),
            nn.Conv2d(16, 16, (1, 15), padding=(0, 7), groups=16, bias=False),
            nn.Conv2d(16, 16, 1, bias=False),
            nn.BatchNorm2d(16),
            nn.ELU(),
            nn.AvgPool2d((1, 8)),
            nn.Dropout(0.4),
            nn.Flatten(),
            nn.Linear(16 * (rate * 2 // 32), 1),
        )

    def tensor(self, x):
        return torch.tensor(((x - self.mean) / self.scale)[:, None], dtype=torch.float32)

    def fit(self, x, y, val, labels):
        self.mean = x.mean(axis=(0, 2), keepdims=True)
        self.scale = x.std(axis=(0, 2), keepdims=True).clip(1e-8)
        opt = torch.optim.Adam(self.net.parameters(), lr=0.001)
        loss = nn.BCEWithLogitsLoss()
        train = self.tensor(x)
        target = torch.tensor(y, dtype=torch.float32)
        valid = self.tensor(val)
        truth = torch.tensor(labels, dtype=torch.float32)
        best = np.inf
        checkpoint = None
        for epoch in range(1, self.epochs + 1):
            self.net.train()
            for batch in torch.randperm(len(x)).split(32):
                opt.zero_grad()
                loss(self.net(train[batch]).flatten(), target[batch]).backward()
                opt.step()
            self.net.eval()
            with torch.no_grad():
                score = loss(self.net(valid).flatten(), truth).item()
            if score < best:
                best = score
                self.best_epoch = epoch
                checkpoint = copy.deepcopy(self.net.state_dict())
            if epoch - self.best_epoch >= PATIENCE:
                break
        if checkpoint is None:
            raise ValueError("No finite validation checkpoint")
        self.net.load_state_dict(checkpoint)
        self.net.eval()

    @torch.no_grad()
    def decision_function(self, x):
        return self.net(self.tensor(x)).flatten().numpy()


def candidates(rate: int, smoke: bool):
    def filt(band):
        return FunctionTransformer(partial(bandpass, rate=rate, band=band))

    def spatial():
        return CSP(n_components=3, reg=0.1, log=True, cov_est="epoch")

    def lda():
        return LinearDiscriminantAnalysis(solver="lsqr", shrinkage="auto")

    return {
        "dummy": DummyClassifier(strategy="most_frequent"),
        "csp_lda": make_pipeline(filt(BANDS[0]), spatial(), lda()),
        "csp_svm": make_pipeline(
            filt(BANDS[0]), spatial(), StandardScaler(), LinearSVC(random_state=SEED)
        ),
        "fbcsp": make_pipeline(
            FeatureUnion(
                [(str(i), make_pipeline(filt(b), spatial())) for i, b in enumerate(BANDS[1:])]
            ),
            lda(),
        ),
        "riemann": make_pipeline(
            filt(BANDS[0]),
            Covariances(estimator="oas"),
            TangentSpace(metric="riemann"),
            StandardScaler(),
            LogisticRegression(random_state=SEED),
        ),
        "eegnet": EEGNet(rate, 2 if smoke else EPOCHS),
    }


def run_fit(model, x, y, val, labels):
    started = perf_counter()
    if isinstance(model, EEGNet):
        model.fit(x, y, val, labels)
    else:
        model.fit(x, y)
    return perf_counter() - started


def scores(model, x):
    if isinstance(model, DummyClassifier):
        return model.predict(x) * 2.0 - 1.0
    return model.decision_function(x)
