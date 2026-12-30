import json
from unittest import IsolatedAsyncioTestCase, TestCase
from unittest.mock import AsyncMock

from .course import CourseInput, candidates_for, local_course, recommend, validate_order


class CourseTest(TestCase):
    def test_saved_candidate_outranks_similar_closer_stop_within_route_limits(self):
        anchor = {"id": "a", "name": "Anchor", "group": "food", "lat": 37.58, "lng": 126.98}
        close = {"id": "b", "name": "Cafe", "group": "cafe", "lat": 37.581, "lng": 126.98}
        saved = {"id": "c", "name": "Saved cafe", "group": "cafe", "lat": 37.584, "lng": 126.98}
        data = CourseInput(anchor="a", candidates=["b"], preferred=["missing", "c"], day="2026-12-05",
                           start="14:00", minutes=100, budget=50000)
        _, allowed = candidates_for(data, {"a": anchor, "b": close, "c": saved}, [])
        self.assertEqual(list(allowed), ["c", "b"])
        self.assertEqual(local_course(data, anchor, allowed)["ids"], ["a", "c"])

    def test_distant_unknown_duplicate_and_over_time_ids_are_rejected(self):
        records = {"a": {"id": "a", "name": "Anchor", "lat": 37.58, "lng": 126.98},
                   "b": {"id": "b", "name": "Cafe", "lat": 37.581, "lng": 126.98},
                   "far": {"id": "far", "name": "Far", "lat": 37.62, "lng": 126.98}}
        data = CourseInput(anchor="a", candidates=["b", "far", "unknown"], day="2026-12-05",
                           start="14:00", minutes=180, budget=50000)
        anchor, allowed = candidates_for(data, records, [])
        self.assertEqual(list(allowed), ["b"])
        for order, minutes in ((["unknown"], 180), (["b", "b"], 180), (["b"], 45)):
            with self.assertRaises(ValueError):
                validate_order({"ids": order}, anchor, allowed, minutes)

    def test_model_reason_is_not_shown_if_place_types_are_not_diverse(self):
        anchor = {"id": "a", "name": "A", "group": "cafe", "lat": 37.58, "lng": 126.98}
        close = {"id": "b", "name": "B", "group": "cafe", "lat": 37.581, "lng": 126.98}
        result = validate_order({"ids": ["b"], "reason": "varied_stops"}, anchor, {"b": close}, 180)
        self.assertNotIn("서로 다른", result["reason"])
        result = validate_order({"ids": ["b"], "reason": "varied_stops"}, anchor, {"b": {**close, "group": "food"}}, 180)
        self.assertIn("서로 다른", result["reason"])

    def test_longer_order_is_reversed_and_local_fallback_is_diverse(self):
        anchor = {"id": "a", "name": "Anchor", "group": "food", "lat": 37.580, "lng": 126.98}
        close = {"id": "b", "name": "Cafe", "group": "cafe", "lat": 37.581, "lng": 126.98}
        farther = {"id": "c", "name": "Gallery", "group": "exhibition", "lat": 37.590, "lng": 126.98}
        data = CourseInput(anchor="a", candidates=[], day="2026-12-05", start="14:00", minutes=180, budget=50000)
        allowed = {"c": farther, "b": close}
        result = validate_order({"ids": ["c", "b"]}, anchor, allowed, data.minutes)
        self.assertEqual(result["ids"], ["a", "b", "c"])
        self.assertEqual(local_course(data, anchor, allowed)["ids"], result["ids"])


class CourseModelTest(IsolatedAsyncioTestCase):
    async def test_model_can_only_order_catalog_ids_and_active_events(self):
        anchor = {"id": "a", "name": "Anchor", "lat": 37.58, "lng": 126.98}
        cafe = {"id": "b", "name": "Cafe", "lat": 37.581, "lng": 126.98}
        data = CourseInput(anchor="a", candidates=["b"], day="2026-12-05", start="14:00", minutes=180, budget=50000)
        event = {"title": "Verified test event", "venue": "Cafe", "price": "무료", "lat": cafe["lat"],
                 "lng": cafe["lng"], "start": "2026-12-01", "end": "2026-12-06"}
        _, allowed = candidates_for(data, {"a": anchor, "b": cafe}, [event])
        self.assertEqual(allowed["b"]["event"]["title"], event["title"])
        _, expired = candidates_for(data, {"a": anchor, "b": cafe}, [{**event, "end": "2026-12-04"}])
        self.assertNotIn("event", expired["b"])
        extractor = AsyncMock()
        extractor.structured.return_value = json.dumps({"ids": ["b"], "reason": "event"})
        result = await recommend(extractor, data, anchor, allowed)
        self.assertEqual(result["ids"], ["a", "b"])
        self.assertIn("행사", result["reason"])
