# Отрисовка (включая скины игрока)

Вся отрисовка: фон, платформы, шипы, игрок, процедурные скины, HUD.

Файл: `07-render.js` — 649 строк.

## Что объявляет (доступно остальным модулям)

- `render` — function
- `MODE_COLORS` — const
- `playerColor` — function
- `drawCubeCyber` — function
- `drawShipCyber` — function
- `drawCubeDragon` — function
- `drawShipDragon` — function
- `drawCubeRacer` — function
- `drawShipRacer` — function
- `SKIN_DRAW` — const
- `drawPlayer` — function
- `drawShipPath` — function

## Как править

Меняешь только этот файл, потом в корне проекта:

```
python3 build.py
python3 test_run.py
```

Сборка склеивает модули в один `<script>` в порядке `order.txt`.
