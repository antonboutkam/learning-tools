(() => {
  'use strict';
  const $ = id => document.getElementById(id), params = new URLSearchParams(location.search);
  let dataUrl = new URL(params.get('data') || 'example.json', location.href).href, config, current = 0, state, completion, key;
  const url = value => { const u = new URL(value, dataUrl); if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Gebruik uitsluitend http- of https-URL’s.'); if (location.protocol === 'https:' && u.protocol !== 'https:') throw new Error('Gebruik HTTPS voor bronnen op een HTTPS-pagina.'); return u.href; };
  function validate(c) {
    if (!c || typeof c.titel !== 'string' || !c.titel.trim() || !Array.isArray(c.slides) || !c.slides.length) throw Error('Vul een titel en ten minste één slide in.');
    const ids = new Set(), toolIds = new Set();
    c.slides.forEach(s => {
      if (!s.id || ids.has(s.id) || !s.titel || !Array.isArray(s.panelen) || !s.panelen.length || (s.indeling && !['horizontaal','verticaal'].includes(s.indeling))) throw Error('Elke slide heeft een unieke ID, titel en panelen nodig.'); ids.add(s.id);
      const pids = new Set(); s.panelen.forEach(p => {
        if (!p.id || pids.has(p.id) || !p.titel || !['tekst','video','afbeeldingen','tool','antwoord'].includes(p.type)) throw Error('Elk paneel heeft een unieke ID, titel en geldig type nodig.'); pids.add(p.id);
        if (p.type === 'video' || p.type === 'tool') { if (!p.url) throw Error('Een video of tool heeft een URL nodig.'); const u = new URL(url(p.url)); if (p.type === 'tool' && u.origin !== location.origin) throw Error('Ingesloten leertools moeten dezelfde origin gebruiken.'); }
        if (p.type === 'tool') { if (!p.toolId || toolIds.has(p.toolId)) throw Error('Elke ingesloten tool heeft een unieke toolinstantie-ID nodig.'); toolIds.add(p.toolId); if (p.data) url(p.data); }
        if (p.type === 'afbeeldingen') { if (!Array.isArray(p.afbeeldingen) || !p.afbeeldingen.length) throw Error('Voeg minimaal één afbeelding toe.'); p.afbeeldingen.forEach(a => { if (!a.url || !a.alt) throw Error('Elke afbeelding heeft een URL en alternatieve tekst nodig.'); url(a.url); }); }
      });
    }); return c;
  }
  function save() { try { localStorage.setItem(key, JSON.stringify(state)); } catch (_) {} }
  function node(tag, text, cls) { const el = document.createElement(tag); if (text != null) el.textContent = text; if (cls) el.className = cls; return el; }
  function makePanel(p) {
    const section = node('section', null, 'panel'); section.append(node('h3', p.titel));
    if (p.tekst) section.append(node('p', p.tekst));
    if (p.type === 'video') { const v = node('video'); v.controls = true; v.preload = 'metadata'; v.src = url(p.url); section.append(v); }
    if (p.type === 'antwoord') { const label = node('label', 'Jouw antwoord'); const area = node('textarea'); const answerKey = config.slides[current].id + ':' + p.id; area.value = state.antwoorden[answerKey] || ''; label.append(area); section.append(label); area.addEventListener('input', () => { state.antwoorden[answerKey] = area.value; save(); }); }
    if (p.type === 'tool') { const frame = node('iframe'); const u = new URL(url(p.url)); u.searchParams.set('unique_id', p.toolId); if (p.data) u.searchParams.set('data', url(p.data)); frame.src = u.href; frame.title = p.titel; frame.allow = 'fullscreen'; section.append(frame); }
    if (p.type === 'afbeeldingen') { let index = 0; const figure = node('figure'), image = node('img'), caption = node('figcaption'), controls = node('div',null,'controls'), back = node('button','← Vorige'), next = node('button','Volgende →'), count = node('span'); back.type = next.type = 'button'; function show() { const a = p.afbeeldingen[index]; image.src = url(a.url); image.alt = a.alt; caption.textContent = a.bijschrift || ''; count.textContent = `${index + 1} / ${p.afbeeldingen.length}`; back.disabled = index === 0; next.disabled = index === p.afbeeldingen.length - 1; } back.onclick = () => { index--; show(); }; next.onclick = () => { index++; show(); }; figure.append(image, caption); controls.append(back,count,next); section.append(figure,controls); show(); }
    return section;
  }
  function render(focus = true) { const s = config.slides[current]; $('finished').hidden = true; $('lesson').hidden = false; $('step-title').textContent = s.titel; $('panels').className = 'panels ' + (s.indeling || 'horizontaal'); $('panels').replaceChildren(...s.panelen.map(makePanel)); $('previous').disabled = current === 0; $('next').textContent = current === config.slides.length - 1 ? 'Les afronden ✓' : 'Stap afgerond →'; $('progress').value = state.voltooid.length; $('progress-label').textContent = `${state.voltooid.length} van ${config.slides.length} stappen afgerond`; if (focus) $('step-title').focus(); }
  function reset() { state = { voltooid: [], antwoorden: {} }; current = 0; save(); render(); }
  $('previous').onclick = () => { if (current > 0) { current--; render(); } };
  $('next').onclick = () => { const id = config.slides[current].id; if (!state.voltooid.includes(id)) state.voltooid.push(id); save(); if (current < config.slides.length - 1) { current++; render(); } else { $('lesson').hidden = true; $('finished').hidden = false; $('progress').value = state.voltooid.length; $('progress-label').textContent = `${state.voltooid.length} van ${config.slides.length} stappen afgerond`; if (state.voltooid.length === config.slides.length && !completion.isCompleted) completion.markCompleted({score:{correct:state.voltooid.length,total:config.slides.length}}); } };
  $('review').onclick = () => { current = 0; render(); };
  $('download-answers').onclick = () => { const entries = config.slides.flatMap(s => s.panelen.filter(p => p.type === 'antwoord').map(p => ({stap:s.titel,vraag:p.titel,antwoord:state.antwoorden[s.id + ':' + p.id] || ''}))); const blob = new Blob([JSON.stringify({les:config.titel,antwoorden:entries},null,2) + '\n'], {type:'application/json'}); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'les-antwoorden.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href),1000); };
  async function init() { try { const response = await fetch(dataUrl, {cache:'no-store'}); if (!response.ok) throw Error(`Configuratie laden mislukt (${response.status}).`); dataUrl = response.url || dataUrl; if (dataUrl.startsWith('blob:')) dataUrl = location.href; const raw = await response.json(); config = validate(raw.configuratie || raw); const id = params.get('unique_id') || `interactieve-uitleg:${dataUrl}`; key = 'learning-tools:interactieve-uitleg:v1:' + JSON.stringify([id,dataUrl]); try { state = JSON.parse(localStorage.getItem(key)); } catch (_) {} if (!state || !Array.isArray(state.voltooid) || !state.antwoorden || typeof state.antwoorden !== 'object') state = {voltooid:[],antwoorden:{}}; state.voltooid = [...new Set(state.voltooid.filter(x => config.slides.some(s => s.id === x)))]; $('title').textContent = config.titel; $('progress-area').hidden = config.voortgangTonen === false; $('progress').max = config.slides.length; completion = window.LearningToolsCompletion.create({toolId:'interactieve-uitleg',version:'v1',dataUrl,uniqueId:id,title:config.titel,containerEl:document.querySelector('.shell'),onReset:reset}); render(false); } catch (e) { $('error').hidden = false; $('error').textContent = e.message; } }
  init();
})();
