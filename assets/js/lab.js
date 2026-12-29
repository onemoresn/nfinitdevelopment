/* Native document scrolling drives a separate, decorative camera. */
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const menu = $('#tour-menu');
  const nav = $('#tour-nav');
  function toggleMenu(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', open);
    if (open) nav.querySelector('a').focus({preventScroll:true});
  }
  menu.addEventListener('click', () => toggleMenu(!nav.classList.contains('open')));
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) toggleMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      toggleMenu(false);
      menu.focus();
    }
  });

  const camera = $('.camera');
  if (!camera) return;
  const stations = all('.station');
  const controls = all('.dock a');
  const plates = all('.shot');
  const shots = all('.shot:not(.threshold)');
  const room = $('.threshold');
  const developer = $('.developer');
  const greeting = $('#greeting');
  const hand = $('#hand');
  const explore = $('#explore');
  const motion = $('#motion');
  const sound = $('#sound');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduced.matches;
  let current = -1;
  let position = 0;
  let target = 0;
  let offsets = [], overflow = [];
  let frameId, lastTime, effectFrame;
  let audio;

  // Stagger the letters while keeping each complete heading accessible.
  for (const heading of all('#services h2, #portfolio h2')) {
    const text = heading.textContent;
    heading.setAttribute('aria-label', text);
    heading.replaceChildren();
    [...text].forEach((letter, i) => {
      const span = document.createElement(letter === '.' ? 'em' : 'span');
      span.className = 'letter';
      span.setAttribute('aria-hidden', 'true');
      span.style.setProperty('--i', i);
      span.textContent = letter === ' ' ? '\u00a0' : letter;
      heading.append(span);
    });
  }

  for (const button of all('[data-open]')) {
    const dialog = document.getElementById(button.dataset.open);
    button.addEventListener('click', () => {
      dialog.showModal();
      dialog.scrollTop = 0;
      updatePlayback();
      dialog.querySelector('video')?.play().catch(() => {});
    });
  }
  // Keep the regular YouTube links usable without JS or when opening a new tab.
  const player = $('.channel-player');
  const embed = player.querySelector('iframe');
  for (const episode of all('.episodes a')) {
    episode.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const id = new URL(episode.href).searchParams.get('v');
      embed.title = episode.querySelector('strong').textContent;
      $('#episode-title').textContent = embed.title;
      player.querySelector('a').href = episode.href;
      player.showModal();
      updatePlayback();
      embed.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1`;
    });
  }
  player.addEventListener('close', () => embed.removeAttribute('src'));

  for (const dialog of all('.panel')) {
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      dialog.querySelector('video')?.pause();
      updatePlayback();
    });
  }
  // Bookmarks for the former inline sections now open their detail panels.
  function openLinkedPanel() {
    const dialog = document.getElementById(location.hash.slice(1));
    if (!dialog?.matches('dialog.panel') || dialog.open) return;
    const button = $(`[data-open="${dialog.id}"]`);
    button.closest('.station').scrollIntoView({behavior:'instant'});
    dialog.showModal();
    updatePlayback();
  }

  function activate(index) {
    if (current === index) return;
    current = index;
    stations.forEach((station, i) => {
      station.classList.toggle('live-copy', i === index);
      shots[i].classList.toggle('live', i === index);
      if (i === index) controls[i].setAttribute('aria-current', 'step');
      else controls[i].removeAttribute('aria-current');
    });
    for (const link of all('#tour-nav a')) {
      if (link.hash === controls[index].hash) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    const next = (index + 1) % stations.length;
    explore.href = controls[next].hash;
    explore.lastElementChild.textContent = next ? 'Scroll to explore' : 'Back to entrance';
    updatePlayback();
  }

  const clamp = x => Math.min(1, Math.max(0, x));
  function ease(x) {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  }
  function show(shot, transform, opacity = 1) {
    shot.style.visibility = 'visible';
    shot.style.transform = transform;
    shot.style.opacity = opacity;
  }

  function enter(t) {
    // Move past the foreground host and through the glass, then towards the desk.
    if (t < .55) {
      const push = t / .55;
      const zoom = 1 + 3.8 * push ** 2.2;
      show(shots[0], `scale(${zoom}) translate(-${push * 3}%, -${push * 7}%)`);
      developer.style.transform = developer.classList.contains('composite') ? '' :
        `translateX(${push * 35}%) scale(${1 + push * .65})`;
    }
    if (t > .28 && t < .89) {
      const through = ease((t - .28) / .27);
      const dolly = clamp((t - .47) / .42);
      const scale = 1 + .09 * through + 1.55 * dolly ** 2;
      show(room, `scale(${scale}) translate(-${dolly * 6}%, ${dolly * 10}%)`, through);
    }
    if (t > .67) {
      const focus = ease((t - .67) / .22);
      const approach = 1 - ease((t - .67) / .33);
      show(shots[1], `scale(${1 + .16 * approach}) translateX(-${approach * 6}%)`, focus);
    }
  }

  function render(p) {
    const from = Math.floor(p);
    const t = p - from;
    camera.classList.toggle('turning', !paused && from > 0 && t > 0);
    for (const shot of plates) shot.style.visibility = 'hidden';
    if (paused || !t) {
      show(shots[Math.round(p)], 'none');
      developer.style.transform = '';
    } else if (from === 0) {
      enter(t);
    } else {
      // Pivot across adjoining benches. The nearer edge sweeps past the lens first.
      const turn = ease(t);
      const depth = Math.sin(turn * Math.PI);
      for (const i of [from, from + 1]) {
        const offset = i - from - turn;
        const pan = `perspective(110vw) translateX(${offset * 100}%) rotateY(${offset * -27}deg) scale(${1 + depth * .16})`;
        show(shots[i], pan);
      }
    }
    stations.forEach((station, i) => {
      const distance = Math.abs(p - i);
      station.firstElementChild.style.opacity = paused ? 1 : 1 - ease((distance - .08) / .32);
    });
    activate(Math.round(p));
  }

  function move(now) {
    const dt = Math.max(0, Math.min(48, now - lastTime));
    lastTime = now;
    const diff = target - position;
    // Cap the speed on a one-room jump so the doorway remains visible on fast wheels.
    const speed = Math.abs(diff) > 1 ? .005 : Math.min(target, position) < 1 ? .0015 : .0027;
    const step = Math.min(dt * speed, Math.abs(diff) * (1 - Math.exp(-dt / 75)));
    if (paused || Math.abs(diff) < .002) position = target;
    else position += Math.sign(diff) * step;
    render(position);
    frameId = position === target ? null : requestAnimationFrame(move);
  }
  function onScroll() {
    const y = Math.max(0, scrollY);
    let i = 0;
    while (i < offsets.length - 1 && offsets[i+1] <= y) i++;
    // A tall form or zoomed text can exceed the viewport. Pan only on its last screen.
    if (overflow[i] > 0) {
      const scrolled = Math.min(overflow[i], y - offsets[i]);
      stations[i].style.setProperty('--scrolled', `${scrolled}px`);
    }
    const end = offsets[i+1];
    target = i;
    if (end) {
      const travel = Math.min(window.innerHeight, end - offsets[i]);
      target += clamp(1 - (end - y) / travel);
    }
    if (!frameId) {
      lastTime = performance.now();
      frameId = requestAnimationFrame(move);
    }
  }
  function measure() {
    offsets = stations.map(section => section.offsetTop);
    overflow = stations.map(section => section.offsetHeight - innerHeight);
    stations.forEach((section, i) => section.classList.toggle('long', overflow[i] > 0));
    onScroll();
    position = target;
    render(position);
  }

  // The effects are drawn in the coordinates of each scene, not the viewport.
  const source = `import { build, deploy } from '@nfinit/lab';

const workspace = {
  name: 'N-Finit',
  platform: 'Microsoft 365',
  features: ['search', 'reports', 'agents']
};

async function start(project) {
  const app = await build(project);
  await app.test();
  return deploy(app);
}

start(workspace).then(() => {
  console.log('Ready.');
});`;
  const editor = $('#editor').getContext('2d');
  function typeCode(t) {
    const text = source.slice(0, 65 + Math.floor(t * 34) % (source.length + 12));
    editor.fillStyle = '#080f1c';
    editor.fillRect(0, 0, 520, 350);
    editor.font = '500 16px Plex, monospace';
    const lines = text.split('\n');
    lines.forEach((line, i) => {
      let x = 34;
      const y = 23 + i * 18;
      editor.fillStyle = '#6c7e99';
      editor.fillText(i + 1, 3, y);
      const words = line.split(/('.*?'|\b(?:const|import|from|async|function|await|return)\b|[(){}])/);
      for (const word of words) {
        editor.fillStyle = word.startsWith("'") ? '#efcb83' : /^[(){}]$/.test(word) ? '#fb91de' :
          /^[a-z]+$/.test(word) ? '#c69aff' : '#87d9fd';
        editor.fillText(word, x, y);
        x += editor.measureText(word).width;
      }
      if (i === lines.length - 1 && t % 1 < .7) editor.fillRect(x + 3, y - 13, 3, 16);
    });
  }

  const space = $('#space').getContext('2d');
  function drawVR(t) {
    space.clearRect(0, 0, 450, 510);
    space.lineWidth = 1.5;
    space.shadowColor = '#45d4ff';
    space.shadowBlur = 7;
    const a = t * .65;
    for (let k = 0; k < 3; k++) {
      const x = 250 + Math.cos(a + k * 2.1) * 125;
      const y = 202 + Math.sin(a + k * 2.1) * 92;
      const size = 16 + 8 * Math.sin(a + k * 2.1);
      const vertices = [];
      for (let i = 0; i < 8; i++) {
        const u = i & 1 ? 1 : -1, v = i & 2 ? 1 : -1, w = i & 4 ? 1 : -1;
        const dx = Math.cos(t) * u - Math.sin(t) * w;
        const dz = Math.sin(t) * u + Math.cos(t) * w;
        vertices.push([x + dx * size, y + (v * .86 + dz * .5) * size]);
      }
      space.strokeStyle = `rgba(116,225,255,${size / 35})`;
      space.beginPath();
      vertices.forEach((point, i) => {
        for (const bit of [1,2,4]) if (!(i & bit)) {
          space.moveTo(...point);
          space.lineTo(...vertices[i | bit]);
        }
      });
      space.stroke();
    }
  }

  const brain = $('#network').getContext('2d');
  function fireNeurons(t) {
    brain.clearRect(0, 0, 450, 510);
    brain.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 42; i++) {
      const angle = i * 2.4;
      const distance = (i * .63 + t * .36) % 1;
      const x = 225 + Math.cos(angle) * distance * 175;
      const y = 254 + Math.sin(angle) * distance * 141;
      const radius = 2 + Math.sin(distance * Math.PI) * 8;
      const glow = brain.createRadialGradient(x,y,0,x,y,radius);
      glow.addColorStop(0, i % 2 ? '#d1a2ff' : '#62baff');
      glow.addColorStop(1,'#7026ff00');
      brain.fillStyle = glow;
      brain.fillRect(x-radius,y-radius,radius*2,radius*2);
    }
  }
  const effects = { services: typeCode, about: drawVR, 'why-n-finit': fireNeurons };
  let paintedAt = 0;
  function animate(now) {
    if (now - paintedAt >= 40) {
      effects[stations[current].id](now / 1000);
      paintedAt = now;
    }
    effectFrame = requestAnimationFrame(animate);
  }
  for (let i = 0; i < 40; i++) {
    const light = document.createElement('i');
    light.style.cssText = `left:${Math.random()*95}%;top:${15+Math.random()*76}%;animation-delay:-${Math.random()*10}s;animation-duration:${5+Math.random()*5}s`;
    $('.motes').append(light);
  }

  // Some browsers decode VP9 but discard its alpha channel. Check one clear
  // corner before swapping out the still so a black rectangle never appears.
  greeting.addEventListener('playing', () => {
    if (developer.classList.contains('ready')) return;
    const fallback = greeting.querySelector('source[type="video/mp4"]').src;
    if (greeting.currentSrc !== fallback) {
      const sample = document.createElement('canvas').getContext('2d');
      sample.drawImage(greeting, 0, 0, 1, 1, 0, 0, 1, 1);
      if (sample.getImageData(0, 0, 1, 1).data[3] !== 0) {
        greeting.src = fallback;
        updatePlayback();
        return;
      }
    }
    developer.classList.toggle('composite', greeting.currentSrc === fallback);
    developer.classList.add('ready');
  });
  greeting.addEventListener('error', () => developer.classList.remove('ready', 'composite'));

  function updatePlayback() {
    const hidden = document.hidden || !!$('dialog[open]');
    const playing = !hidden && !paused;
    cancelAnimationFrame(effectFrame);
    if (playing && effects[stations[current].id]) effectFrame = requestAnimationFrame(animate);
    for (const clip of [greeting, hand]) {
      if (playing && shots[current]?.contains(clip)) clip.play().catch(() => {});
      else clip.pause();
    }
    if (audio) {
      const enabled = sound.getAttribute('aria-pressed') === 'true';
      if (!hidden && enabled) audio.resume();
      else audio.suspend();
    }
  }
  function setMotion(stop) {
    paused = stop;
    document.body.classList.toggle('paused', stop);
    motion.title = stop ? 'Play animations' : 'Pause animations';
    motion.setAttribute('aria-label', motion.title);
    motion.querySelector('path').setAttribute('d', stop ? 'M7 5v14l11-7Z' : 'M9 6v12m6-12v12');
    render(position = target);
    updatePlayback();
  }
  motion.addEventListener('click', () => setMotion(!paused));
  reduced.addEventListener('change', e => setMotion(e.matches));
  document.addEventListener('visibilitychange', updatePlayback);

  // A quiet, opt-in ambient chord. No third-party player or audio downloads.
  if (!window.AudioContext) sound.hidden = true;
  sound.addEventListener('click', () => {
    if (!audio) {
      audio = new AudioContext();
      [110,164.81,220.3,277.18,329.63].forEach((frequency, i) => {
        const tone = audio.createOscillator();
        tone.frequency.value = frequency;
        const gain = audio.createGain();
        gain.gain.value = .016;
        const swell = audio.createOscillator();
        swell.frequency.value = .08 + i * .022;
        const depth = audio.createGain();
        depth.gain.value = .013;
        swell.connect(depth).connect(gain.gain);
        tone.connect(gain).connect(audio.destination);
        swell.start();
        tone.start();
      });
    }
    const on = sound.getAttribute('aria-pressed') !== 'true';
    sound.setAttribute('aria-pressed', on);
    sound.lastElementChild.textContent = on ? 'Sound on' : 'Sound off';
    updatePlayback();
  });

  measure();
  setMotion(paused);
  openLinkedPanel();
  window.addEventListener('hashchange', openLinkedPanel);
  window.addEventListener('scroll', onScroll, {passive:true});
  window.addEventListener('resize', measure);
  const observer = new ResizeObserver(measure);
  stations.forEach(section => observer.observe(section));
})();
