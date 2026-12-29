// Named saves kept in this browser, and the list that opens, renames and deletes them.
export function saves(key) {
  const read = () => { try { return JSON.parse(localStorage.getItem(key)) ?? []; } catch { return []; } };
  const write = (all) => { try { localStorage.setItem(key, JSON.stringify(all)); return true; } catch { return false; } };
  const el = (tag, text, style = '') => { const e = document.createElement(tag); if (text) e.textContent = text; e.style.cssText = style; return e; };
  const button = (text, click) => { const b = el('button', text, 'min-height:40px;padding:0 10px;font:700 14px sans-serif;cursor:pointer;border:1px solid #2b242244;border-radius:8px;background:none;color:inherit'); b.type = 'button'; b.onclick = click; return b; };
  return {
    // Writes over the save with this id, or makes a new one. Returns it, or null if the browser is full or private.
    put(id, data) {
      const all = read(), old = all.find((s) => s.id === id);
      const item = { id: old?.id ?? `${Date.now()}`, name: old?.name ?? `Save ${1 + all.reduce((n, s) => Math.max(n, +s.name.match(/^Save (\d+)$/)?.[1] || 0), 0)}`, ...data };
      return write([item, ...all.filter((s) => s.id !== item.id)]) ? item : null;
    },
    show(open, add) {
      const box = el('dialog', '', 'width:min(440px,92vw);height:fit-content;max-height:80vh;margin:auto;padding:16px;border:0;border-radius:14px;background:#fbf5ea;color:#2b2422;overflow:auto;font-family:sans-serif');
      const draw = () => {
        const all = read(); box.replaceChildren(el('h2', 'My saves', 'margin:0 0 12px;font:800 22px sans-serif'));
        if (!all.length) box.append(el('p', 'Nothing saved yet.'));
        for (const s of all) {
          const row = el('div', '', 'display:flex;gap:8px;align-items:center;margin-bottom:8px');
          if (s.picture) { const i = el('img', '', 'width:56px;height:56px;object-fit:cover;border-radius:8px'); i.src = s.picture; i.alt = ''; row.append(i); }
          row.style.flexWrap = 'wrap'; row.append(el('b', s.name, 'flex:1 1 calc(100% - 70px);overflow:hidden;text-overflow:ellipsis'), ...(add ? [button('Add to scene', () => { box.close(); add(s); })] : []), button('Edit', () => { box.close(); open(s); }),
            button('Rename', () => { const name = prompt('Name', s.name)?.trim(); if (name) { write(read().map((q) => (q.id === s.id ? { ...q, name } : q))); draw(); } }),
            button('Delete', () => { if (confirm(`Delete ${s.name}?`)) { write(read().filter((q) => q.id !== s.id)); draw(); } }));
          box.append(row);
        }
        box.append(button('Close', () => box.close()));
      };
      draw(); box.onclose = () => box.remove(); document.body.append(box); box.showModal();
    },
  };
}
