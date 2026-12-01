const section = document.querySelector('.developer-home.wrap');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

if (section && finePointer.matches && !reducedMotion.matches) {
  const glyphs = Array.from('0123456789アイウエオカキクケコサシスセソタチツテト/\\<>[]{}#$%&@⌘⌬⟁⟐⟡');
  const segmenter = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;
  const characters = [];
  const activeCharacters = new Map();
  const lastActivated = new WeakMap();
  const radius = 58;
  let pointer = null;
  let pointerDirty = false;
  let frame = 0;

  function wrapTextNodes(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.parentElement?.closest('.liquid-text, [aria-hidden="true"]') || !/\S/u.test(node.nodeValue ?? '')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);

    for (const node of textNodes) {
      const parts = segmenter
        ? Array.from(segmenter.segment(node.nodeValue), part => part.segment)
        : Array.from(node.nodeValue);
      const text = document.createElement('span');
      text.className = 'liquid-text';

      for (const part of parts) {
        if (/^\s+$/u.test(part)) {
          text.append(document.createTextNode(part));
          continue;
        }
        const character = document.createElement('span');
        character.className = 'liquid-char';
        character.textContent = part;
        text.append(character);
        characters.push(character);
      }

      node.replaceWith(text);
    }
  }

  function scheduleFrame() {
    if (!frame) frame = requestAnimationFrame(animate);
  }

  function activateNearPointer(now) {
    if (!pointer) return;

    for (const character of characters) {
      const rect = character.getBoundingClientRect();
      const distance = Math.hypot(
        rect.left + rect.width / 2 - pointer.x,
        rect.top + rect.height / 2 - pointer.y
      );
      if (distance > radius || activeCharacters.has(character)) continue;
      if ((lastActivated.get(character) ?? 0) > now) continue;

      const startAt = now + distance / radius * 125 + Math.random() * 20;
      activeCharacters.set(character, {
        startAt,
        settleAt: startAt + 280 + Math.random() * 35,
        nextGlyphAt: startAt,
        started: false
      });
    }
  }

  function animate(now) {
    frame = 0;
    if (pointerDirty) {
      pointerDirty = false;
      activateNearPointer(now);
    }

    for (const [character, effect] of activeCharacters) {
      if (now < effect.startAt) continue;
      if (!effect.started) {
        effect.started = true;
        character.classList.add('is-scrambling');
      }
      if (now >= effect.settleAt) {
        character.classList.remove('is-scrambling');
        character.removeAttribute('data-liquid-glyph');
        activeCharacters.delete(character);
        lastActivated.set(character, now + 1100);
        continue;
      }
      if (now >= effect.nextGlyphAt) {
        character.dataset.liquidGlyph = glyphs[Math.floor(Math.random() * glyphs.length)];
        effect.nextGlyphAt = now + 48 + Math.random() * 14;
      }
    }

    if (pointerDirty || activeCharacters.size) scheduleFrame();
  }

  wrapTextNodes(section);
  new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === Node.TEXT_NODE) wrapTextNodes(node.parentElement ?? section);
        else if (node.nodeType === Node.ELEMENT_NODE) wrapTextNodes(node);
      }
    }
  }).observe(section, { childList: true, subtree: true });

  section.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch') return;
    pointer = { x: event.clientX, y: event.clientY };
    pointerDirty = true;
    scheduleFrame();
  });
  section.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    pointer = { x: event.clientX, y: event.clientY };
    pointerDirty = true;
    scheduleFrame();
  });
  section.addEventListener('pointerleave', () => {
    pointer = null;
    pointerDirty = false;
  });
}
