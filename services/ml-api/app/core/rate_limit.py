"""Process-local rate limiter (not distributed — document limitations)."""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request, status

from app.core.config import get_settings


class ProcessLocalRateLimiter:
    """
    Sliding-window counter keyed by client identity (IP or service header).

    Limitations:
    - In-process only (not shared across workers/replicas)
    - Resets on process restart
    - Suitable for basic abuse protection, not production multi-node enforcement
    """

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, *, limit: int, window_seconds: int) -> None:
        now = time.monotonic()
        with self._lock:
            q = self._hits[key]
            cutoff = now - window_seconds
            while q and q[0] < cutoff:
                q.popleft()
            if len(q) >= limit:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail={
                        "error": "rate_limited",
                        "message": "Too many requests. Try again later.",
                    },
                )
            q.append(now)


_limiter = ProcessLocalRateLimiter()


def enforce_rate_limit(request: Request) -> None:
    settings = get_settings()
    if not settings.rate_limit_enabled:
        return
    # Prefer correlation of authenticated service calls by remote host.
    client = request.client.host if request.client else "unknown"
    _limiter.check(
        client,
        limit=settings.rate_limit_requests,
        window_seconds=settings.rate_limit_window_seconds,
    )
