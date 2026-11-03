from relatix_backend.core.security import token_matches


def test_token_matches_exact_value() -> None:
    assert token_matches("a" * 64, "a" * 64) is True


def test_token_rejects_missing_or_wrong_value() -> None:
    assert token_matches(None, "a" * 64) is False
    assert token_matches("", "a" * 64) is False
    assert token_matches("b" * 64, "a" * 64) is False


def test_token_comparison_handles_unicode_without_error() -> None:
    assert token_matches("tökén", "token") is False
