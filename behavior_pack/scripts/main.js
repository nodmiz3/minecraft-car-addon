import { system, world } from "@minecraft/server";

const CAR_TYPE_ID = "myname:jjj";
const KEY_TYPE_ID = "myname:car_key";
const REMOVER_TYPE_ID = "myname:car_remover";
const ITEM_CAR_ID_PROPERTY = "myname:car_id";
const ITEM_KEY_ID_PROPERTY = "myname:key_id";
const ENTITY_KEY_ID_PROPERTY = "myname:key_id";
const LOCKED_PROPERTY = "myname:locked";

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
