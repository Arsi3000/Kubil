# Ввод: тач, мышь, клавиатура

Обработчики тача, мыши и клавиатуры: прыжок, удержание, свайпы, pinch.

Файл: `05-input.js` — 262 строк.

## Что объявляет (доступно остальным модулям)

- `tryActivateOrb` — function
- `onAction` — function
- `SKINS` — const
- `playerSkin` — let

## Как править

Меняешь только этот файл, потом в корне проекта:

```
python3 build.py
python3 test_run.py
```

Сборка склеивает модули в один `<script>` в порядке `order.txt`.
