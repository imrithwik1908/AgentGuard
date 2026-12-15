import pytest

from agentguard_api.services.errors import RateLimitError
from agentguard_api.services.login_throttle import LoginThrottle


def test_blocks_after_repeated_failures_for_same_email():
    throttle = LoginThrottle(max_failures=3, window_seconds=60)
    for _ in range(3):
        throttle.check("Person@Example.com")
        throttle.record_failure("person@example.com")
    with pytest.raises(RateLimitError):
        throttle.check("person@example.com")
    # Other accounts are unaffected.
    throttle.check("someone-else@example.com")


def test_successful_login_clears_failures():
    throttle = LoginThrottle(max_failures=2, window_seconds=60)
    throttle.record_failure("a@example.com")
    throttle.reset("a@example.com")
    throttle.record_failure("a@example.com")
    throttle.check("a@example.com")
