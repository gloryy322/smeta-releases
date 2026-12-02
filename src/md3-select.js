let activeMenu = null;
let initialized = false;

function closeMenu(immediate = false) {
  if (!activeMenu) return;
  const current = activeMenu;
  activeMenu = null;
  current.select.classList.remove('md3-select-open');
  document.removeEventListener('keydown', current.onKeyDown, true);
  window.removeEventListener('resize', current.onResize);

  if (immediate) {
    current.backdrop.remove();
    current.menu.remove();
    return;
  }

  current.menu.classList.add('is-closing');
  current.backdrop.classList.add('is-closing');
  setTimeout(() => {
    current.backdrop.remove();
    current.menu.remove();
  }, 140);
}

function openMenu(select) {
  if (!select || select.disabled || select.multiple) return;
  if (activeMenu?.select === select) {
    closeMenu();
    return;
  }
  closeMenu(true);

  const host = select.closest('dialog[open]') || document.body;
  const backdrop = document.createElement('div');
  backdrop.className = 'md3-select-backdrop';

  const menu = document.createElement('div');
  menu.className = 'md3-select-menu';
  menu.setAttribute('role', 'listbox');

  const options = Array.from(select.options);
  options.forEach((opt, index) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'md3-select-option' + (opt.selected ? ' is-selected' : '');
    item.setAttribute('role', 'option');
    item.setAttribute('aria-selected', opt.selected ? 'true' : 'false');
    if (opt.disabled) item.disabled = true;

    const label = document.createElement('span');
    label.className = 'md3-select-option-label';
    label.textContent = opt.textContent || '';
    item.appendChild(label);

    if (opt.selected) {
      const check = document.createElement('span');
      check.className = 'md3-select-check';
      check.setAttribute('aria-hidden', 'true');
      check.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
      item.appendChild(check);
    }

    item.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (opt.disabled) return;
      if (select.selectedIndex !== index) {
        select.selectedIndex = index;
        select.dispatchEvent(new Event('input', { bubbles: true }));
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      closeMenu();
    });

    menu.appendChild(item);
  });

  host.appendChild(backdrop);
  host.appendChild(menu);
  select.classList.add('md3-select-open');

  const rect = select.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(Math.max(rect.width, 180), vw - 24);
  const left = Math.min(Math.max(12, rect.left), vw - width - 12);
  const spaceBelow = vh - rect.bottom - 16;
  const spaceAbove = rect.top - 16;

  menu.style.width = `${width}px`;
  menu.style.left = `${left}px`;

  if (spaceBelow < 180 && spaceAbove > spaceBelow) {
    menu.classList.add('open-up');
    menu.style.bottom = `${vh - rect.top + 6}px`;
    menu.style.maxHeight = `${Math.max(120, Math.min(320, spaceAbove))}px`;
  } else {
    menu.style.top = `${rect.bottom + 6}px`;
    menu.style.maxHeight = `${Math.max(120, Math.min(320, spaceBelow))}px`;
  }

  const selectedEl = menu.querySelector('.md3-select-option.is-selected');
  if (selectedEl) {
    requestAnimationFrame(() => selectedEl.scrollIntoView({ block: 'nearest' }));
  }

  const onKeyDown = (ev) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      closeMenu();
    }
  };
  const onResize = () => closeMenu(true);

  backdrop.addEventListener('click', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    closeMenu();
  });

  document.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('resize', onResize);

  activeMenu = { select, backdrop, menu, onKeyDown, onResize };
}

export function initMd3Selects() {
  if (initialized || typeof document === 'undefined') return;
  initialized = true;

  document.addEventListener(
    'mousedown',
    (ev) => {
      const select = ev.target?.closest?.('select');
      if (!select || select.disabled || select.multiple) return;
      ev.preventDefault();
    },
    true
  );

  document.addEventListener(
    'click',
    (ev) => {
      const select = ev.target?.closest?.('select');
      if (!select || select.disabled || select.multiple) return;
      ev.preventDefault();
      ev.stopPropagation();
      openMenu(select);
    },
    true
  );

  document.addEventListener(
    'keydown',
    (ev) => {
      const select = ev.target?.closest?.('select');
      if (!select || select.disabled || select.multiple) return;
      if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        openMenu(select);
      }
    },
    true
  );
}
