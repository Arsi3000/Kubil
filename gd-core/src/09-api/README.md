# Stage 3 API

Публичный __levelAPI для внешних скриптов и автотестов.

Файл: `09-api.js` — 46 строк.

## Что объявляет (доступно остальным модулям)

- `rebuildLevel` — function
- `saveLevel` — function
- `loadLevel` — function
- `exportLevel` — function
- `importLevel` — function

## Как править

Меняешь только этот файл, потом в корне проекта:

```
python3 build.py
python3 test_run.py
```

Сборка склеивает модули в один `<script>` в порядке `order.txt`.
