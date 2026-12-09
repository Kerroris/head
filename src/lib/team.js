// Colour and art index of a car. Cars without a chosen colour keep the one of their seat (id).
export const teamOf = (player) => (Number.isInteger(player?.team) ? player.team : player.id);
