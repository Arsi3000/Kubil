# Процедурная генерация уровней

Процедурная генерация уровней по мотивам SKIN RUSH.

Файл: `11-levelgen.js` — 58 строк.

## Что объявляет (доступно остальным модулям)

- `generateLevelData` — function
- `generateIntoEditor` — function

## Как править

Меняешь только этот файл, потом в корне проекта:

```
python3 build.py
python3 test_run.py
```

Сборка склеивает модули в один `<script>` в порядке `order.txt`.
