const ACTION_IDS = {
  coolGear: 'react-cool',
  coolAdrenaline: 'react-adrenaline-cool',
  adrenaline: 'react-adrenaline',
  boost: 'react-boost',
  finishReact: 'finish-react',
  discard: 'discard',
};

export function actionAnchor(action) {
  return action.type === 'slip' ? (action.use ? 'slip-yes' : 'slip-no') : ACTION_IDS[action.type];
}

export function permits(allowed, id) {
  if (!allowed) return true;
  return allowed instanceof Set ? allowed.has(id) : allowed.includes(id);
}

export const permitsCard = (allowed, index) => permits(allowed, 'hand') || permits(allowed, 'card-' + index);

/** race.allowed from a step's allow list: null leaves every control free, [] disables them all. */
export const allowedSet = (allow) => allow && new Set(allow);
