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
