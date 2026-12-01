"""Run privately as a human operator. Do not save or share the complete output."""

import hashlib
import json
import secrets


def main():
    codes = {label: secrets.token_urlsafe(32) for label in ("phone_a", "phone_b")}
    digests = {label: hashlib.sha256(code.encode("ascii")).hexdigest() for label, code in codes.items()}
    print("Set this digest-only JSON as DANDURI_BETA_TOKENS on Render:")
    print(json.dumps(digests, separators=(",", ":")))
    print("\nEnter one different code on each phone; keep these values private:")
    for label, code in codes.items():
        print(f"{label}: {code}")


if __name__ == "__main__":
    main()
