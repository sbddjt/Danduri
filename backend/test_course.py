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

    def test_mutual_candidate_has_priority_within_distance_and_time_limits(self):
        anchor = {"id": "a", "name": "Anchor", "group": "food", "lat": 37.58, "lng": 126.98}
        saved = {"id": "b", "name": "Saved cafe", "group": "cafe", "lat": 37.581, "lng": 126.98}
        mutual = {"id": "c", "name": "Mutual cafe", "group": "cafe", "lat": 37.584, "lng": 126.98}
        far = {"id": "d", "name": "Far cafe", "group": "cafe", "lat": 37.62, "lng": 126.98}
        data = CourseInput(anchor="a", candidates=[], preferred=["b"], mutual=["c", "d", "missing"],
                           day="2026-12-05", start="14:00", minutes=100, budget=50000)
        _, allowed = candidates_for(data, {p["id"]: p for p in (anchor, saved, mutual, far)}, [])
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

    def test_longer_order_is_reversed_and_local_fallback_is_diverse(self):
        anchor = {"id": "a", "name": "Anchor", "group": "food", "lat": 37.580, "lng": 126.98}
        close = {"id": "b", "name": "Cafe", "group": "cafe", "lat": 37.581, "lng": 126.98}
        farther = {"id": "c", "name": "Gallery", "group": "exhibition", "lat": 37.590, "lng": 126.98}
        data = CourseInput(anchor="a", candidates=[], day="2026-12-05", start="14:00", minutes=180, budget=50000)
        allowed = {"c": farther, "b": close}
        result = validate_order({"ids": ["c", "b"]}, anchor, allowed, data.minutes)
        self.assertEqual(result["ids"], ["a", "b", "c"])
        self.assertEqual(local_course(data, anchor, allowed)["ids"], result["ids"])

    def test_requested_full_day_route_can_repeat_categories_without_repeating_places(self):
        data = CourseInput(anchor="a", candidates=[], day="2026-12-05", start="14:00", minutes=240,
                           budget=85000, stop_count=6)
        anchor = {"id": "a", "name": "Anchor", "group": "food", "lat": 37.58, "lng": 126.98}
        allowed = {str(i): {**anchor, "id": str(i), "lat": 37.58 + i * .0005,
                            "group": "food" if i % 2 else "cafe"} for i in range(1, 8)}
        result = local_course(data, anchor, allowed)
        self.assertEqual(len(set(result["ids"])), 6)
        self.assertLessEqual(result["estimated_minutes"], data.minutes)
        shorter = local_course(data.model_copy(update={"minutes": 150}), anchor, allowed)
        self.assertEqual(len(set(shorter["ids"])), 4)

    def test_route_spreads_out_cafes_when_the_time_and_distance_budget_allows_it(self):
        anchor = {"id": "a", "name": "Meal", "group": "food", "lat": 37.58, "lng": 126.98}
        places = {identifier: {**anchor, "id": identifier, "lat": 37.58 + offset,
                               "group": group}
                  for identifier, offset, group in (("b", .001, "cafe"), ("c", .002, "cafe"),
                                                      ("d", .003, "culture"))}
        result = validate_order({"ids": ["b", "c", "d"]}, anchor, places, 180)
        self.assertEqual(result["ids"], ["a", "b", "d", "c"])
        tight = validate_order({"ids": ["b", "c", "d"]}, anchor, places, 126)
        self.assertEqual(tight["ids"], ["a", "b", "c", "d"])


class CourseModelTest(IsolatedAsyncioTestCase):
    async def test_model_must_fill_feasible_requested_length(self):
        data = CourseInput(anchor="a", candidates=[], day="2026-12-05", start="14:00", minutes=240,
                           budget=85000, stop_count=5)
        anchor = {"id": "a", "name": "Anchor", "lat": 37.58, "lng": 126.98}
        allowed = {str(i): {**anchor, "id": str(i), "lat": 37.58 + i * .0005} for i in range(1, 5)}
        extractor = AsyncMock()
        extractor.course_text.return_value = '```json\n{"stops":[1,2,3,4]}\n```'
        result = await recommend(extractor, data, anchor, allowed, feasible_count=5)
        self.assertEqual(len(result["ids"]), 5)
        prompt = json.loads(extractor.course_text.await_args.args[0].split("\n", 1)[1])
        self.assertEqual([row["number"] for row in prompt["candidates"]], [1, 2, 3, 4])
        extractor.course_text.return_value = json.dumps({"stops": [1]})
        with self.assertRaisesRegex(ValueError, "incomplete_route"):
            await recommend(extractor, data, anchor, allowed, feasible_count=5)
        for bad_stops in ([1, 2, 3, 99], [1, 2, 3, True], [1, 2, 3, 3]):
            extractor.course_text.return_value = json.dumps({"stops": bad_stops})
            with self.assertRaisesRegex(ValueError, "invalid_place_ids"):
                await recommend(extractor, data, anchor, allowed, feasible_count=5)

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
        extractor.course_text.return_value = json.dumps({"stops": [1]})
        result = await recommend(extractor, data, anchor, allowed)
        self.assertEqual(result["ids"], ["a", "b"])
        self.assertIn("행사", result["reason"])
