import importlib.util
import sys
import types
import unittest
from pathlib import Path


class StubScoreModule:
    def __init__(self, play):
        self.play = play
        self.qset = play.qset.get_data()
        self.finished = play.finished
        self.calculated_percent = 0

    @staticmethod
    def get_detail_style(score):
        return "full-value" if score == 100 else "partial-value"


scoring_package = types.ModuleType("scoring")
scoring_package.__path__ = []
scoring_module = types.ModuleType("scoring.module")
scoring_module.ScoreModule = StubScoreModule
sys.modules.setdefault("scoring", scoring_package)
sys.modules["scoring.module"] = scoring_module

module_path = Path(__file__).parents[1] / "src" / "_score" / "score_module.py"
spec = importlib.util.spec_from_file_location("concentration_score_module", module_path)
score_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(score_module)


class FakeQset:
    def __init__(self, settings, wrapped=False):
        self.data = {"options": {"settings": settings}}
        self.payload = {"version": 2, "data": self.data} if wrapped else self.data

    def get_data(self):
        return self.payload


class FakePlay:
    def __init__(self, settings, complete=True, finished=True, wrapped=False):
        self.qset = FakeQset(settings, wrapped=wrapped)
        self.is_complete = complete
        self.finished = finished


class ConcentrationScoreModuleTests(unittest.TestCase):
    def test_completed_play_gets_full_credit_even_with_legacy_miss_settings(self):
        scorer = score_module.ConcentrationScoreModule(
            FakePlay(
                {
                    "scoringMode": "attempts",
                    "freeMismatchesPerPair": 1,
                    "pairsPerLevel": [3, 4],
                }
            )
        )

        scorer.calculate_score()

        self.assertEqual(scorer.calculated_percent, 100.0)

    def test_incomplete_play_receives_zero(self):
        scorer = score_module.ConcentrationScoreModule(
            FakePlay({"scoringMode": "attempts", "pairsPerLevel": [3]}, complete=False, finished=False)
        )

        scorer.calculate_score()

        self.assertEqual(scorer.calculated_percent, 0.0)

    def test_score_report_shows_the_result_without_a_deduction_breakdown(self):
        scorer = score_module.ConcentrationScoreModule(
            FakePlay({"scoringMode": "attempts", "pairsPerLevel": [3]})
        )
        scorer.calculated_percent = 80.0

        self.assertEqual(
            scorer.get_overview_items(),
            [{"message": "Final score", "value": 80.0}],
        )
        details = scorer.get_score_details()
        self.assertEqual(len(details), 1)
        self.assertEqual(details[0]["headers"], ["result"])
        self.assertEqual(details[0]["table"][0]["score"], 80.0)
        self.assertEqual(details[0]["table"][0]["data"], ["Final score"])
        self.assertTrue(details[0]["table"][0]["complete"])


if __name__ == "__main__":
    unittest.main()
