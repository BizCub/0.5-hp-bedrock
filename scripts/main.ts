import { EntityDamageCause, GameMode, Player, system, world } from "@minecraft/server";

const replaying = new Set<string>();

world.beforeEvents.entityHurt.subscribe(event => {
    if (event.damageSource.cause !== EntityDamageCause.fall || event.damage <= 0 || event.cancel) return;

    const player = event.hurtEntity;
    if (!(player instanceof Player) || replaying.has(player.id)) return;

    const damage = event.damage;
    const observed = player.getComponent("minecraft:health")?.currentValue;
    if (observed === undefined || damage <= observed - 1) return;

    event.cancel = true;
    system.runTimeout(() => {
        if (!player.isValid) return;
        const mode = player.getGameMode();
        if (mode !== GameMode.Survival && mode !== GameMode.Adventure) return;

        const health = player.getComponent("minecraft:health");
        if (!health || health.currentValue <= 0) return;

        const hp = health.currentValue;
        const capped = damage > hp - 1;
        const amount = capped ? Math.min(0.001, hp / 2) : damage;
        const id = player.id;
        replaying.add(id);
        try {
            player.applyDamage(amount, { cause: EntityDamageCause.fall });
            if (capped && health.currentValue > 0) health.setCurrentValue(Math.min(1, hp));
        } finally {
            replaying.delete(id);
        }
    }, 2);
});
