// Gear change rules: keep or move one gear for free, jump two for 1 heat, never more.

export const GEARS = [1, 2, 3, 4];

const FREE = { cost: 0, disabled: false, reason: '' };

export function gearOption(currentGear, targetGear, engineHeat) {
  const distance = Math.abs(targetGear - currentGear);
  if (distance === 0) return { ...FREE, label: 'actual' };
  if (distance === 1) return { ...FREE, label: 'gratis' };
  if (distance > 2) {
    return { cost: 0, disabled: true, label: 'lejos', reason: 'Solo puedes cambiar hasta dos marchas.' };
  }
  if (engineHeat < 1) {
    return { cost: 1, disabled: true, label: 'sin calor', reason: 'No tienes calor para saltar dos marchas.' };
  }
  return { cost: 1, disabled: false, label: '1 calor', reason: '' };
}
