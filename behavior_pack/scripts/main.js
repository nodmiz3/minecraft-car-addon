import { ItemStack, system, world } from "@minecraft/server";

const CAR_TYPE_ID = "myname:jjj";
const KEY_TYPE_ID = "myname:car_key";
const REMOVER_TYPE_ID = "myname:car_remover";
const SHUTTER_TYPE_ID = "myname:shutter";
const SHUTTER_ROTATOR_TYPE_ID = "myname:shutter_rotator";
const SHUTTER_PART_STATE = "myname:shutter_part";
const SHUTTER_OPEN_STATE = "myname:shutter_open";
const CARDINAL_DIRECTION_STATE = "minecraft:cardinal_direction";
const NEXT_SHUTTER_DIRECTION = {
    north: "east",
    east: "south",
    south: "west",
    west: "north"
};
const ITEM_CAR_ID_PROPERTY = "myname:car_id";
const ITEM_KEY_ID_PROPERTY = "myname:key_id";
const ENTITY_KEY_ID_PROPERTY = "myname:key_id";
const LOCKED_PROPERTY = "myname:locked";

function getShutterDirection(permutation) {
    const direction = permutation.getState(CARDINAL_DIRECTION_STATE);
    if (direction === "south" || direction === "east" || direction === "west") {
        return direction;
    }
    return "north";
}

function getShutterColumnOffset(direction) {
    if (direction === "south") return { x: -1, z: 0 };
    if (direction === "east") return { x: 0, z: 1 };
    if (direction === "west") return { x: 0, z: -1 };
    return { x: 1, z: 0 };
}

function getShutterAnchor(location, permutation) {
    const part = permutation.getState(SHUTTER_PART_STATE);
    if (typeof part !== "number" || part < 0 || part > 8) return undefined;

    const row = Math.floor(part / 3);
    const column = part % 3;
    const offset = getShutterColumnOffset(getShutterDirection(permutation));
    return {
        x: location.x - offset.x * column,
        y: location.y - row,
        z: location.z - offset.z * column
    };
}

function getShutterPartLocation(anchor, direction, part) {
    const offset = getShutterColumnOffset(direction);
    const column = part % 3;
    const row = Math.floor(part / 3);
    return {
        x: anchor.x + offset.x * column,
        y: anchor.y + row,
        z: anchor.z + offset.z * column
    };
}

function setShutterOpen(block, isOpen) {
    block.setPermutation(block.permutation.withState(SHUTTER_OPEN_STATE, isOpen));
}

function notifyShutter(player, message) {
    if (player.isValid) {
        player.sendMessage(message);
    }
}

function placeShutterParts(dimension, anchor, direction, player) {
    const root = dimension.getBlock(anchor);
    if (root?.typeId !== SHUTTER_TYPE_ID) {
        notifyShutter(player, "シャッター本体を確認できませんでした。もう一度置いてください。");
        return;
    }
    let rootPermutation;
    try {
        rootPermutation = root.permutation
            .withState(SHUTTER_PART_STATE, 0)
            .withState(SHUTTER_OPEN_STATE, false);
        root.setPermutation(rootPermutation);
    } catch (error) {
        notifyShutter(player, `シャッター本体の状態設定に失敗しました: ${String(error)}`);
        throw error;
    }
    const parts = [];

    for (let part = 1; part < 9; part++) {
        const location = getShutterPartLocation(anchor, direction, part);
        const target = dimension.getBlock(location);
        if (!target || !target.isAir) {
            dimension.spawnItem(new ItemStack(SHUTTER_TYPE_ID), anchor);
            root.setType("minecraft:air");
            notifyShutter(player, "シャッターの周囲が塞がっています。空けてから置き直してください。");
            return;
        }
        parts.push({ part, location });
    }

    for (const { part, location } of parts) {
        try {
            const permutation = rootPermutation.withState(SHUTTER_PART_STATE, part);
            dimension.setBlockPermutation(location, permutation);
        } catch (error) {
            notifyShutter(
                player,
                `シャッターのパーツ${part}を設置できませんでした: ${String(error)}`
            );
            throw error;
        }
    }
    notifyShutter(player, "シャッターを3×3で設置しました。");
}

function toggleShutter(block, player) {
    const anchor = getShutterAnchor(block.location, block.permutation);
    if (!anchor) return;

    const direction = getShutterDirection(block.permutation);
    const isOpen = block.permutation.getState(SHUTTER_OPEN_STATE) === true;
    for (let part = 0; part < 9; part++) {
        const target = block.dimension.getBlock(getShutterPartLocation(anchor, direction, part));
        if (target?.typeId === SHUTTER_TYPE_ID) {
            setShutterOpen(target, !isOpen);
        }
    }

    block.dimension.playSound(isOpen ? "close.iron_door" : "open.iron_door", block.location);
    player?.sendMessage({ translate: isOpen ? "message.shutter.closed" : "message.shutter.opened" });
}

