# Старт / пауза / продолжение

Кнопки Начать/Продолжить/Пауза, главный игровой цикл requestAnimationFrame.

Файл: `04-loop.js` — 64 строк.

## Что объявляет (доступно остальным модулям)

- `startRun` — function
- `resuming` — let
- `pauseGame` — function
- `togglePause` — function
- `resumeFromPause` — function

## Как править

Меняешь только этот файл, потом в корне проекта:

```
python3 build.py
python3 test_run.py
```

Сборка склеивает модули в один `<script>` в порядке `order.txt`.
