/* 异锁之心 · 桌面铅印图案 */
const glyph = (() => {
  const plates = {
    broadcast:'M12 7.4 16 12 12 16.6 8 12zM6.4 5.7 8 7.5a6 6 0 0 0 0 9l-1.6 1.8a8.4 8.4 0 0 1 0-12.6zm11.2 0a8.4 8.4 0 0 1 0 12.6L16 16.5a6 6 0 0 0 0-9zM3.9 2.8l1.5 1.7a10 10 0 0 0 0 15l-1.5 1.7a12.25 12.25 0 0 1 0-18.4zm16.2 0a12.25 12.25 0 0 1 0 18.4l-1.5-1.7a10 10 0 0 0 0-15z',
    search:'M10 1a9 9 0 1 0 5.2 16.35l5.6 5.6 2.2-2.2-5.6-5.6A9 9 0 0 0 10 1zm0 3a6 6 0 1 1 0 12 6 6 0 1 1 0-12z',
    earlier:'M1.5 15 12 5l10.5 10-2.8 2.8L12 10.5l-7.7 7.3z',
    later:'M1.5 9 12 19l10.5-10-2.8-2.8L12 13.5 4.3 6.2z',
    duplicate:'M1 1h16v4H5v12H1zm6 6h16v16H7zm3 3v10h10V10z',
    exit:'M1 2h10v3H4v14h7v3H1zM7 10.5h11l-3.5-3.6L17 4.7l7 7.3-7 7.3-2.5-2.2 3.5-3.6H7z',
    checkmark:'M2 12l3-3 5 5 9-10 3 3-12 13z',
    list: 'M1 4h4v4H1zM8 5h15v2H8zM1 10h4v4H1zM8 11h15v2H8zM1 16h4v4H1zM8 17h15v2H8z',
    plus: 'M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z',
    minus: 'M3 10h18v4H3z',
    close: 'M3 5l2-2 7 7 7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7z',
    gear: 'M10 1h4l.7 3 1.8.8 2.7-1.6 2.4 3-2 2.5.5 1.7 3 .8-.4 3.8-3 .4-1 1.7 1.1 2.7-3.1 2.1-2.3-2.2-1.9.4-1.4 2.9-3.5-1.2.2-3-1.4-1.3-3 .7-1.7-3.5 2.4-2v-2l-2.6-1.8L3 5.4l3 .6 1.7-1.1zM8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
    swords: 'M1 1l5 1 12 13 2-2 1.5 1.7-2.4 2.5 4 3.7-2.2 2.2-3.8-4-2.4 2.5L13 20l2-2L2 6zM23 1l-1 5-7 6-2.6-2.8L18 2zM9 13l2 2-2.7 3 2.1 2-1.3 1.4L7 19.3 3 23l-2-2 3.7-4L2.5 15 4 13.4l2.2 2.1z',
    edit: 'M2 17L16 3l5 5L7 22l-6 1zm15-15 1-1q1-1 2 0l3 3q1 1 0 2l-1 1z',
    image: 'M2 3h20v18H2zm2 2v12l5-5 3 3 4-6 4 8V5zm2 3.5a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
    flame: 'M11 0c1 6-6 8-4 13-2-1-3-3-3-5-4 7-2 14 6 16-4-4 1-6 2-11 1 4 7 6 2 11 8-2 10-10 5-16 0 3-1 4-2 4 1-5-2-10-6-12z',
    hourglass: 'M3 1h18v3H3zm2 4h14c0 4-2 5-5 7 3 2 5 4 5 7H5c0-3 2-5 5-7C7 10 5 9 5 5zm2 1 1 2h8l1-2zm5 7-4 5 4-2 4 2zM3 20h18v3H3z',
    relations: 'M8 6a4 4 0 1 0 8 0 4 4 0 1 0-8 0M6 21v-5q0-5 6-5t6 5v5zM1 9a3 3 0 1 0 6 0 3 3 0 1 0-6 0m-1 10v-4q1-3 6-2-2 2-1.5 6zm17-10a3 3 0 1 0 6 0 3 3 0 1 0-6 0m2.5 10q.5-4-1.5-6 5-1 6 2v4z',
    eye: 'M0 12Q12-1 24 12 12 25 0 12zm6.8 0a5.2 5.2 0 1 0 10.4 0 5.2 5.2 0 1 0-10.4 0m2.5 0a2.7 2.7 0 1 0 5.4 0 2.7 2.7 0 1 0-5.4 0M11 5l1-5 1 5zm0 14 1 5 1-5zM6 6 4 2l4 3zm12 0 2-4-4 3zM6 18l-2 4 4-3zm12 0 2 4-4-3z',
    heart:'M12 22C9 19 1 14 1 8 1 1 9 0 12 6 15 0 23 1 23 8c0 6-8 11-11 14z',
    shield:'M12 1 22 5 21 14Q19 20 12 23 5 20 3 14L2 5zM12 4v16q5-3 6-7l1-6z',
    hope:'M12 0 15 8 21 3 17 10 24 12 17 14 21 21 14 16 12 24 10 16 3 21 7 14 0 12 7 10 3 3 10 8z',
    skull:'M3 11a9 9 0 1 1 18 0v5l-4 1-1 5h-2v-3h-1v3h-2v-3h-1v3H8l-1-5-4-1zm2-2q0 8 6 3zm14 0-6 3q6 5 6-3zm-7 4-1.5 4 1.5-1 1.5 1z',
    anchor:'M8.5 4a3.5 3.5 0 1 1 5 3v2h5v2.5h-5V19q4-.5 5-3l-2-1 6-3-1 7-1-1q-4 4-8.5 5.5Q7 22 3.5 18l-1 1-1-7 6 3-2 1q1 2.5 5 3v-7.5h-5V9h5V7q-2-1-2-3zm2 0a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0',
    temple:'M1 8 12 1l11 7v1H1zm9-2h4l-2-2zm-7 4h3v8H3zm5 0h3v8H8zm5 0h3v8h-3zm5 0h3v8h-3zM2 19h20v1H2zM0 21h24v2H0z',
    badge:'M12 1 16 3l4-1 3 5Q20 10 21 14T12 24Q2 18 3 14T1 7l3-5 4 1zm0 4-2 5H5l4 3-1 5 4-3 4 3-1-5 4-3h-5z',
    crown:'M2 18 0 5l6 6 2-7 2 5 2-8 2 8 2-5 2 7 6-6-2 13zm10-7-2 3 2 2 2-2zM3 20h18v2H3z',
    moon:'M15 1C-1 2-2 22 13 23q7 0 10-7C9 23 3 5 15 1zM18 3l1 5 5 1-5 1-1 5-1-5-5-1 5-1z',
    undo:'M1 10l9-8v5q13 0 13 14-4-10-13-9v5z',
    cards:'M8 2h14v19H8zm7 4-4 5 4 6 4-6zM6 5 1 7l4 16 9-1H6z',
    dossier:'M2 2h15l5 5v15H2zM16 3v5h5zM9 5a3 3 0 1 0 0 6 3 3 0 1 0 0-6M4 16h10q0-4-5-4t-5 4m12-5v1.7h4V11zm0 3.3V16h4v-1.7zM4 18v1.5h16V18z',
    down:'M10 2h4v10h5l-7 7-7-7h5zM2 20h20v2H2z',
    up:'M10 18h4V8h5l-7-7-7 7h5zM2 20h20v2H2z',
    play:'M5 2v20l16-10z',pause:'M5 3h5v18H5zm9 0h5v18h-5z',
    link:'M12 0l5 5-4 4v3l5 3 2-2 4 5-4 5-5-5 1-1-4-2-4 2 1 1-5 5-4-5 4-5 2 2 5-3V9L7 5zM12 3l-2 2 2 2 2-2z',
    star:'M12 0l2.5 9.5L24 12l-9.5 2.5L12 24l-2.5-9.5L0 12l9.5-2.5z'
  };
  const icons = window.__DESK_ART__.icons;
  return name => {
    if (name === 'stress') return '<i class="glyph desk-stress" aria-hidden="true"></i>';
    const crossed = name === 'no-portrait';
    const key = crossed ? 'person-fill' : name;
    if (Object.hasOwn(icons,key)) {
      const slash = crossed ? '<path stroke="var(--slash-edge,#222)" stroke-width="3" d="M2 2l12 12"/><path stroke="currentColor" stroke-width="1.35" d="M2 2l12 12"/>' : '';
      return `<svg aria-hidden="true" class="glyph" viewBox="0 0 16 16" fill="currentColor">${icons[key]}${slash}</svg>`;
    }
    return '<svg aria-hidden="true" class="glyph" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="' + plates[name] + '"/></svg>';
  };
})();

