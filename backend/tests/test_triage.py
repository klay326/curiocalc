"""Tests for the review-queue rules that decide what is not a calculator."""
import pytest

from app.services.triage import not_a_calculator


@pytest.mark.parametrize("model", [
    "TI-2800 Paperless Printer",
    "TI-Nspire Touchpad",
    "TI-Nspire KBD",
    "TI-Nspire KBD EZ-Spot",
    "TI-Nspire V2 KBD EZ-Spot",
    "Personal Learning Tool PLT FHH1",
    "Personal Learning Tool PLT SHH1",
    "Personal Learning Tool PLT SU1",
    "TI-59",
    "Mr. Challenger",
    "le Calcul magique",
])
def test_real_calculators_are_not_flagged(model):
    assert not_a_calculator(model) is None


@pytest.mark.parametrize("model", [
    "PC-100 Printer Cradle",
    "HX-1000 Printer",
    "TI-Nspire CX Docking",
    "Clickpad for TI-Nspire",
    "TI-84 Plus EZ-Spot Keypad for TI-Nspire",
    "TI-Nspire CX Wireless",
    "Personal Learning Tool PLT DS1",
    "Personal Learning Tool PLT VIEW",
    "Calculator-Based Ranger",
])
def test_accessories_are_flagged(model):
    assert not_a_calculator(model) == "accessory"


def test_organizers_and_scraped_text_are_flagged():
    assert not_a_calculator("PocketMate 100") == "organizer / PDA"
    assert not_a_calculator("in the United States reveals a complex design") == "scraped text, not a model name"