function removeShutterParts(dimension, anchor, direction, brokenLocation) {
    for (let part = 0; part < 9; part++) {
        const location = getShutterPartLocation(anchor, direction, part);
        if (location.x === brokenLocation.x && location.y === brokenLocation.y && location.z === brokenLocation.z) {
            continue;
        }
        const target = dimension.getBlock(location);
        if (target?.typeId === SHUTTER_TYPE_ID) {
            target.setType("minecraft:air");
        }
    }
}

function getLocationKey(location) {
    return `${location.x},${location.y},${location.z}`;
}

function rotateShutter(block, player) {
    const anchor = getShutterAnchor(block.location, block.permutation);
    if (!anchor) return;

    const dimension = block.dimension;
    const root = dimension.getBlock(anchor);
    if (root?.typeId !== SHUTTER_TYPE_ID) return;

    const oldDirection = getShutterDirection(root.permutation);
    const newDirection = NEXT_SHUTTER_DIRECTION[oldDirection];
    const isOpen = root.permutation.getState(SHUTTER_OPEN_STATE) === true;
    const oldLocations = Array.from(
        { length: 9 },
        (_, part) => getShutterPartLocation(anchor, oldDirection, part)
    );
    const oldLocationKeys = new Set(oldLocations.map(getLocationKey));
    const newLocations = Array.from(
        { length: 9 },
        (_, part) => getShutterPartLocation(anchor, newDirection, part)
    );

    for (const location of newLocations) {
        const target = dimension.getBlock(location);
        const isExistingPart = target?.typeId === SHUTTER_TYPE_ID &&
            oldLocationKeys.has(getLocationKey(location));
        if (!target || (!target.isAir && !isExistingPart)) {
            player.sendMessage({ translate: "message.shutter.rotation_blocked" });
            return;
        }
    }

    const basePermutation = root.permutation
        .withState(CARDINAL_DIRECTION_STATE, newDirection)
        .withState(SHUTTER_OPEN_STATE, isOpen);
    for (let part = 0; part < newLocations.length; part++) {
        try {
            dimension.setBlockPermutation(
                newLocations[part],
                basePermutation.withState(SHUTTER_PART_STATE, part)
            );
        } catch (error) {
            player.sendMessage({
                rawtext: [{ text: `シャッターの向きを変更できませんでした: ${String(error)}` }]
            });
            throw error;
        }
    }

    const newLocationKeys = new Set(newLocations.map(getLocationKey));
    for (const location of oldLocations) {
        if (newLocationKeys.has(getLocationKey(location))) continue;
        const target = dimension.getBlock(location);
        if (target?.typeId === SHUTTER_TYPE_ID) {
            target.setType("minecraft:air");
        }
    }

    dimension.playSound("random.pop", anchor, { volume: 0.8, pitch: 1.1 });
    player.sendMessage({ translate: "message.shutter.rotated" });
}

