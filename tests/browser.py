"""Run from the repository root with Python Playwright and Chromium."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def walk_series(page):
    return page.evaluate("""() => {
      const path = [];
      const signature = count;
      while (round === 0 && path.length < 12) {
        if (count !== signature) throw Error("Unexpected key change");
        path.push(step);
        for (const answer of answers) {
          const pitches = scaleAnswerPitches(notes, count, melodic);
          const expected = answer.expected.split(",");
          answer.group.querySelectorAll("select").forEach((select, i) => {
            select.value = expected[i];
            if (step === 2) select.dataset.pitch = pitches[slots().indexOf(select)];
          });
          for (const input of answer.group.querySelectorAll("input"))
            input.checked = input.value === answer.expected;
        }
        el("form").requestSubmit();
        if (!solved) throw Error("Rejected answer at step " + step);
        el("next").click();
      }
      return path;
    }""")


def check_chords(page, root):
    page.goto(root)
    page.click('a[href="./chord-reference.html"]')
    page.wait_for_selector("#board .white")
    track_samples = """() => {
        window.played = [];
        const original = playPianoSample;
        playPianoSample = (...args) => {
            window.played.push([args[2], args[4]]);
            return original(...args);
        };
    }"""
    page.evaluate(track_samples)

    def enter(text):
        page.fill("#entry", text)
        page.press("#entry", "Enter")

    def check_pitches(expected):
        for selector in ("#staff ellipse", "#board .left, #board .right"):
            assert page.locator(selector).evaluate_all("els=>els.map(e=>Number(e.dataset.pitch))") == expected
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

    def listen(arp, expected):
        page.evaluate("window.played=[]")
        page.click("#arp" if arp else "#together")
        page.wait_for_function("window.played.length > 0")
        events = page.evaluate("window.played")
        assert [p for p, _ in events] == expected
        assert len(set(time for _, time in events)) == (len(events) if arp else 1)
        page.click("#stop")

    check_pitches([0, 4, 7, 11, 14])
    listen(False, [0, 4, 7, 11, 14])
    page.locator("#roots button").nth(1).click()
    page.select_option("#family", index=2)
    assert page.inner_text("#name") == "D7"
    check_pitches([2, 6, 9, 12])
    listen(True, [2, 6, 9, 12])
    enter("H7")
    check_pitches([-1, 3, 6, 9])
    assert "Em" in page.text_content("#role")
    enter("Cmaj")
    page.click("#notice button")
    assert page.inner_text("#name") == "Cmaj7"
    page.locator(".more summary").nth(2).click()
    page.locator("#inversions button").nth(1).click()
    check_pitches([4, 7, 11, 12])
    enter("D/F#")
    check_pitches([6, 9, 14])
    enter("Cbad")
    assert page.inner_text("#error")
    check_pitches([6, 9, 14])
    enter("B7")
    page.click("#settings summary")
    page.select_option("#system", "de")
    check_pitches([-2, 2, 5, 8])
    page.reload()
    page.evaluate(track_samples)
    check_pitches([-2, 2, 5, 8])
    page.select_option("#family", index=4)
    page.locator("#roots button").first.click()
    page.locator("#signs button").first.click()
    page.locator("#types button").filter(has_text="C♭13").click()
    check_pitches([-1, 3, 6, 9, 13, 16, 20])
    assert page.locator("#board b").count() == 7

    page.click("#settings summary")
    page.select_option("#system", "intl")
    page.click("#settings summary")
    enter("Cmaj9")
    page.click('button[data-mode="detect"]')

    def key(pitch):
        page.locator(f'#board [data-note="{pitch}"]').tap()

    for pitch in [7, 0, 4, 11, 14]:
        key(pitch)
    assert page.inner_text("#name") == "Cmaj9"
    check_pitches([0, 4, 7, 11, 14])
    key(14)
    assert page.inner_text("#name") == "Cmaj7"
    page.click("#undo")
    page.click("#clear")
    key(1)
    check_pitches([1])
    key(1)
    check_pitches([])
    page.click("#undo")
    page.click("#undo")
    page.click("#undo")
    check_pitches([0, 4, 7, 11, 14])
    page.click("#transfer")
    check_pitches([0, 4, 7, 11, 14])
    page.locator("#presets button").filter(has_text="Октава + аккорд").click()
    check_pitches([-12, 0, 4, 7, 11, 14])
    listen(False, [-12, 0, 4, 7, 11, 14])
    page.click("#resetEdit")
    page.locator("#rows .voice").nth(2).locator("button").last.click()
    assert page.inner_text("#name") == "Cmaj9(no5)"
    page.click("#undo")
    page.locator("#rows .voice").last.locator("button").nth(1).click()
    assert page.locator('#board .left[data-note="14"]').count() == 1
    for _ in range(2):
        page.locator('#rows button[aria-label="ре на октаву ниже"]').click()
    check_pitches([-10, 0, 4, 7, 11])
    assert page.inner_text("#name") == "Cmaj7/D"
    key(4)
    check_pitches([-10, 0, 7, 11])
    assert "Cmaj7(no3)/D" in page.text_content("#variants")
    page.select_option("#labKey", "C")
    assert page.inner_text("#functionInfo")
    page.click('button[data-mode="read"]')
    check_pitches([0, 4, 7, 11, 14])


def check_interval_ear(page):
    page.reload()
    page.click("#earTab")
    assert page.locator("#earAnswers button:disabled").count() == 13
    assert not page.is_visible("#piano") and not page.is_visible("#question")
    page.click("#earConfigure")
    page.get_by_role("button", name="Терции", exact=True).click()
    selected = page.locator('#earFilter [aria-pressed="true"]')
    assert selected.count() == 2
    page.get_by_role("button", name="Секунды", exact=True).click()
    assert selected.count() == 4
    page.get_by_role("button", name="Секунды", exact=True).click()
    selected.first.click()
    assert page.is_disabled("#earApply")
    page.locator("#earFilter button").filter(has_text="Чистая квинта").click()
    page.select_option("#earDirection", "down")
    page.select_option("#earRoot", "fixed")
    page.click("#earApply")
    page.reload()
    page.click("#earTab")
    assert page.locator("#earAnswers button").all_text_contents() == ["Большая терция", "Чистая квинта"]
    page.evaluate("""() => {
        window.heard = [];
        const original = playNotes;
        playNotes = notes => { heard.push(notes); return original(notes); };
    }""")
    page.click("#earPlay")
    page.wait_for_selector("#earAnswers button:enabled")
    assert page.locator("#earPiano button").count() == 0
    page.click("#earPlay")
    sounds = page.evaluate("heard")
    assert sounds[0] == sounds[1] and sounds[0][0][0] == 12
    end = sounds[0][1][0]
    assert end in [5, 8]
    page.tap("#earTogether")
    assert page.evaluate("heard.at(-1).map(n => n.slice(0, 2))") == [[12, 0], [end, 0]]
    assert not page.is_visible("#earReveal")
    assert page.inner_text("#earScore") == "0 из 0"
    page.locator("#earAnswers button").nth(0 if end == 5 else 1).click()
    assert page.inner_text("#earScore") == "0 из 1"
    assert page.locator(f'#earPiano .hit[data-note="{end}"]').count() == 1
    page.locator("#earCompare button").last.click()
    assert page.evaluate("heard.at(-1)[0][0]") == 12
    assert page.evaluate("heard.at(-1)[1][0]") == 13 - end
    assert page.evaluate("heard.at(-1)[1][1]") == 0
    page.tap("#earPlay")
    assert page.evaluate("heard.at(-1)") == sounds[0]
    assert page.inner_text("#earScore") == "0 из 1"
    page.tap("#earTogether")
    page.click("#earNext")
    assert page.evaluate("heard.at(-1)[1][1]") > 0
    page.wait_for_selector("#earAnswers button:enabled")
    assert not page.is_visible("#earReveal")
    page.locator("#earAnswers button").nth(1 if page.evaluate("heard.at(-1)[1][0]") == 5 else 0).click()
    assert page.inner_text("#earScore") == "1 из 2"
    original = page.text_content("#question")
    page.click("#theoryTab")
    assert page.is_visible("#question") and page.inner_text("#question") == original
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def check_fingers(page):
    def digits(selector):
        return "".join(page.locator(selector).all_text_contents())

    page.select_option("#key", "G")
    assert digits("#degrees .right") == "12312345"
    assert digits("#keyboard .left") == "54321321"
    assert digits("#degrees .right.under") == "1"
    page.click("#down")
    page.wait_for_selector("#degrees .playing .left")
    assert digits("#degrees .left") == "12312345"
    assert digits("#degrees .left.under") == "1"
    page.locator("#degrees button").first.click()
    page.wait_for_selector('#keyboard [data-note="19"].playing')
    page.click('#hands [data-hand="left"]')
    assert not page.locator(".digits .right").count()
    page.reload()
    assert page.locator('#hands [data-hand="left"]').get_attribute("aria-pressed") == "true"
    page.click('#hands [data-hand="off"]')
    assert page.locator(".digits").count() == 0
    page.click('#hands [data-hand="both"]')
    page.select_option("#key", "C#m")
    page.locator("#forms button").last.click()
    assert digits("#degrees .right") == "23123412"
    page.click("#down")
    assert digits("#degrees .right") == "32132143"
    page.click("#stop")
    page.select_option("#key", "G")
    page.click("#shortArps summary")
    page.evaluate("""() => {
        window.strikes = [];
        const original = playPianoSample;
        playPianoSample = (...args) => { strikes.push(args[2]); return original(...args); };
    }""")
    for i, selector in enumerate(["#arpUp", "#arpDown"]):
        page.evaluate("strikes.length = 0")
        page.click(selector)
        page.wait_for_selector("#arpBoard .playing")
        notes = [7,11,14,19,11,14,19,23,14,19,23,26,19,23,26,31]
        assert page.evaluate("strikes") == (notes[::-1] if i else notes)
        assert page.locator("#arpRows .playing").count() == 1
        assert not page.locator("#keyboard .playing").count()
        page.click("#stop")
        assert not page.locator("#shortArps .playing").count()
    page.locator("#arpRows button").nth(1).click()
    page.wait_for_selector("#arpBoard .playing")
    assert digits("#arpBoard .right") == "1245"
    assert digits("#arpBoard .left") == "5421"
    page.click("#triads button:first-child")
    assert not page.locator("#keyboard .digits").count()
    assert not page.locator("#shortArps .playing").count()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def check_page(page, root, width):
    page.set_viewport_size({"width": width, "height": 840})

    def visit(path):
        page.goto(root + path)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), path

    def layout(selector, whites, split=False):
        board = page.locator(selector)
        assert board.locator(".white").count() == whites, selector
        blacks = (whites // 7) * 5
        assert board.locator(".black").count() == blacks, selector
        assert board.locator(".black button").count() == (2 * blacks if split else 0)

    visit("intervals.html")
    layout("#piano", 22)
    page.evaluate("window.hits=[]; playNotes=notes=>hits.push(notes[0][0]); void 0")
    for pitch in [0, 1, 1]:
        page.locator(f'#piano [data-note="{pitch}"]').tap(position={"x": 6, "y": 10})
    assert page.evaluate("hits") == [0, 1, 1], page.evaluate("hits")

    check_interval_ear(page)

    visit("fifths.html")
    layout("#pianoPanel", 22, True)
    page.locator("#pianoPanel .black button").first.click()

    visit("piano-harmony.html")
    page.click("#bass")
    page.reload()
    assert page.evaluate("lesson") == "bass"

    page.evaluate("localStorage.setItem('keysAutoSound', 'off')")
    for section in ("ear", "harmony", "all", "keys"):
        visit("keys.html?section=" + section)
        layout("#keyboard", 22, True)
        page.click("#settings summary")
        buttons = page.locator("#modes button")
        if section == "all":
            buttons.nth(2).click()
            assert page.locator('#modes [aria-pressed="true"]').count() == 1
            buttons.first.click()
            continue
        buttons.nth(1).click()
        if section == "ear":
            buttons.nth(4).click()
        elif section == "keys":
            buttons.nth(2).click()
        expected = {"keys": [2, 3], "ear": [7, 8], "harmony": [6, 5]}[section]
        assert page.evaluate("selectedSteps") == expected
        assert page.locator("#modeName").inner_text().startswith("2 из")
        page.reload()
        assert page.evaluate("selectedSteps") == expected
        assert walk_series(page) == expected
        page.click("#settings summary")
        buttons.first.click()
        assert page.evaluate("selectedSteps.length === config.steps.length")

    original = page.evaluate("localStorage.getItem('keysProgressV2-keys')")
    assert original
    visit("keys.html?section=keys&key=C%23m")
    page.click("#settings summary")
    for index in (1, 2, 4, 3):
        page.locator("#modes button").nth(index).click()
    assert page.evaluate("selectedSteps") == [2]
    page.click("#settings summary")
    assert page.evaluate("step===2 && count===4 && minor")
    for spelling in ("C#", "Db"):
        page.locator(f'[data-note="1"] [data-spelling="{spelling}"]').click()
    page.reload()
    assert page.evaluate("slots().slice(0,2).map(s=>[s.value,s.dataset.pitch])") == [["C#", "1"], ["Db", "1"]]
    assert page.evaluate("localStorage.getItem('keysProgressV2-keys')") == original
    page.click("#settings summary")
    page.click("#reference")
    layout("#keyboard", 15)
    page.locator("#forms button").first.click()
    page.click("#up")
    page.wait_for_selector('#keyboard .black.playing')
    assert page.locator('#keyboard .playing').first.evaluate("e=>getComputedStyle(e).backgroundColor") == "rgb(255, 146, 61)"
    page.click("#stop")
    assert page.locator("#keyboard .playing").count() == 0
    assert page.locator("#keyboard .marked").count() == 8
    check_fingers(page)
    page.click("#back")
    assert page.evaluate("step===2 && count===4 && minor")
    # Walk the full series with a reproducible melodic minor and verify that
    # every generated answer can be entered, checked and followed by the next.
    page.evaluate("""() => {
      localStorage.setItem('keysAutoSound', 'off');
      localStorage.setItem('keysProgressV2-all', JSON.stringify({
        count: 4, minor: true, harmonic: false, melodic: true, mode: -1,
        step: 0, round: 0, limit: 7, deck: [], values: [], solved: false
      }));
    }""")
    visit("keys.html?section=all")
    path = walk_series(page)
    assert path == [0, 1, 2, 3, 10, 7, 8, 9, 4, 6, 5], path
    check_chords(page, root)
    print(width, "OK", flush=True)


with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    root = f"http://127.0.0.1:{server.server_port}/"
    browser = pw.chromium.launch(executable_path=which("chromium"))
    errors = []
    for width in (390, 1366):
        page = browser.new_page(has_touch=True)
        page.set_default_timeout(5000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        check_page(page, root, width)
        page.close()
    assert not errors, errors
    browser.close()
    server.shutdown()
