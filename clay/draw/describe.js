// "Type it": words in, crayon lines out. A Venice model plans the lines; the studio turns them into clay.
const API = 'https://api.venice.ai/api/v1';
const get = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const json = (k) => { try { return JSON.parse(get(k)) || {}; } catch { return {}; } };
// The key other pages on this site already saved, or the one typed here.
const savedKey = () => (get('clay.veniceKey') || get('key_venice') || get('sot.veniceKey') || json('chat_ai_cfg').vkey || json('ds_cfg_v2').vkey || '').trim();

const RULES = `You turn a description into simple drawings that will be made into clay creatures. Reply with JSON only:
{"creatures":[{"size":"tiny|small|medium|big","lines":[{"color":"tomato","points":[[x,y],...]}],"stickers":[]}]}
Each creature is drawn in its own 100 by 100 box, x to the right, y DOWN. Colors: tomato, mustard, leaf, sky, plum, pink, bone, liquorice.
The FIRST line is the body or head: one closed outline (last point equals first), 12 to 40 points, filling most of the box, resting near y=97.
Put ears, tails and legs into that outline. Every creature gets eyes and a mouth automatically, so never draw eyes or a mouth.
Further lines (at most 8) are details such as whiskers, stripes, a nose or a patch. Whiskers are separate open lines that start on the face and reach past its edge. Use a color that differs from the body.
"stickers" only if asked for, from: glasses, shades, moustache, tophat, crown, party, bow, tie, star, heart, flower, shoes.
At most 7 creatures. For a group, return one entry per member and vary them a little.`;

async function call(path, key, body) {
  const r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${key}`, ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  if (r.status === 401) throw new Error('Venice did not accept the key.');
  if (!r.ok) throw new Error(`Venice could not answer (${r.status}).`);
  return r.json();
}
async function plan(words, key) {
  const models = (await call('/models?type=text', key)).data;
  const model = (models.find((m) => m.model_spec?.traits?.includes('default')) ?? models[0]).id;
  const out = await call('/chat/completions', key, { model, messages: [{ role: 'system', content: RULES }, { role: 'user', content: words }], venice_parameters: { include_venice_system_prompt: false } });
  const text = out.choices?.[0]?.message?.content ?? '';
  try { return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)).creatures; } catch { throw new Error('That did not come out as a drawing. Try again.'); }
}

export function describe(make) {
  const box = document.createElement('dialog');
  box.style.cssText = 'width:min(440px,92vw);height:fit-content;margin:auto;padding:16px;border:0;border-radius:14px;background:#fbf5ea;color:#2b2422;font-family:sans-serif';
  const field = 'box-sizing:border-box;width:100%;font:16px sans-serif;padding:10px;border:1px solid #2b242244;border-radius:8px;margin-bottom:10px';
  const button = 'min-height:44px;padding:0 16px;font:700 15px sans-serif;border:1px solid #2b242244;border-radius:8px;background:none;color:inherit;cursor:pointer;margin-right:8px';
  box.innerHTML = `<form><h2 style="margin:0 0 10px;font:800 22px sans-serif">Describe it</h2>
    <textarea rows="3" required maxlength="300" placeholder="round red cat face with whiskers" style="${field}"></textarea>
    <label hidden>Venice API key (stays in this browser)<input type="password" autocomplete="off" style="${field}"></label>
    <p role="status" style="min-height:1.2em;margin:0 0 10px"></p>
    <button style="${button};background:#2b2422;color:#fbf5ea">Draw it</button><button type="button" style="${button}">Cancel</button></form>`;
  const [form, words, label, key, status] = ['form', 'textarea', 'label', 'input', 'p'].map((s) => box.querySelector(s));
  const [go, cancel] = box.querySelectorAll('button');
  label.hidden = Boolean(savedKey());
  cancel.onclick = () => box.close(); box.onclose = () => box.remove();
  words.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } };
  form.onsubmit = async (e) => {
    e.preventDefault(); const k = key.value.trim() || savedKey();
    if (!k) { label.hidden = false; status.textContent = 'Paste your Venice key once.'; return; }
    go.disabled = true; status.textContent = 'Drawing…';
    try {
      const creatures = await plan(words.value.trim(), k);
      if (!box.open) return;                                  // cancelled while waiting
      if (key.value.trim()) try { localStorage.setItem('clay.veniceKey', k); } catch { /* private mode */ }
      const problem = make(creatures); if (problem) throw new Error(problem);
      box.close();
    } catch (err) {
      status.textContent = err.name === 'TimeoutError' ? 'Venice took too long. Try again.' : err.message;
      if (/key/.test(status.textContent)) label.hidden = false;
    } finally { go.disabled = false; }
  };
  document.body.append(box); box.showModal(); words.focus();
}
