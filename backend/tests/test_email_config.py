"""The site must not claim an email was sent when SMTP isn't set up."""
import pytest
from fastapi import HTTPException

from app.api.v1.auth import _require_email
from app.config import settings
from app.services.email import email_configured


def _smtp(monkeypatch, host="smtp.example.com", user="u", password="p"):
    monkeypatch.setattr(settings, "SMTP_HOST", host)
    monkeypatch.setattr(settings, "SMTP_USER", user)
    monkeypatch.setattr(settings, "SMTP_PASSWORD", password)


@pytest.mark.parametrize("missing", ["host", "user", "password"])
def test_missing_setting_means_not_configured(monkeypatch, missing):
    _smtp(monkeypatch, **{missing: ""})
    assert email_configured() is False
    with pytest.raises(HTTPException) as exc:
        _require_email()
    assert exc.value.status_code == 503


def test_complete_settings_are_configured(monkeypatch):
    _smtp(monkeypatch)
    assert email_configured() is True
    _require_email()