function battleSeal() {
  return `<div class="versus" aria-hidden="true">
    <svg viewBox="-32 -54 64 108" fill="currentColor">
      <circle r="27" fill="var(--ink)"/>
      <circle r="25" fill="none" stroke="currentColor" stroke-width="2" pathLength="40"
        stroke-dasharray="6 4" stroke-dashoffset="-2"/>
      <path d="M0-54 4-29 11-25 3-22 0-15-3-22-11-25-4-29Z
               M0 54 4 29 11 25 3 22 0 15-3 22-11 25-4 29Z
               M-32 0-23-3-15 0-23 3ZM32 0 23-3 15 0 23 3Z"/>
    </svg>
    ${glyph('swords')}
  </div>`;
}

function occultSeal() {
  const marks = Array.from({length: 120}, (_, i) => {
    const major = i % 10 === 0;
    const len = major ? 47 : i % 5 === 0 ? 30 : 13;
    return `<g transform="rotate(${i * 3})"><path d="M-1 336v${len}h2v-${len}z" fill="currentColor"/>
      ${major ? '<path fill="currentColor" d="M-6 396 0 387 6 396 0 405zM-2 314 0 283 2 314z"/>' : ''}</g>`;
  }).join('');
  return `<svg viewBox="-450 -450 900 900"><g fill="none" stroke="currentColor">
    <circle r="330" stroke-width="4"/><circle r="323"/><circle r="351"/><circle r="381"/>
    <circle r="396" stroke-width="2"/><circle r="401"/>
    <path d="M0-323 280 162H-280zM0 323 280-162H-280zM-323 0 162 280V-280zM323 0-162 280V-280z" stroke-width="2"/>
    ${marks}</g></svg>`;
}
