import asyncio
import json
import unittest
import httpx
from .tavily_search import PublicIntent, search, public_url, MAX_RESPONSE

ENV = {"DANDURI_TAVILY_SEARCH": "1", "DANDURI_TAVILY_FREE_CONFIRMED": "1",
       "DANDURI_TAVILY_PAYG_OFF_CONFIRMED": "1",
       "DANDURI_TAVILY_API_KEY": "tvly-" + "synthetic" * 3}
INTENT = PublicIntent("마포구", "cafe")
SAMPLE = {"title": "공개 카페 안내", "url": "https://tour.seoul.go.kr/venue?item=12",
          "content": "공개 안내 문구", "raw_content": "must not copy", "images": ["discard"]}
class Tests(unittest.TestCase):
    def call(self, reply=None, *, env=ENV, intent=INTENT, reserve=lambda: True, handler=None):
        calls = []
        def mock(request):
            calls.append(request)
            if handler:
                return handler(request)
            return reply if reply is not None else httpx.Response(200, json={"results":[SAMPLE], "usage":{"credits":1}})
        async def reserve_async():
            return reserve()
        result = asyncio.run(search(intent, reserve=reserve_async, env=env, transport=httpx.MockTransport(mock)))
        return result, calls

    def test_success_minimized(self):
        result, calls = self.call()
        self.assertEqual(result.status, "ok")
        self.assertEqual(len(calls), 1)
        self.assertEqual(str(calls[0].url), "https://api.tavily.com/search")
        self.assertEqual(calls[0].method, "POST")
        payload = json.loads(calls[0].content)
        self.assertEqual(payload["query"], "서울 마포구 카페")
        self.assertEqual(payload["search_depth"], "basic")
        self.assertEqual(payload["country"], "south korea")
        self.assertEqual(payload["max_results"], 3)
        for flag in ("auto_parameters", "include_answer", "include_raw_content", "include_images"):
            self.assertIs(payload[flag], False)
        self.assertNotIn("seat", payload)
        self.assertNotIn("session_id", payload)
        self.assertEqual(result.sources[0].snippet, "공개 안내 문구")
        self.assertFalse(hasattr(result.sources[0], "raw_content"))

    def test_reviews_fixed_query_one_basic_credit(self):
        intent = PublicIntent("마포구", "cafe", "reviews")
        result, calls = self.call(intent=intent)
        self.assertEqual(result.status, "ok")
        self.assertEqual(len(calls), 1)
        data = json.loads(calls[0].content)
        self.assertEqual(data["query"], "서울 마포구 카페 방문자 후기 추천")
        self.assertEqual(data["search_depth"], "basic")
        self.assertIs(data["auto_parameters"], False)
        self.assertNotIn("preference", data)
        self.assertEqual(set(data), {"query","topic","search_depth","country","max_results","chunks_per_source","auto_parameters","include_answer","include_raw_content","include_images","include_usage","safe_search","exclude_domains"})
        self.assertEqual(PublicIntent("마포구", "cafe", "none").query(), INTENT.query())
        for preference in ("reviews and private input", "", None, True, ["reviews"], {"reviews": True}):
            result, calls = self.call(intent=PublicIntent("마포구", "cafe", preference),
                                      reserve=lambda: self.fail("invalid preference reserved"))
            self.assertEqual((result.status, calls), ("invalid_intent", []))
        blocked, calls = self.call(intent=intent, reserve=lambda: False)
        self.assertEqual((blocked.status, calls), ("quota", []))

    def test_disabled(self):
        for k in ENV:
            with self.subTest(key=k):
                env = dict(ENV); env.pop(k)
                result, calls = self.call(env=env, reserve=lambda: self.fail("reserved while disabled"))
                self.assertEqual((result.status,calls), ("disabled",[]))

    def test_privacy(self):
        for intent in ("내 주소", PublicIntent("마포구 집주소", "cafe"), PublicIntent("마포구", "비밀번호"), PublicIntent([], "cafe")):
            result, calls = self.call(intent=intent, reserve=lambda: self.fail("reserved invalid intent"))
            self.assertEqual((result.status,calls),("invalid_intent",[]))

    def test_quota(self):
        result, calls = self.call(reserve=lambda: False)
        self.assertEqual((result.status,calls),("quota",[]))
        def failed():
            raise RuntimeError("private")
        result, calls = self.call(reserve=failed)
        self.assertEqual((result.status,calls),("quota_storage",[]))

    def test_provider(self):
        for code, expected in [(429,"rate_limited"),(432,"credit_unavailable"),(433,"credit_unavailable"),(402,"credit_unavailable"),(401,"not_configured"),(403,"not_configured"),(302,"unavailable"),(500,"unavailable")]:
            with self.subTest(code=code):
                result,calls=self.call(httpx.Response(code,headers={"location":"https://bad.example/"}))
                self.assertEqual(result.status,expected)
                self.assertEqual(len(calls),1)

    def test_timeout(self):
        def fail(req):
            raise httpx.ReadTimeout("private", request=req)
        result,calls=self.call(handler=fail)
        self.assertEqual(result.status,"timeout")
        self.assertEqual(len(calls),1)

    def test_malformed_and_usage(self):
        for body in (b'not json', b'{"results":[],"results":[]}', b' '*(MAX_RESPONSE+1)):
            result,calls=self.call(httpx.Response(200,headers={"content-type":"application/json"},content=body))
            self.assertEqual(result.status,"malformed")
            self.assertEqual(len(calls),1)
        for usage in (None,{"credits":True},{"credits":2},{"credits":"1"}):
            result,_=self.call(httpx.Response(200,json={"results":[SAMPLE],"usage":usage}))
            self.assertEqual(result.status,"usage_unverified")

    def test_urls(self):
        for url in ["x", "https://", "javascript:alert(1)", "http://tour.seoul.go.kr", "https://127.0.0.1", "https://[::1]", "https://localhost", "https://evil.local", "https://user@tour.seoul.go.kr", "https://tour.seoul.go.kr:777", "https://map.naver.com/x", "https://kko.to/x", "https://kakao.com.evil.invalid/x", "https://test%2Ecom", "https://a.com\\x", "https://a.com/ a"]:
            with self.subTest(url=url):
                self.assertIsNone(public_url(url))
        self.assertEqual(public_url(SAMPLE["url"]), SAMPLE["url"])

    def test_untrusted(self):
        body = {"results":[dict(SAMPLE, title="<script>bad</script>"),
                           dict(SAMPLE, content="비밀번호 secret"),
                           dict(SAMPLE, content="duplicate")],"usage":{"credits":1}}
        result,_=self.call(httpx.Response(200,json=body))
        self.assertEqual(len(result.sources),1)
        self.assertEqual(result.sources[0].snippet,"")
        self.assertEqual(result.sources[0].title,SAMPLE["title"])

if __name__=="__main__":
    unittest.main()
