# DOM / состояние игры

Кэш элементов страницы, глобальное состояние игры (позиция, режим, очки), реликвии, ритм-комбо, ghost-реплей, эхо смертей.

Файл: `02-dom-state.js` — 364 строк.

## Что объявляет (доступно остальным модулям)

- `canvas` — const
- `ctx` — const
- `startBtn` — const
- `pauseBtn` — const
- `settingsBtn` — const
- `iconMarkup` — function
- `setButtonContent` — function
- `pauseActions` — const
- `pauseResumeBtn` — const
- `pauseRestartBtn` — const
- `attemptsEl` — const
- `tutorialHintEl` — const
- `tutorialDeaths` — let
- `showTutorial` — function
- `hideTutorial` — function
- `progressEl` — const
- `beatEl` — const
- `bpmEl` — const
- `coinsEl` — const
- `relicComboEl` — const
- `secretsEl` — const
- `modeEl` — const
- `difficultyEl` — const
- `beatIndicator` — const
- `practiceToggle` — const
- `hudToggle` — const
- `uiEl` — const
- `cameraZoomEnabled` — let
- `camZoomEl` — const
- `camShakeEl` — const
- `practiceRow` — const
- `practiceStateEl` — const
- `skinSel` — const
- `cpCountEl` — const
- `practiceDeathsEl` — const
- `cpFlash` — const
- `volumeInput` — const
- `offsetInput` — const
- `bpmInput` — const
- `modeIndicatorEl` — const
- `gravityIndicatorEl` — const
- `editorBtn` — const
- `editor` — const
- `settingsEl` — const
- `portalModeSel` — const
- `orbColorSel` — const
- `colorSel` — const
- `zInput` — const
- `undoBtn` — const
- `redoBtn` — const
- `duplicateBtn` — const
- `locationBanner` — const
- `locNameEl` — const
- `locSubEl` — const
- `musicStatusEl` — const
- `setMusicStatus` — function
- `updateMusicStatus` — function
- `music` — const
- `LEAD_IN` — const
- `CONFIG` — const
- `RELICS` — const
- `BLOCK_LETTERS` — const
- `BLOCK_LETTER_COLORS` — const
- `DIFFICULTY_SCALE` — const
- `difficultyInfo` — function
- `RELIC_SCALE` — const
- `ARTIFACTS` — const
- `artifactInfo` — function
- `objectArtifact` — function
- `relicInfo` — function
- `buffBar` — const
- `BUFF_KEYS` — const
- `buffFlashUntil` — let
- `newBuffs` — function
- `hasBuff` — function
- `useBuff` — function
- `updateBuffBar` — function
- `relicCombo` — let
- `collectedSecrets` — const
- `rhythmCombo` — let
- `rhythmComboEl` — const
- `rhythmMultEl` — const
- `rhythmMultiplier` — function
- `updateRhythmHUD` — function
- `resetRhythm` — function
- `scoreRhythm` — function
- `rhythmFlashUntil` — let
- `flashRhythm` — function
- `GHOST_STEP` — const
- `ghostRecording` — let
- `ghostNextBeat` — let
- `ghostData` — let
- `ghostIndex` — let
- `levelHash` — function
- `loadGhost` — function
- `saveGhost` — function
- `recordGhost` — function
- `ghostPoseAt` — function
- `DEATH_MARK_MAX` — const
- `deathMarks` — let
- `addDeathMark` — function
- `clearDeathMarks` — function
- `drawDeathMarks` — function

## Как править

Меняешь только этот файл, потом в корне проекта:

```
python3 build.py
python3 test_run.py
```

Сборка склеивает модули в один `<script>` в порядке `order.txt`.
