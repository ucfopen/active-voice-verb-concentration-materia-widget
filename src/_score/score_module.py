from scoring.module import ScoreModule


class ConcentrationScoreModule(ScoreModule):
    """Award full credit for completion; turns and misses are informational."""

    def check_answer(self, log):
        # This widget reports a single completion score, not question answers.
        return 0

    def calculate_score(self):
        # Completion is confirmed by the widget-end log (or the play record in
        # score previews). Never use a client-submitted final score as the grade.
        completed = self.finished or self.play.is_complete
        self.calculated_percent = 100.0 if completed else 0.0

    def get_overview_items(self):
        # Keep the report focused on the result instead of emphasizing deductions.
        return [{"message": "Final score", "value": self.calculated_percent}]

    def get_score_details(self):
        # ScoreCore passes `details[0].table` to custom score screens. Provide
        # one summary row so the custom screen can display the server score,
        # without exposing a question-by-question deductions table.
        score = self.calculated_percent
        return [
            {
                "title": "game result",
                "headers": ["result"],
                "table": [
                    {
                        "data": ["Final score"],
                        "data_style": ["summary"],
                        "score": score,
                        "complete": self.play.is_complete,
                        "feedback": None,
                        "type": "concentration_summary",
                        "style": self.get_detail_style(score),
                        "tag": "div",
                        "symbol": "%",
                        "graphic": "score",
                        "display_score": True,
                    }
                ],
            }
        ]
