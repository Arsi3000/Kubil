#!/usr/bin/env python3
"""Smoke-тест сборки Kubil для GitHub Actions.

Зачем: на VPS агента 1 ядро / 2 ГБ, и Chromium рядом с gateway (1 ГБ RSS) убивается
системой по памяти. Здесь, в раннере Actions, 16 ГБ — проверка проходит.

Проверяет: страница открылась, ошибок консоли нет, канвас/кнопка/API на месте,
игра стартует и живёт несколько секунд. Кладёт скриншоты в build/_ci/.

Выход с кодом 1 = проверка провалена, публикация не должна идти.
"""
import asyncio, pathlib, sys

from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]      # корень репозитория
PAGE = ROOT / "index.html"
SHOTS = ROOT / "build" / "_ci"
MAX_ERRORS = 0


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
                    await page.click("#start-btn", timeout=10000)
                    await page.wait_for_timeout(2500)
                    running = await page.evaluate(
                        "() => typeof isRunning !== 'undefined' ? !!isRunning : null")
                    print(f"    после старта isRunning = {running}")
                    if running is False:
                        failures.append(f"{name}: игра не стартовала после клика")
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
