"""Plain-assert tests for parse.py due-date extraction. Run: python tests/test_parse.py"""
from parse import due_date


def check(bank, text, expected):
    got = due_date(bank, text)
    assert got == expected, f"{bank}: got {got!r} expected {expected!r}"


def test_due_date_per_bank():
    # maybank: two `dd MON yy` dates after the address; due = 2nd
    check("maybank", "NO 32 JALAN PS 5/6\n71450 SEREMBAN 28 APR 26 18 MAY 26", "2026-05-18")
    # cimb: two `dd MON yyyy` dates on the values line; due = 2nd
    check("cimb", "Statement / Invoice Date Payment Due Date\n19 APR 2026 11 MAY 2026", "2026-05-11")
    # sc: inline after the bilingual label
    check("sc", "Payment Due Date / Tarikh Akhir : 09 Jul 2026", "2026-07-09")
    # alliance: inline `dd/mm/yy` after the Malay label
    check("alliance", "Makluman Pembayaran Payment Due Date\nTarikh Bayaran Perlu Dibuat 06/05/26", "2026-05-06")
    # hsbc: inline, full month name, no spaces in label
    check("hsbc", "StatementDate 02 Apr 2026 PaymentDueDate 22 April 2026", "2026-04-22")
    # rhb: value on the next line after the label
    check("rhb", "Payment Due Date\n12/05/2026", "2026-05-12")


def test_due_date_null_when_absent():
    assert due_date("maybank", "no dates here at all") is None
    assert due_date("sc", "Payment Due Date / Tarikh Akhir :") is None
    assert due_date("unknownbank", "Payment Due Date 01 Jan 2026") is None


def test_recon_row_has_due():
    import glob
    from parse import parse_statement
    sc = sorted(glob.glob("cc-statements/sc_*.pdf"))
    assert sc, "no sc statements present to test against"
    meta, _ = parse_statement(sc[0])
    assert "due" in meta, "recon row missing 'due' key"
    assert meta["due"] is None or meta["due"][:4].isdigit(), f"due not ISO: {meta['due']!r}"


def test_overrides_beat_the_keyword_map_and_survive_ref_tokens():
    """#82: a confirmed merchant wins over CATS, and the key is norm_merchant()'d on both
    sides — otherwise a trailing reference token makes the same merchant unknown again."""
    import json
    import os
    import tempfile
    import insights
    from parse import categorize, load_overrides

    assert categorize("WARUNG ZZQQ") == "Other"      # nothing in CATS matches it
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, "cats.json")
        with open(p, "w", encoding="utf-8") as fh:
            json.dump({"WARUNG ZZQQ 88213": "F&B", "BINGXUE": ""}, fh)
        ov = load_overrides(p)
        assert ov[insights.norm_merchant("WARUNG ZZQQ 99")] == "F&B", ov
        assert "BINGXUE" not in ov      # an empty value is a cleared row, not a category
        assert load_overrides(os.path.join(d, "absent.json")) == {}


def test_rhb_credit_balance_is_negative():
    """RHB prints a credit balance unsigned with a separate trailing CR. Read as owed,
    the bills view asked for a payment the card did not need."""
    from parse import recon_balances
    text = ("OPENING BALANCE / BAKI MULA 12.50 CR\n"
            "OPENING BALANCE / BAKI MULA 0.00\n"
            "TOTAL OUTSTANDING BALANCE / JUMLAH BAKI TERKINI 40.00 CR\n")
    assert recon_balances("rhb", text) == (-12.5, -40.0)
    text = ("OPENING BALANCE / BAKI MULA 12.50\n"
            "OPENING BALANCE / BAKI MULA 3.00\n"
            "TOTAL OUTSTANDING BALANCE / JUMLAH BAKI TERKINI 40.00\n"
            "CREDIT LIMIT 5,000.00\n")
    assert recon_balances("rhb", text) == (15.5, 40.0)


def test_every_category_has_a_colour_and_an_icon():
    """The confirmation dropdown is built from dashboard.COLORS while /api/cats validates
    against parse.CATS. They must name the same taxonomy, or the UI offers a category the
    server then refuses."""
    import dashboard
    from parse import CATS
    names = {c for c, _ in CATS} | {"Other"}
    assert names == set(dashboard.COLORS), names ^ set(dashboard.COLORS)
    assert names == set(dashboard.CAT_ICON), names ^ set(dashboard.CAT_ICON)


if __name__ == "__main__":
    test_due_date_per_bank()
    test_due_date_null_when_absent()
    test_recon_row_has_due()
    test_overrides_beat_the_keyword_map_and_survive_ref_tokens()
    test_rhb_credit_balance_is_negative()
    test_every_category_has_a_colour_and_an_icon()
    print("OK")
