export const MISSION_XP = { storia: 50, secondaria: 25, free: 10, evento: 25 };
export const BOSS_XP = 100;

export const missionXp = mission => mission.boss ? BOSS_XP : (MISSION_XP[mission.type] ?? MISSION_XP.secondaria);

export const timeXp = minutes => minutes >= 1 ? Math.floor(minutes / 15) * 10 : 0;

export const level = xp => {
  let value = 1, rest = xp, need = 100;
  while (rest >= need) {
    rest -= need;
    value += 1;
    need += 50;
  }
  return { level: value, inLevel: rest, toNext: need };
};