function createKeyId() {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

function sendMessage(player, key) {
    player.sendMessage({ translate: key });
}

function playKeyEffect(car, effect) {
    const location = car.location;
    const dimension = car.dimension;

    if (effect === "locked") {
        dimension.playSound("random.chestclosed", location, { volume: 0.8, pitch: 0.9 });
        dimension.spawnParticle("minecraft:basic_smoke_particle", {
            x: location.x,
            y: location.y + 1,
            z: location.z
        });
        return;
    }

    if (effect === "unlocked") {
        dimension.playSound("random.chestopen", location, { volume: 0.8, pitch: 1.1 });
        for (const offset of [-0.6, 0, 0.6]) {
            dimension.spawnParticle("minecraft:villager_happy", {
                x: location.x + offset,
                y: location.y + 1,
                z: location.z
            });
        }
        return;
    }

    dimension.playSound("random.fizz", location, { volume: 0.6, pitch: 0.8 });
    dimension.spawnParticle("minecraft:basic_smoke_particle", {
        x: location.x,
        y: location.y + 1,
        z: location.z
    });
}

function handleKeyUse(player, car, selectedSlot) {
    if (!player.isValid || !car.isValid) return;

    const inventory = player.getComponent("minecraft:inventory")?.container;
    if (!inventory) {
        sendMessage(player, "message.car_key.inventory_missing");
        return;
    }

    const key = inventory.getItem(selectedSlot);
    if (key?.typeId !== KEY_TYPE_ID) return;

    const entityKeyId = car.getDynamicProperty(ENTITY_KEY_ID_PROPERTY);
    const itemKeyId = key.getDynamicProperty(ITEM_KEY_ID_PROPERTY);
    const itemCarId = key.getDynamicProperty(ITEM_CAR_ID_PROPERTY);

    if (entityKeyId === undefined && itemKeyId === undefined && itemCarId === undefined) {
        const keyId = createKeyId();
        key.setDynamicProperty(ITEM_KEY_ID_PROPERTY, keyId);
        key.setDynamicProperty(ITEM_CAR_ID_PROPERTY, car.id);
        inventory.setItem(selectedSlot, key);
        car.setDynamicProperty(ENTITY_KEY_ID_PROPERTY, keyId);
        car.triggerEvent("myname:lock_vehicle");
        playKeyEffect(car, "locked");
        sendMessage(player, "message.car_key.registered");
        return;
    }

    if (
        typeof entityKeyId !== "string" ||
        typeof itemKeyId !== "string" ||
        entityKeyId !== itemKeyId ||
        itemCarId !== car.id
    ) {
        playKeyEffect(car, "invalid");
        sendMessage(player, "message.car_key.wrong_key");
        return;
    }

    const isLocked = car.getProperty(LOCKED_PROPERTY);
    if (typeof isLocked !== "boolean") {
        sendMessage(player, "message.car_key.state_error");
        return;
    }

    car.triggerEvent(isLocked ? "myname:unlock_vehicle" : "myname:lock_vehicle");
    playKeyEffect(car, isLocked ? "unlocked" : "locked");
    sendMessage(player, isLocked ? "message.car_key.unlocked" : "message.car_key.locked");
}

function handleRemoverUse(player, car, selectedSlot) {
    if (!player.isValid || !car.isValid) return;

    const inventory = player.getComponent("minecraft:inventory")?.container;
    if (!inventory) {
        sendMessage(player, "message.car_key.inventory_missing");
        return;
    }
    if (inventory.getItem(selectedSlot)?.typeId !== REMOVER_TYPE_ID) return;

    const location = car.location;
    const dimension = car.dimension;
    dimension.playSound("random.pop", location, { volume: 0.9, pitch: 0.7 });
    dimension.spawnParticle("minecraft:large_smoke_particle", {
        x: location.x,
        y: location.y + 0.8,
        z: location.z
    });
    car.remove();
    sendMessage(player, "message.car_remover.removed");
}

world.beforeEvents.entityHurt.subscribe((event) => {
    if (event.hurtEntity.typeId === CAR_TYPE_ID) {
        event.cancel = true;
    }
});

system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
    blockComponentRegistry.registerCustomComponent("myname:shutter_redstone", {
        onRedstoneUpdate(event) {
            const isPowered = event.powerLevel > 0;
            const wasPowered = event.previousPowerLevel > 0;
            if (isPowered === wasPowered) return;

            const { block } = event;
            const anchor = getShutterAnchor(block.location, block.permutation);
            if (!anchor) return;

            const direction = getShutterDirection(block.permutation);
            let changed = false;
            for (let part = 0; part < 9; part++) {
                const target = block.dimension.getBlock(
                    getShutterPartLocation(anchor, direction, part)
                );
                if (target?.typeId !== SHUTTER_TYPE_ID) continue;
                if (target.permutation.getState(SHUTTER_OPEN_STATE) === isPowered) continue;

                setShutterOpen(target, isPowered);
                changed = true;
            }

            if (changed) {
                block.dimension.playSound(
                    isPowered ? "open.iron_door" : "close.iron_door",
                    anchor
                );
            }
        }
    });
});

world.afterEvents.playerPlaceBlock.subscribe((event) => {
    const block = event.block;
    if (block.typeId !== SHUTTER_TYPE_ID) return;

    const anchor = { ...block.location };
    const direction = getShutterDirection(block.permutation);
    const dimension = block.dimension;
    notifyShutter(event.player, "シャッターを検出しました。設置しています...");
    const player = event.player;
    system.run(() => placeShutterParts(dimension, anchor, direction, player));
});

world.afterEvents.playerInteractWithBlock.subscribe((event) => {
    if (!event.isFirstEvent || event.block.typeId !== SHUTTER_TYPE_ID) return;

    const itemTypeId = event.beforeItemStack?.typeId ?? event.itemStack?.typeId;
    if (itemTypeId === SHUTTER_ROTATOR_TYPE_ID) return;

    toggleShutter(event.block, event.player);
});

world.afterEvents.itemStartUseOn.subscribe((event) => {
    if (
        event.itemStack?.typeId !== SHUTTER_ROTATOR_TYPE_ID ||
        event.block.typeId !== SHUTTER_TYPE_ID
    ) {
        return;
    }

    rotateShutter(event.block, event.source);
});

world.afterEvents.playerBreakBlock.subscribe((event) => {
    const block = event.block;
    const permutation = event.brokenBlockPermutation;
    const anchor = getShutterAnchor(block.location, permutation);
    if (!anchor) return;

    const direction = getShutterDirection(permutation);
    const brokenLocation = { ...block.location };
    const dimension = event.dimension;
    system.run(() => removeShutterParts(dimension, anchor, direction, brokenLocation));
});

world.beforeEvents.playerInteractWithEntity.subscribe((event) => {
    const itemTypeId = event.itemStack?.typeId;
    if (
        event.target.typeId !== CAR_TYPE_ID ||
        (itemTypeId !== KEY_TYPE_ID && itemTypeId !== REMOVER_TYPE_ID)
    ) {
        return;
    }

    const player = event.player;
    const car = event.target;
    const selectedSlot = player.selectedSlotIndex;
    const inventory = player.getComponent("minecraft:inventory")?.container;
    if (inventory?.getItem(selectedSlot)?.typeId !== itemTypeId) return;

    event.cancel = true;
    system.run(() => {
        if (itemTypeId === REMOVER_TYPE_ID) {
            handleRemoverUse(player, car, selectedSlot);
        } else {
            handleKeyUse(player, car, selectedSlot);
        }
    });
});
