// 工坊、桌面手牌与车卡器使用相同的卡面姿态和光源坐标。
export function poseCard(pose, x, y) {
  pose.style.setProperty('--rx', -y * 10 + 'deg');
  pose.style.setProperty('--ry', x * 13 + 'deg');
  pose.style.setProperty('--light', (50 + 48*x) + '% ' + (50 + 48*y) + '%');
}

export function followCard(pose, pointer) {
  const rect = pose.getBoundingClientRect();
  const norm = v => Math.min(1, Math.max(-1, 2*v - 1));
  poseCard(pose, norm((pointer.clientX - rect.left)/rect.width), norm((pointer.clientY - rect.top)/rect.height));
}

export function dragCard(turn, angle, dx, width) {
  const progress = Math.max(-1, Math.min(1, dx / Math.min(320, width * .64)));
  turn.classList.add('dragging');
  turn.style.setProperty('--turn', (angle + progress * 165) + 'deg');
}

export function flipDirection(dx, dy, width) {
  return Math.abs(dx) > Math.max(Math.abs(dy), Math.min(68, width * .16)) ? Math.sign(dx) : 0;
}
