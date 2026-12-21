"""Grade math with no Flask dependencies, so it can be tested on its own."""

# Percent floor, letter, grade points (4.0 scale with thirds, as used at Drexel)
SCALE = [
    (97, "A+", 4.0),
    (93, "A", 4.0),
    (90, "A-", 3.67),
    (87, "B+", 3.33),
    (83, "B", 3.0),
    (80, "B-", 2.67),
    (77, "C+", 2.33),
    (73, "C", 2.0),
    (70, "C-", 1.67),
    (67, "D+", 1.33),
    (60, "D", 1.0),
    (0, "F", 0.0),
]
POINTS = {letter: pts for _, letter, pts in SCALE}
LETTERS = [letter for _, letter, _ in SCALE]


def letter_for(percent):
    for floor, letter, _ in SCALE:
        if percent >= floor:
            return letter
    return "F"


def is_weighted(items):
    """A course is weighted when every graded item has a weight."""
    return bool(items) and all(w for _, _, w in items)


def course_percent(items):
    """Current percent from (score, max_score, weight) tuples.

    Weighted courses average each item by its weight. Otherwise the grade is
    total points earned over total points possible.
    """
    if not items:
        return None
    if is_weighted(items):
        total_weight = sum(w for _, _, w in items)
        return sum(w * s / m for s, m, w in items if m) / total_weight * 100
    possible = sum(m for _, m, _ in items)
    return 100.0 * sum(s for s, _, _ in items) / possible if possible else None


def needed_on_remaining(items, target):
    """Average percent needed on the ungraded weight to finish at `target`.

    Only defined for weighted courses with weight left to earn.
    """
    if not is_weighted(items):
        return None
    used = sum(w for _, _, w in items)
    remaining = 100 - used
    if remaining <= 0:
        return None
    earned = sum(w * s / m for s, m, w in items if m)  # in percent points of the final grade
    return (target - earned) / remaining * 100


def gpa(rows):
    """GPA from (letter, credits) pairs. Returns None with no credits."""
    credits = sum(c for letter, c in rows if letter in POINTS and c)
    if not credits:
        return None
    return sum(POINTS[letter] * c for letter, c in rows if letter in POINTS and c) / credits
