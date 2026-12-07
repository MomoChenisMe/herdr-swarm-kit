# 參考圖是怎麼來的

`style/` 的三張參考圖（`reference-crypt.png`、`reference-village.png`、`reference-cast.png`）不進 git：它們是老闆用產圖模型（gpt-image-2.5-sunburst，16:9、1K）照下面的提示詞產生的（2026-12-07）。要跑這個範例，先照提示詞自己產三張，用這三個檔名放進 `style/`。它們只用來定畫法：視角、鏡頭的高度、明暗、用色、人物大小、介面的樣子。圖裡的造型不是遊戲的設定，遊戲的世界觀和造型照 `GAME.md`，由 PM 定。想換風格，就改提示詞自己產三張，用同樣的檔名放進來。

三張共用的開頭（視角和畫法）：

> Intended use: art-style reference screenshot for an original isometric 2D action RPG.
>
> Camera: the classic 2:1 isometric projection of late-1990s action RPGs — floor tiles are diamonds twice as wide as they are tall, walls rise straight up. The camera is very high and very far: the view is very wide. Characters are tiny, each only about one-twentieth of the screen height.
>
> Look: pre-rendered 3D sprites on hand-painted tiles, crisp unsmoothed pixels with visible dithering, realistic proportions. Dark, moody palette: slate grey stone, rust, bone white, moss green; the only bright things are fire and magic.

每張再接自己的場景：

- `reference-crypt.png`：a torch-lit stone crypt seen from very high above; a lone hooded adventurer with a spear surrounded by a horde of about forty tiny monsters; an enormous, over-the-top skill that fills most of the screen — a huge expanding ring of pale blue spirit blades with long glowing trails, more shockwave rings behind it, chain lightning jumping from monster to monster, pillars of light where monsters die, the whole chamber lit cold blue; dozens of pieces of loot fountaining out, some marked by tall beams of light.
- `reference-village.png`：a small walled frontier village at dusk seen from very high above; a cobbled square with a well, timber-and-stone houses, a blacksmith's forge, a merchant's stall, a palisade gate with torches, a stone stairway leading down into a crypt.
- `reference-cast.png`：a line-up on a plain dark background — three playable characters (hooded ranger with a spear, plate warrior with shield and mace, robed mage with staff and floating book) and monsters (moss-covered ghoul, skeleton archer, plague rats, a boss knight in rusted armour twice as tall).

介面（前兩張）：

> Interface, drawn in dark iron and worn leather with small brass rivets, kept small: a low panel along the bottom centre holding a horizontal red life bar above a horizontal blue mana bar on its left, a row of six square skill slots in the middle, and four small potion slots on its right; a small square minimap in the top-right corner. No round orbs, no statues or figures on the panel.

每張都加：

> Constraints: no readable text, no letters, no numbers, no logos, no watermark. Every character, monster, building and interface element is an original design and does not come from any existing game.
