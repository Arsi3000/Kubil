# Физика и столкновения

Движение игрока, гравитация, столкновения с препятствиями, режимы куб/корабль/шар, чекпоинты practice-режима.

Файл: `06-physics.js` — 532 строк.

## Что объявляет (доступно остальным модулям)

- `applySlopes` — function
- `checkPads` — function
- `updatePlayerPhysics` — function
- `checkCollisions` — function
- `die` — function
- `processRespawn` — function
- `checkPortals` — function
- `portalThisFrame` — let
- `checkTriggers` — function
- `findTriggerTargets` — function
- `applyTrigger` — function
- `updateGravityZones` — function
- `lastTime` — let
- `gameLoop` — function
- `update` — function

## Как править

Меняешь только этот файл, потом в корне проекта:

```
python3 build.py
python3 test_run.py
```

Сборка склеивает модули в один `<script>` в порядке `order.txt`.
