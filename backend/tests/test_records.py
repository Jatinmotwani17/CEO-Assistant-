import json

from app.config import get_settings


def read_json(data_dir, name):
    return json.loads((data_dir / name).read_text(encoding="utf-8"))


def record_id(file_name, record):
    if file_name == "contacts.json":
        return record["key"]
    if file_name == "chats.json":
        return record["sourceId"]
    for key in (
        "company_id",
        "email_id",
        "meeting_id",
        "event_id",
        "sms_id",
        "call_id",
        "task_id",
        "update_id",
        "competitor_id",
        "pm_id",
        "die_id",
        "record_id",
        "id",
    ):
        if key in record:
            return record[key]
    raise AssertionError(f"no ID for {file_name}: {record}")


def by_id(file_name, records):
    return {record_id(file_name, rec): rec for rec in records}


def assert_records_match(api_records, source_records, file_name, extra_fields=()):
    api_map = by_id(file_name, api_records)
    source_map = by_id(file_name, source_records)
    assert set(api_map) == set(source_map), f"IDs differ for {file_name}"
    for rid, source in source_map.items():
        api_rec = api_map[rid]
        for key, value in source.items():
            if key in extra_fields:
                continue
            assert api_rec.get(key) == value, f"{file_name} {rid}.{key} differs"


def test_ceo_sees_same_records_and_counts_as_frontend(api, data_dir):
    response = api.get("/api/v1/bootstrap")
    assert response.status_code == 200
    boot = response.json()
    assert boot["meta"] == {"demo_today": "2026-11-30", "timezone": "Asia/Kolkata"}
    assert boot["user"]["email"] == get_settings().ceo_email.lower()

    company_source = read_json(data_dir, "company.json")
    assert boot["company"] == company_source

    mapping = [
        ("contacts", "contacts.json"),
        ("clients", "clients.json"),
        ("emails", "emails.json"),
        ("meetings", "meetings.json"),
        ("sms", "sms.json"),
        ("calls", "calls.json"),
        ("calendarEvents", "calendar.json"),
        ("tasks", "tasks.json"),
        ("deadlines", "deadlines.json"),
        ("risks", "risks.json"),
        ("briefings", "briefings.json"),
        ("sops", "sops.json"),
        ("competitors", "competitors.json"),
        ("competitorUpdates", "competitorUpdates.json"),
        ("initiatives", "initiatives.json"),
    ]
    expected_counts = {
        "contacts": 28,
        "clients": 7,
        "emails": 37,
        "meetings": 6,
        "sms": 15,
        "calls": 23,
        "calendarEvents": 30,
        "tasks": 16,
        "deadlines": 5,
        "risks": 7,
        "briefings": 5,
        "sops": 6,
        "competitors": 3,
        "competitorUpdates": 5,
        "initiatives": 7,
    }
    for key, file_name in mapping:
        source = read_json(data_dir, file_name)
        assert len(boot[key]) == expected_counts[key]
        assert len(boot[key]) == len(source)
        assert_records_match(boot[key], source, file_name)

    # Chats: API adds messageCount/latestAt; source messages and fields stay equal.
    chat_source = read_json(data_dir, "chats.json")
    assert_records_match(boot["chats"], chat_source, "chats.json")
    assert len(boot["chats"]) == 7
    assert sum(chat["messageCount"] for chat in boot["chats"]) == 157
    assert all(len(chat["messages"]) == chat["messageCount"] for chat in boot["chats"])
    for chat in boot["chats"]:
        assert chat["latestAt"] == chat["messages"][-1]["datetime"]

    # Mail threads: curated fields plus computed reply/decision state.
    thread_source = read_json(data_dir, "mailThreads.json")
    assert_records_match(
        boot["mailThreads"],
        thread_source,
        "mailThreads.json",
        extra_fields=("replyState", "decisionCleared", "decisionClearedBy"),
    )
    assert len(boot["mailThreads"]) == 13
    for thread in boot["mailThreads"]:
        assert thread["replyState"] == {"status": "draft", "text": thread["suggestedReply"]}
        assert thread["decisionCleared"] is False
        assert thread["decisionClearedBy"] is None

    # Derived email threads keep the 13 curated threads.
    assert len(boot["threads"]) == 13
    vajra = next(t for t in boot["threads"] if t["thread_id"] == "T-VAJRA-QPR")
    assert vajra["emailCount"] == 9
    assert "E042" in vajra["emailIds"]
    assert vajra["latestEmailId"] == "E042"

    # Plant tables and record counts.
    plant_sources = {
        "production": ("plantDailyProduction.json", 140),
        "dieLife": ("plantDieLife.json", 10),
        "pmSchedule": ("plantPmSchedule.json", 9),
        "receivables": ("plantReceivables.json", 5),
        "steelPrices": ("plantSteelPrices.json", 15),
        "customerSchedule": ("plantCustomerSchedule.json", 5),
    }
    for key, (file_name, count) in plant_sources.items():
        source = read_json(data_dir, file_name)
        assert len(boot["plant"][key]) == count
        assert_records_match(boot["plant"][key], source, file_name)

    # Meeting segments total.
    assert sum(len(m["segments"]) for m in boot["meetings"]) == 161
    # Mail ordering and task counts as the frontend checks expect.
    assert len([t for t in boot["tasks"] if t["status"] == "done"]) == 2
    assert len([t for t in boot["mailThreads"] if t["needsCeoDecision"]]) == 3


