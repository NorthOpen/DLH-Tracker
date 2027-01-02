function bindDeskTilt(desk, menu, modal, toast) {
  'use strict';
  const phone = navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    matchMedia('(pointer:coarse) and (hover:none)').matches;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const button = menu.querySelector('[data-do=tilt]');
  const parts = desk.querySelectorAll('.logotype,.toolbar,#heat,#fearTrack,.wing,#hand');
  const key = 'dlh.tilt.' + location.pathname;
  let enabled = false, active = false, frame = 0, timeout = 0;
  let position = 0, pointer = null;

  function paint() {
    frame = 0;
    const x = Campaign.clamp(position,-1,1);
    const side = Math.sign(x) * Math.max(0,Math.abs(x) - .06) / .94;
    desk.style.setProperty('--roll', (side * 3.6).toFixed(2) + 'deg');
    if (!pointer) return;
    const boxes = Array.from(parts, el => el.getBoundingClientRect());
    parts.forEach((el,i) => {
      const rect = boxes[i];
      const dx = (pointer.x - rect.left - rect.width/2) / innerWidth;
      const dy = (pointer.y - rect.top - rect.height/2) / innerHeight;
      const weight = Math.exp(-5.2 * (dx*dx + dy*dy));
      const drop = (el.id === 'hand' ? 4 : 9) * weight * Math.abs(side);
      el.style.setProperty('--sink',drop.toFixed(1) + 'px');
    });
  }
  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    pointer = null;
    desk.style.removeProperty('--roll');
    parts.forEach(el => el.style.removeProperty('--sink'));
  }
  function mouseMove(e) {
    if (e.pointerType !== 'mouse') return;
    pointer = {x:e.clientX,y:e.clientY};
    position = e.clientX / innerWidth * 2 - 1;
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function orient({beta, gamma}) {
    const angle = ((screen.orientation?.angle ?? window.orientation ?? 0) + 360) % 360;
    const landscape = angle === 90 || angle === 270;
    if (!Number.isFinite(landscape ? beta : gamma)) return;
    clearTimeout(timeout);
    // 取重力在屏幕左右方向的分量，避免竖握时 gamma 跳变让画面翻转。
    const rad = Math.PI / 180;
    const pitch = Number.isFinite(beta) ? beta * rad : 0;
    const roll = landscape ? Math.sin(pitch) : Math.cos(pitch) * Math.sin(gamma * rad);
    position = (angle < 180 ? roll : -roll) / Math.sin(25 * rad);
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function sync() {
    const next = enabled && !reduced.matches && !document.hidden && !desk.hidden && menu.hidden && !modal.open && !document.querySelector('#diceDialog').open;
    if (next === active) return;
    active = next;
    if (!active) {
      window.removeEventListener('deviceorientation',orient);
      desk.removeEventListener('pointermove',mouseMove);
      clearTimeout(timeout);
      reset();
    } else if (phone) {
      window.addEventListener('deviceorientation',orient);
      timeout = setTimeout(() => {
        setEnabled(false);
        toast('未收到倾斜数据，请检查浏览器的传感器权限');
      },4000);
    } else {
      desk.addEventListener('pointermove',mouseMove,{passive:true});
    }
  }
  function setEnabled(value) {
    enabled = value;
    button.setAttribute('aria-pressed',value);
    button.querySelector('span').textContent = value ? '开' : '关';
    sync();
  }
  async function toggle() {
    if (!enabled && reduced.matches) return toast('请先关闭系统的「减少动态效果」');
    if (!enabled && phone) {
      const sensor = window.DeviceOrientationEvent;
      if (!window.isSecureContext) return toast('请通过 HTTPS 打开页面以使用手机倾斜');
      if (!sensor) return toast('当前浏览器不支持手机倾斜');
      if (typeof sensor.requestPermission === 'function') {
        button.disabled = true;
        try {
          if (await sensor.requestPermission() !== 'granted') return toast('未获得倾斜传感器权限');
        } catch {
          return toast('无法访问倾斜传感器，请检查浏览器权限');
        } finally {
          button.disabled = false;
        }
      }
    }
    setEnabled(!enabled);
    if (!phone) {
      try { sessionStorage.setItem(key,enabled ? '1' : '0'); } catch { /* 仅本次有效 */ }
    }
    return enabled;
  }

  if (!phone) {
    try { enabled = sessionStorage.getItem(key) === '1'; } catch { /* 默认关闭 */ }
    desk.addEventListener('pointerleave',reset);
  }
  setEnabled(enabled);
  reduced.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  modal.addEventListener('close',sync);
  window.addEventListener('resize',reset);
  window.addEventListener('blur',reset);
  return {sync,toggle};
}
