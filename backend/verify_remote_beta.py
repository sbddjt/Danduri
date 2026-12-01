"""Run the approved free-tier checks against an already deployed beta."""

import argparse
import base64
import getpass
import io
import re

import httpx
from PIL import Image, ImageDraw, ImageFont


def fixture_image(case: str) -> str:
    image = Image.new("RGB", (960, 320), "white")
    draw = ImageDraw.Draw(image)
    draw.text((40, 54), "Blue Bottle Coffee", fill="black", font=ImageFont.load_default(size=48))
    draw.text((40, 145), f"Danduri QA {case}", fill="black", font=ImageFont.load_default(size=24))
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return base64.b64encode(buffer.getvalue()).decode("ascii")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("host", help="Render hostname, without https://")
    parser.add_argument("case", help="Non-secret test label reused after the server restart")
    parser.add_argument("--phase", required=True, choices=("before", "after"))
    args = parser.parse_args()
    if not re.fullmatch(r"[a-z0-9-]+\.onrender\.com", args.host):
        parser.error("use the exact onrender.com hostname from the Render dashboard")
    if not re.fullmatch(r"[A-Za-z0-9_-]{3,40}", args.case):
        parser.error("use a 3–40 character non-secret test label")
    codes = [getpass.getpass(f"Phone {label} beta code: ") for label in ("A", "B")]
    if codes[0] == codes[1] or any(not re.fullmatch(r"[A-Za-z0-9_-]{32,120}", code) for code in codes):
        parser.error("provide the two distinct phone access codes")

    with httpx.Client(base_url="https://" + args.host, timeout=100, follow_redirects=False) as client:
        client.get("/health").raise_for_status()
        if client.get("/v1/access").status_code != 401:
            raise SystemExit("FAIL: unauthenticated access was not rejected")
        for code in codes:
            client.get("/v1/access", headers={"Authorization": "Bearer " + code}).raise_for_status()
        print("PASS: HTTPS, anonymous denial, two valid beta codes")
        tests = (
            ("caption", {"url": "https://www.instagram.com/p/Df8nIb2kUAh/",
                         "caption": "스타벅스에서 만나요. QA " + args.case, "use_ai": True}),
            ("synthetic screenshot", {"image_base64": fixture_image(args.case), "use_ai": True}),
        )
        for (label, payload), code in zip(tests, codes):
            headers = {"Authorization": "Bearer " + code}
            response = client.post("/v1/imports/analyze", headers=headers, json=payload)
            response.raise_for_status()
            result = response.json()
            if result.get("model_provider") != "gemini":
                raise SystemExit(f"FAIL: {label} did not confirm Gemini, reason={result.get('reason')!r}")
            ids = {place["id"] for place in result.get("candidates", [])}
            if not ids or label == "synthetic screenshot" and "osm-w313919899" not in ids:
                raise SystemExit(f"FAIL: expected OSM candidates for {label}")
            if result.get("cached") != (args.phase == "after"):
                raise SystemExit(f"FAIL: wrong cache status for {label} in phase {args.phase}")
            print(f"PASS: {label}, Gemini and OSM candidates, cached={result['cached']}")
            if args.phase == "before":
                repeat = dict(payload)
                if "url" in repeat:
                    repeat["url"] += "?qa=" + args.case
                replay = client.post("/v1/imports/analyze", headers=headers, json=repeat)
                replay.raise_for_status()
                if replay.json() != {**result, "cached": True}:
                    raise SystemExit(f"FAIL: {label} repeat did not reuse the stored result")
                print(f"PASS: {label} repeat reused the cached response")


if __name__ == "__main__":
    main()
