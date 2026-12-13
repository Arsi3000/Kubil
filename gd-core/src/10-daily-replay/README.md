# Уровень дня и реплей-театр

Уровень дня (детерминированный по дате) и реплей-театр.

Файл: `10-daily-replay.js` — 192 строк.

## Что объявляет (доступно остальным модулям)

- `DAILY_VERSION` — const
- `BUILTIN_LEVELS` — const
- `hashString` — function
- `getPlayerId` — function
- `utcDay` — function
- `loadDailyLevel` — function
- `replayPanel` — const
- `replayInput` — const
- `replayStatus` — const
- `replayScrub` — const
- `theaterData` — let
- `theaterIdx` — let
- `theaterPlaying` — let
- `theaterSpeed` — let
- `theaterBaseBeat` — let
- `showStatus` — function
- `encodeReplay` — function
- `decodeReplay` — function
- `theaterFrameAt` — function
- `drawTheaterGhost` — function
- `theaterStartAt` — let

## Как править

Меняешь только этот файл, потом в корне проекта:

```
python3 build.py
python3 test_run.py
```

Сборка склеивает модули в один `<script>` в порядке `order.txt`.
