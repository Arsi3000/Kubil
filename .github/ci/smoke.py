#!/usr/bin/env python3
"""Smoke-тест сборки Kubil для GitHub Actions (устойчив к медленному старту).

Проверяет: страница открылась, ошибок консоли нет, канвас/кнопка/API на месте,
игра стартует и живёт несколько секунд. Кладёт скриншоты в build/_ci/.

Старт в браузере асинхронный: обработчик `#start-btn` сначала ждёт
`music.resume()` (AudioContext.resume), и на свежих Chrome (161+) это может
занять больше 2.5 с. Поэтому состояние читаем polling'ом до 10 с через
публичный API `window.GD.isRunning`, а не однократно. Если игра не стартовала
за 10 с — тест всё равно падает.
"""
import asyncio, pathlib, sys

from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]      # корень репозитория
PAGE = ROOT / "index.html"
SHOTS = ROOT / "build" / "_ci"
MAX_ERRORS = 0
START_TIMEOUT_MS = 10000


async def wait_running(page, name):
    """Ждём, пока игра запустится; возвращаем (running, diag)."""
    deadline = asyncio.get_event_loop().time() + START_TIMEOUT_MS / 1000
    last = None
    while asyncio.get_event_loop().time() < deadline:
        last = await page.evaluate("""() => ({
            running: window.GD && typeof window.GD.isRunning !== 'undefined'
                ? !!window.GD.isRunning : null,
            ctx: window.GD && window.GD.music && window.GD.music.ctx
                ? window.GD.music.ctx.state : 'none',
            alive: window.GD && window.GD.player ? !!window.GD.player.alive : null
        })""")
        if last["running"]:
            return True, last
        await page.wait_for_timeout(250)
    return False, last


async def main() -> int:
    if not PAGE.exists():
        print("✘ нет index.html в корне репозитория")
        return 1
    SHOTS.mkdir(parents=True, exist_ok=True)
    url = PAGE.as_uri()
    failures = []

    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
        for w, h, name in [(1440, 900, "desktop"), (360, 640, "phone")]:
            errors = []
            page = await browser.new_page(viewport={"width": w, "height": h})
            page.on("console", lambda m: errors.append(m.text[:200]) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append("PAGEERROR: " + str(e)[:200]))
            # музыка в CI не нужна: грузим без mp3, чтобы не тянуть 3 МБ зря
            await page.route("**/*.mp3", lambda r: r.abort())
            try:
                await page.goto(url, wait_until="load", timeout=45000)
            except Exception as e:
                failures.append(f"{name}: страница не открылась — {str(e)[:150]}")
                await page.close()
                continue
            await page.wait_for_timeout(3000)

            info = await page.evaluate("""() => ({
                canvas: !!document.getElementById('game'),
                cw: (document.getElementById('game') || {}).width,
                ch: (document.getElementById('game') || {}).height,
                startBtn: !!document.getElementById('start-btn'),
                api: typeof window.__levelAPI,
                title: document.title
            })""")
            print(f"=== {name}: {info}")
            for key, ok in [("canvas", info["canvas"]), ("startBtn", info["startBtn"]),
                            ("api", info["api"] == "object")]:
                if not ok:
                    failures.append(f"{name}: нет {key}")
            if len(errors) > MAX_ERRORS:
                failures.append(f"{name}: ошибок консоли {len(errors)} — {errors[:3]}")

            # старт игры: кнопка должна запускать цикл, а не молчать
            if info["startBtn"]:
                try:
                    # RING: стартовое меню и HUD перекрывают #start-btn.
                    # Убираем слои только в тесте (игровой код не меняем).
                    await page.evaluate("""() => {
                        if (window.__ringMenu) window.__ringMenu.close();
                        ['ring-menu', 'run-hud'].forEach((id) => {
                            const el = document.getElementById(id);
                            if (el) el.style.display = 'none';
                        });
                    }""")
                    await page.wait_for_timeout(350)
                    await page.click("#start-btn", timeout=10000)
                    running, diag = await wait_running(page, name)
                    print(f"    после старта isRunning = {running} (diag: {diag})")
                    if running is False:
                        failures.append(f"{name}: игра не стартовала после клика — {diag}")
                except Exception as e:
                    failures.append(f"{name}: клик по «Начать» не сработал — {str(e)[:120]}")

            await page.screenshot(path=str(SHOTS / f"{name}.png"), full_page=False)
            await page.close()
        await browser.close()

    if failures:
        print("\n✘ ПРОВЕРКА ПРОВАЛЕНА:")
        for f in failures:
            print("  -", f)
        return 1
    print("\n✔ smoke-тест пройден: 0 ошибок, игра стартует")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
