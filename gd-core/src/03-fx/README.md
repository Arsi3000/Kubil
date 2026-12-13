# Частицы, тряска экрана, bloom

Партиклы, тряска камеры, bloom-свечение, реактивные слои фона.

Файл: `03-fx.js` — 718 строк.

## Что объявляет (доступно остальным модулям)

- `Particle` — class
- `particles` — const
- `spawnP` — function
- `rand` — function
- `explode` — function
- `WEATHER` — const
- `weatherState` — const
- `weatherForLocation` — function
- `updateWeather` — function
- `analyzeDifficulty` — function
- `updateBoss` — function
- `screenShake` — let
- `bloomEnabled` — let
- `glowEnabled` — let
- `difficultySel` — const
- `bpmDetectBtn` — const
- `startTime` — let
- `SPEED_STEPS` — const
- `speedState` — let
- `resetSpeedState` — function
- `distanceAtElapsed` — function
- `isRunning` — let
- `paused` — let
- `pausedElapsed` — let
- `attempts` — let
- `coinsCollected` — let
- `collectedCoins` — const
- `collectedOrbs` — const
- `CHECKPOINT_EVERY` — const
- `practiceMode` — let
- `checkpoints` — let
- `reachedCheckpoint` — let
- `respawnBeat` — let
- `respawnSnapshot` — let
- `respawnAt` — let
- `cpFlashUntil` — let
- `deathsInPractice` — let
- `LOCATION_PRESETS` — const
- `DEFAULT_LOCATION` — const
- `LEVEL_DATA` — const
- `level` — let
- `currentLevelData` — let
- `uidCounter` — let
- `normalizeObject` — function
- `buildLevel` — function
- `buildCheckpoints` — function
- `updatePracticeUI` — function
- `snapshotMode` — function
- `checkpointIndexAtBeat` — function
- `speedAtBeat` — function
- `modeAtBeat` — function
- `player` — let
- `cameraX` — let
- `getCeilingHeight` — function
- `updateGravityIndicator` — function
- `darkenColor` — function
- `brighten` — function
- `neonAlpha` — function
- `neonLine` — function
- `getLocationForBeat` — function
- `getLocationForX` — function
- `currentLocationName` — let
- `bannerHideAt` — let
- `showLocationBanner` — function
- `updateCurrentLocation` — function
- `updateModeIndicator` — function
- `applyPlayerSize` — function
- `setMode` — function
- `flipGravity` — function
- `resetPlayer` — function
- `resize` — function

## Как править

Меняешь только этот файл, потом в корне проекта:

```
python3 build.py
python3 test_run.py
```

Сборка склеивает модули в один `<script>` в порядке `order.txt`.
