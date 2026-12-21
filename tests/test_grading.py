import pytest

import grading


def test_letter_boundaries():
    assert grading.letter_for(97) == "A+"
    assert grading.letter_for(93) == "A"
    assert grading.letter_for(92.99) == "A-"
    assert grading.letter_for(59.9) == "F"


def test_points_based_when_any_weight_missing():
    items = [(45, 50, None), (8, 10, 10)]
    assert grading.course_percent(items) == pytest.approx(53 / 60 * 100)
    assert grading.needed_on_remaining(items, 90) is None


def test_weighted_average_and_needed():
    items = [(90, 100, 20), (80, 100, 30)]  # 18 + 24 = 42 points of 50 graded
    assert grading.course_percent(items) == pytest.approx(84.0)
    # 90 target needs 48 more points from the remaining 50% -> 96%
    assert grading.needed_on_remaining(items, 90) == pytest.approx(96.0)


def test_needed_is_none_when_everything_graded():
    assert grading.needed_on_remaining([(90, 100, 60), (80, 100, 40)], 90) is None


def test_gpa_weights_by_credits():
    assert grading.gpa([("A", 3), ("B", 4)]) == pytest.approx((12 + 12) / 7)
    assert grading.gpa([]) is None
