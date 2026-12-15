"""Slow down password guessing against a single account.

The web app talks to the API from its own server, so every browser shares one
client IP from the API's point of view. Limiting by IP would lock everyone out
together, so failed sign-ins are counted per email address instead. Counts live
in process memory: good enough for a single API instance, and they reset on
restart rather than ever locking a person out permanently.
"""

import time
from collections import deque
from threading import Lock

from agentguard_api.services.errors import RateLimitError

MAX_FAILURES = 8
WINDOW_SECONDS = 15 * 60


class LoginThrottle:
    def __init__(self, max_failures: int = MAX_FAILURES, window_seconds: int = WINDOW_SECONDS):
        self.max_failures = max_failures
        self.window_seconds = window_seconds
        self._failures: dict[str, deque[float]] = {}
        self._lock = Lock()

    @staticmethod
    def _key(email: str) -> str:
        return email.strip().lower()

    def _recent(self, key: str, now: float) -> deque[float]:
        attempts = self._failures.setdefault(key, deque())
        while attempts and now - attempts[0] > self.window_seconds:
            attempts.popleft()
        return attempts

    def check(self, email: str) -> None:
        now = time.monotonic()
        with self._lock:
            attempts = self._recent(self._key(email), now)
            if len(attempts) >= self.max_failures:
                retry_in = int(self.window_seconds - (now - attempts[0])) + 1
                minutes = max(1, round(retry_in / 60))
                raise RateLimitError(
                    f"Too many failed sign-in attempts. Try again in about {minutes} "
                    f"minute{'s' if minutes != 1 else ''}.",
                    metadata={"retry_after_seconds": retry_in},
                )

    def record_failure(self, email: str) -> None:
        now = time.monotonic()
        with self._lock:
            self._recent(self._key(email), now).append(now)

    def reset(self, email: str) -> None:
        with self._lock:
            self._failures.pop(self._key(email), None)


login_throttle = LoginThrottle()
