"""One-shot hosted check. No Instagram requests or model calls."""

import asyncio
import logging
import os
import re
import time

import httpx

from .providers import API, reported_cost, resource_id
from .state import transaction

LOGGER = logging.getLogger("uvicorn.error")
TEST_ACTOR = "apify~hello-world"
MAX_TEST_MICROUSD = 20_000
USAGE_PATH = "/users/me/usage/monthly"


def claim(target, request_id):
    with transaction(target, quota=True) as db:
        db.execute("CREATE TABLE IF NOT EXISTS apify_verification (request_id TEXT PRIMARY KEY, started BIGINT NOT NULL)")
        return db.execute("INSERT INTO apify_verification VALUES (?, ?) ON CONFLICT DO NOTHING RETURNING request_id",
                          (request_id, int(time.time()))).fetchone() is not None


async def inspect(client, report, free_attested=False):
    account = await client.get(API + "/users/me")
    report["auth_http"] = account.status_code
    if not account.is_success and not (free_attested and account.status_code == 403):
        account.raise_for_status()
    profile = account.json()["data"] if account.is_success else {}
    plan = profile.get("plan") or {}
    report["free"] = ((plan.get("tier") == "FREE" or str(plan.get("id", "")).casefold() == "free") and
                      plan.get("monthlyBasePriceUsd") == 0 and profile.get("isPaying") is not True)
    report["console_free_confirmed"] = free_attested
    report["credits_micro_usd"] = reported_cost({"usageTotalUsd": plan.get("monthlyUsageCreditsUsd")})
    for slug, label in (("instagram-scraper", "post"), ("instagram-reel-scraper", "reel")):
        metadata = await client.get(f"{API}/actors/apify~{slug}")
        report[f"{label}_metadata_http"] = metadata.status_code
        report[f"{label}_limited_actor"] = metadata.is_success and (
            metadata.json()["data"].get("actorPermissionLevel") == "LIMITED_PERMISSIONS")
    usage = await client.get(API + USAGE_PATH)
    report["usage_http"] = usage.status_code
    if not usage.is_success and not (free_attested and usage.status_code == 403):
        usage.raise_for_status()
    report["used_before_micro_usd"] = monthly_cost(usage) if usage.is_success else None
    remaining = report["credits_micro_usd"]
    used = report["used_before_micro_usd"]
    free = report["free"] or (account.status_code == 403 and free_attested)
    if remaining is None and free_attested:
        remaining = 5_000_000
    budget = used is not None and remaining is not None and remaining - used >= MAX_TEST_MICROUSD
    if not free or not (budget or (usage.status_code == 403 and free_attested)):
        report["result"] = "free_budget_unconfirmed"
        return
    started = await client.post(f"{API}/actors/{TEST_ACTOR}/runs", json={"greeting": "Danduri QA"},
                                params={"timeout": 15, "memory": 128, "waitForFinish": 20,
                                        "maxTotalChargeUsd": "0.02", "restartOnError": "false",
                                        "forcePermissionLevel": "LIMITED_PERMISSIONS"})
    report["hello_start_http"] = started.status_code
    started.raise_for_status()
    run = started.json()["data"]
    checked = await client.get(f"{API}/actor-runs/{resource_id(run['id'])}", params={"waitForFinish": 20})
    report["hello_run_http"] = checked.status_code
    checked.raise_for_status()
    run = checked.json()["data"]
    report["hello_succeeded"] = run.get("status") == "SUCCEEDED"
    report["hello_cost_micro_usd"] = reported_cost(run)
    options = run.get("options") or {}
    report["hello_cap_confirmed"] = options.get("maxTotalChargeUsd") == 0.02
    if report["hello_succeeded"]:
        output = await client.get(f"{API}/key-value-stores/{resource_id(run['defaultKeyValueStoreId'])}/records/OUTPUT")
        report["output_http"] = output.status_code
        report["expected_output"] = output.is_success and output.json() == {"message": "Hello world!"}
        dataset = await client.get(f"{API}/datasets/{resource_id(run['defaultDatasetId'])}/items", params={"limit": 1})
        report["dataset_http"] = dataset.status_code
        report["empty_dataset"] = dataset.is_success and dataset.json() == []
    final_usage = await client.get(API + USAGE_PATH)
    report["used_after_micro_usd"] = monthly_cost(final_usage) if final_usage.is_success else None
    report["result"] = ("ok" if report.get("expected_output") and report.get("empty_dataset")
                        else "hello_output_unverified")


def monthly_cost(response):
    return reported_cost({"usageTotalUsd": response.json()["data"].get("totalUsageCreditsUsdAfterVolumeDiscount")})


async def verify_once(target):
    request_id = os.getenv("APIFY_VERIFY_ONCE", "")
    if not re.fullmatch(r"[a-z0-9-]{8,48}", request_id):
        return
    token = os.getenv("APIFY_API_TOKEN", "").strip()
    if not token or os.getenv("APIFY_ENABLED") == "1":
        LOGGER.info("apify_verification skipped reason=missing_token_or_collection_enabled")
        return
    report = {"instagram_collection": "disabled", "result": "not_started"}
    try:
        if not await asyncio.to_thread(claim, target, request_id):
            LOGGER.info("apify_verification skipped reason=already_attempted")
            return
        async with asyncio.timeout(70), httpx.AsyncClient(
            timeout=27, follow_redirects=False, trust_env=False, headers={"Authorization": f"Bearer {token}"}
        ) as client:
            await inspect(client, report, free_attested=request_id.startswith("free-confirmed-"))
    except Exception:
        # Responses and exceptions may contain account data. Only log sanitized stages and status codes.
        report["result"] = "check_failed"
    LOGGER.info("apify_verification %s", " ".join(f"{key}={value}" for key, value in report.items()))