def test_resource_endpoints_and_source_lookup(api):
    company = api.get("/api/v1/company")
    assert company.status_code == 200
    assert company.json()["company_id"] == "company_profile"

    email = api.get("/api/v1/emails/E042")
    assert email.status_code == 200
    assert email.json()["thread_id"] == "T-VAJRA-QPR"
    assert email.json()["access"] == "business"

    filtered = api.get("/api/v1/emails", params={"threadId": "T-VAJRA-QPR"})
    assert filtered.status_code == 200
    assert len(filtered.json()) == 9
    searched = api.get("/api/v1/emails", params={"search": "E042"})
    assert any(item["email_id"] == "E042" for item in searched.json())

    meeting = api.get("/api/v1/meetings/M2")
    assert meeting.status_code == 200
    assert "segments" in meeting.json() and len(meeting.json()["segments"]) > 0

    chat = api.get("/api/v1/chats/WA:dm_arvind")
    assert chat.status_code == 200
    assert chat.json()["chat_id"] == "dm_arvind"
    assert chat.json()["messageCount"] == len(chat.json()["messages"])

    briefing = api.get("/api/v1/briefings/event/C036")
    assert briefing.status_code == 200
    assert briefing.json()["id"] == "BG005"
    assert briefing.json()["sample"] is True

    tasks_critical = api.get("/api/v1/tasks", params={"status": "blocked"})
    assert {t["task_id"] for t in tasks_critical.json()} == {"TK006", "TK008"}

    for source_id, expected_key in [
        ("E042", "email_id"),
        ("M2", "meeting_id"),
        ("WA:dm_arvind", "sourceId"),
        ("C036", "event_id"),
        ("TK003", "task_id"),
        ("S019", "sms_id"),
        ("PM-FL3-LUB-11", "pm_id"),
        ("SOP-PM-DEFFERAL", "id"),
    ]:
        res = api.get(f"/api/v1/sources/{source_id}")
        assert res.status_code == 200, f"source {source_id}: {res.text}"
        assert res.json()[expected_key] == source_id

    missing = api.get("/api/v1/emails/E999")
    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "not_found"
    missing_source = api.get("/api/v1/sources/UNKNOWN_ID")
    assert missing_source.status_code == 404
    assert missing_source.json()["error"]["code"] == "not_found"
