# 恩怨刃 Enmity Blade

A pixel-art wuxia revenge drama in seven scenes (about 2 min 45 s), with the art of *Moonshadow Castle II* and the engine of
*劍氣 Sword Qi*. Live: https://ywchen0711.github.io/enmity-blade/

Ten years ago the Xuanshuang sword school was wiped out in one night. The silver-haired swordsman 蕭寒 hunts the five who
did it, one per act:

| | Scene | Place | The killer | The kill |
|---|---|---|---|---|
| 序幕 | 血夜 | the burning town | five shadows against the fire | — |
| 第一幕 | 荒塚 | the graveyard | 鬼刀, a skeleton soldier | parry and counter: his head comes off |
| 第二幕 | 黑林 | the black forest | 山魈's goblin band | one draw through all five |
| 第三幕 | 夜雨 | the town in the rain | 牛魔, the horned spearman | a pass in the rain; he washes away |
| 第四幕 | 古寺 | the chapel | 骨僧, the skeleton wizard | his fireball cut in two, then him |
| 第五幕 | 月城 | the castle hall | 魔君, the master's brother, a demon | 「恩怨難以改　取命百步內」, the sword qi through his fire |
| 終幕 | 月下 | the moon over the lake | — | he leaves his master's grave |

Tap to start (sound needs a gesture); the chapter buttons jump to any act, 跳過 skips ahead, ←/→ keys too, M mutes.

- `js/main.js` — the timeline, rendering to a 320x180 buffer scaled by whole pixels, text at screen resolution, UI
- `js/scenes.js` — the seven scenes, each a pure function of its local time (with hit-stops)
- `js/hero.js` — the swordsman (blade on the shoulder, planted, swung, the strike), after Sword Qi
- `js/fx.js`, `js/text.js`, `js/art.js`, `js/audio.js` — pixel effects and the shatter, calligraphy, art loading, sound
- `tools/build_assets.py` — builds `assets/` and `js/spritedata.js` from Moonshadow Castle II's packs
- `tools/shots.mjs` — headless screenshots: `node tools/shots.mjs "5:14.98,2:13.0" 1280x720`

Credits and licences: [CREDITS.md](CREDITS.md).
