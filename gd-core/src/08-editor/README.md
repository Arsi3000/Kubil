# Редактор уровней

Редактор уровней: каталог объектов, палитра, сетка, zoom/pan, undo/redo, сохранение, контекстное меню, звуки и голосовые комменты.

Файл: `08-editor.js` — 1354 строк.

## Что объявляет (доступно остальным модулям)

- `GRID_SNAP_BEAT` — const
- `E2_UNIT` — const
- `OBJECT_CATALOG` — const
- `editor2State` — const
- `testingFromEditor` — let
- `lastBlindZone` — let
- `bossState` — let
- `e2Canvas` — function
- `e2CatItem` — function
- `renderEditor2Palette` — function
- `updateEditor2Status` — function
- `openEditor2` — function
- `closeEditor2` — function
- `startEditor2Test` — function
- `returnToEditor2` — function
- `e2WorldFromClient` — function
- `e2ScreenFromWorld` — function
- `e2Snap` — function
- `e2DrawWave` — function
- `e2Draw` — function
- `drawEditorObjects2` — function
- `e2OnDown` — function
- `e2OnMove` — function
- `e2OnUp` — function
- `checkEditor2LongPress` — function
- `openE2Context` — function
- `closeE2Context` — function
- `e2DuplicateSelected` — function
- `e2Copy` — function
- `e2Paste` — function
- `e2DeleteSelected` — function
- `e2PropsSelected` — function
- `e2ApplyProps` — function
- `e2CycleArtifact` — function
- `e2LocationList` — function
- `renderE2Locations` — function
- `toggleE2Locations` — function
- `onE2LocationChange` — function
- `e2AddLocation` — function
- `e2MusicConfig` — function
- `renderE2Sound` — function
- `toggleE2Sound` — function
- `onE2SoundInput` — function
- `e2PreviewSound` — function
- `voiceNotes` — let
- `voiceRecorder` — let
- `renderVoiceNotes` — function
- `startVoiceRecord` — function
- `stopVoiceRecord` — function
- `cancelVoiceRecord` — function
- `playVoiceNote` — function
- `updateVoiceNotes` — function
- `e2UndoStack` — const
- `e2RedoStack` — const
- `E2_UNDO_LIMIT` — const
- `e2PushUndo` — function
- `e2ApplySnap` — function
- `e2Undo` — function
- `e2Redo` — function
- `e2PlaceAt` — function
- `e2EraseAt` — function
- `saveEditor2Draft` — function
- `maybeAutosave` — function
- `selectedTool` — let
- `selectedObject` — let
- `selectedObjects` — let
- `isDragging` — let
- `dragStart` — let
- `editorCamX` — let
- `undoStack` — const
- `redoStack` — const
- `UNDO_LIMIT` — const
- `snapshotObjects` — function
- `pushUndo` — function
- `updateUndoButtons` — function
- `applySnapshot` — function
- `undo` — function
- `redo` — function
- `Z_DEFAULT` — const
- `objZ` — function
- `colorHex` — function
- `sortedByZ` — function
- `hitTest` — function
- `findHit` — function
- `updateObjectList` — function
- `syncInspector` — function
- `removeObject` — function
- `removeSelected` — function
- `duplicateSelected` — function
- `makeObject` — function
- `worldFromEvent` — function
- `onEditorPointerDown` — function
- `onEditorPointerMove` — function
- `onEditorPointerUp` — function
- `drawEditorOverlay` — function

## Как править

Меняешь только этот файл, потом в корне проекта:

```
python3 build.py
python3 test_run.py
```

Сборка склеивает модули в один `<script>` в порядке `order.txt`.
