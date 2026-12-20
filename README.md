# Minecraft Car Add-on

Bedrock Edition add-on containing a drivable car, individually registered car keys, and a car remover item.

## Features

- Cars spawn unlocked.
- The first car key used on a car is registered to it and locks it. Only that key can subsequently lock or unlock that car.
- Cars ignore damage.
- The car remover item deletes the targeted car and is not consumed.
- Locking, unlocking, and removal have sound and particle effects.
- The car has a turquoise body, pale trim, large windows, and black wheels.
- The car model is enlarged by 35% for better visibility.
- The iron shutter automatically forms a 3-by-3 panel, opens and closes when interacted with or powered by redstone, and can be removed by breaking any panel block.
- Use the shutter rotator on any shutter block to rotate its expansion direction by 90 degrees. The rotator is not consumed.

## Crafting recipes

Craft these items at a crafting table:

- Car spawn egg: 4 iron ingots, 2 redstone dust, and 1 minecart.
- Car key: 1 gold ingot and 2 iron nuggets.
- Car remover: 4 iron ingots and 1 redstone dust.
- Shutter: 8 iron ingots and 1 redstone dust.
- Shutter rotator: 1 iron ingot, 1 redstone dust, and 1 stick.

## Installation

Download `car-addon.mcaddon` and open it with Minecraft, or enable both packs manually in a world. The add-on list shows a Behavior Pack and a Resource Pack; both are required. This add-on uses the stable `@minecraft/server` Script API and requires Minecraft Bedrock 1.26.40 or newer.

## Items

```text
/give @s myname:car_key
/give @s myname:car_remover
/give @s myname:shutter
/give @s myname:shutter_rotator
```
