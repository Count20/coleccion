(function () {
  'use strict';
  var C = window.TIENDA || {};
  var UP = document.body.getAttribute('data-up') || '';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var HAS_DB = !!(C.supabaseUrl && C.supabaseKey);

  // Contacto por mensaje directo de Instagram (ig.me no admite texto prefijado: se copia al portapapeles al pulsar).
  function waLink(text) {
    return C.instagram ? 'https://ig.me/m/' + C.instagram : '';
  }
  // Textos configurables
  $$('.cfg-fecha').forEach(function (e) { if (C.fecha) e.textContent = C.fecha; });
  $$('.cfg-hasta').forEach(function (e) { if (C.hasta) e.textContent = C.hasta; });
  $$('.cfg-max').forEach(function (e) { if (C.maxPorMovil) e.textContent = C.maxPorMovil; });
  $$('.cfg-maxli').forEach(function (e) { e.hidden = !C.maxPorMovil; });
  $$('.cfg-wa').forEach(function (a) { var l = waLink(); if (l) a.href = l; else a.hidden = true; });
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[data-msg]'); if (a && navigator.clipboard) navigator.clipboard.writeText(a.getAttribute('data-msg')).catch(function () {}); });

  function rpc(name, args) {
    return fetch(C.supabaseUrl.replace(/\/$/, '') + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: Object.assign({ 'apikey': C.supabaseKey, 'Content-Type': 'application/json' }, /^eyJ/.test(C.supabaseKey) ? { 'Authorization': 'Bearer ' + C.supabaseKey } : {}),
      body: JSON.stringify(args || {})
    }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  var mine = {};
  try { mine = JSON.parse(localStorage.getItem('reservas') || '{}'); } catch (e) {}

  var LABEL = { reservado: 'Reservado', vendido: 'Vendido' };
  function loadStatus() {
    if (!HAS_DB) return Promise.resolve({});
    return rpc('item_status').then(function (rows) {
      var m = {}; rows.forEach(function (r) { m[r.item_id] = r; }); return m;
    }).catch(function () { return null; });
  }

  // ---------- Índice ----------
  var cards = $$('.card');
  if (cards.length) {
    var q = $('#q'), disp = $('#disp'), sort = $('#sort'), F = { c: '', t: '' };
    var STATUS = {};
    function apply() {
      var t = (q.value || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      var shown = 0;
      cards.forEach(function (c) {
        var s = c.getAttribute('data-s').normalize('NFD').replace(/[̀-ͯ]/g, '');
        var st = STATUS[c.getAttribute('data-id')];
        var ok = (!t || t.split(/\s+/).every(function (w) { return s.indexOf(w) >= 0; }))
          && (!F.c || c.getAttribute('data-c').split(' ').indexOf(F.c) >= 0)
          && (!F.t || c.getAttribute('data-t') === F.t)
          && (!disp.checked || !st || st.estado === 'disponible');
        c.hidden = !ok; if (ok) shown++;
      });
      $$('.grp').forEach(function (g) { g.hidden = !$$('.card', g).some(function (c) { return !c.hidden; }); });
      $('#empty').hidden = shown > 0;
    }
    function doSort() {
      $$('.grid').forEach(function (g) {
        var cs = $$('.card', g);
        cs.sort(function (a, b) {
          if (!sort.value) return cards.indexOf(a) - cards.indexOf(b);
          var d = +a.getAttribute('data-p') - +b.getAttribute('data-p');
          return sort.value === 'asc' ? d : -d;
        }).forEach(function (c) { g.appendChild(c); });
      });
    }
    q.addEventListener('input', apply); disp.addEventListener('change', apply);
    sort.addEventListener('change', doSort);
    // Menú de categorías: filtro por juego (c) y por tipo (t), combinables
    var menu = $('#menu'), mbtn = $('#mbtn'), tags = $('#tags'), cur = $('#cur'), NAMES = window.FNAMES || {};
    function openMenu(o) { menu.hidden = !o; mbtn.setAttribute('aria-expanded', o ? 'true' : 'false'); document.body.classList.toggle('mopen', o); }
    mbtn.addEventListener('click', function (e) { e.stopPropagation(); openMenu(menu.hidden); });
    document.addEventListener('click', function (e) { if (!menu.hidden && !menu.contains(e.target)) openMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { openMenu(false); mbtn.focus(); } });
    function label() {
      var n = ['c', 't'].filter(function (k) { return F[k]; }).map(function (k) { return NAMES[k + ':' + F[k]] || F[k]; });
      return n.join(' · ');
    }
    function setF(k, v, noUrl) {
      if (!k) { F.c = ''; F.t = ''; } else F[k] = v;
      $$('.fo', menu).forEach(function (b) {
        var bk = b.getAttribute('data-k');
        b.classList.toggle('on', bk ? F[bk] === b.getAttribute('data-v') : (!F.c && !F.t));
      });
      tags.innerHTML = ['c', 't'].filter(function (x) { return F[x]; }).map(function (x) {
        return '<button type="button" class="utag" data-k="' + x + '" title="Quitar filtro">' + (NAMES[x + ':' + F[x]] || F[x]) + ' ✕</button>';
      }).join('');
      cur.textContent = label() || 'Categorías';
      document.body.classList.toggle('filt', !!(F.c || F.t));
      if (!noUrl && history.replaceState) {
        var u = new URLSearchParams(); if (F.c) u.set('c', F.c); if (F.t) u.set('t', F.t);
        var qs = u.toString(); history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
      }
      apply();
    }
    $$('.fo', menu).forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-k'), v = b.getAttribute('data-v');
        setF(k, k && F[k] === v ? '' : v);
        openMenu(false);
        var c = $('#catalogo'); if (c) window.scrollTo({ top: c.getBoundingClientRect().top + window.pageYOffset - 70 });
      });
    });
    tags.addEventListener('click', function (e) { var b = e.target.closest('.utag'); if (b) setF(b.getAttribute('data-k'), ''); });
    var qp = new URLSearchParams(location.search);
    F.c = qp.get('c') || ''; F.t = qp.get('t') || '';
    setF('c', F.c, true);
    disp.closest('label').hidden = !HAS_DB;
    // Categoría visible
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) {
            if (!F.c && !F.t) cur.textContent = e.target.querySelector('h2').textContent;
          }
        });
      }, { rootMargin: '-40% 0px -55% 0px' });
      $$('.grp').forEach(function (g) { io.observe(g); });
    }
    loadStatus().then(function (m) {
      if (!m) return;
      STATUS = m;
      cards.forEach(function (c) {
        var r = m[c.getAttribute('data-id')], b = $('.st', c);
        if (r && r.estado !== 'disponible') {
          b.textContent = LABEL[r.estado]; b.className = 'st ' + r.estado; b.hidden = false;
          c.classList.add(r.estado === 'vendido' ? 'vend' : 'res');
        }
      });
      apply();
    });
  }

  // ---------- Ficha ----------
  var prod = $('.prod');
  if (prod) {
    var id = prod.getAttribute('data-id');
    var title = $('h1', prod).textContent;
    var price = prod.getAttribute('data-price');
    // Galería
    var sl = $('.slides', prod), gal = $('.gal', prod), dots = $$('.dots span', prod);
    var imgs = $$('.slides img', prod), n = imgs.length, cur = 0;
    function go(i) {
      cur = (i + n) % n;
      sl.scrollTo({ left: cur * sl.clientWidth, behavior: 'smooth' });
      mark();
    }
    function mark() { dots.forEach(function (d, j) { d.classList.toggle('on', j === cur); }); }
    if (n > 1) {
      gal.insertAdjacentHTML('beforeend', '<button class="gnav prev" type="button" aria-label="Foto anterior">‹</button><button class="gnav next" type="button" aria-label="Foto siguiente">›</button>');
      $('.gnav.prev', gal).addEventListener('click', function () { go(cur - 1); });
      $('.gnav.next', gal).addEventListener('click', function () { go(cur + 1); });
      dots.forEach(function (d, j) { d.addEventListener('click', function () { go(j); }); });
      var t;
      sl.addEventListener('scroll', function () {
        clearTimeout(t);
        t = setTimeout(function () { cur = Math.round(sl.scrollLeft / sl.clientWidth); mark(); }, 60);
      });
      mark();
    }
    // Visor ampliado
    var lb = $('.lb'), lbi = $('img', lb), li = 0;
    if (n > 1) lb.insertAdjacentHTML('beforeend', '<button class="lnav prev" type="button" aria-label="Foto anterior">‹</button><button class="lnav next" type="button" aria-label="Foto siguiente">›</button><span class="lcount"></span>');
    function show(i) {
      li = (i + n) % n;
      lbi.src = imgs[li].src; lbi.alt = imgs[li].alt;
      var c = $('.lcount', lb); if (c) c.textContent = (li + 1) + ' / ' + n;
    }
    function closeLb() { lb.hidden = true; document.body.style.overflow = ''; if (n > 1) go(li); }
    imgs.forEach(function (im, j) {
      im.addEventListener('click', function () { show(j); lb.hidden = false; document.body.style.overflow = 'hidden'; });
    });
    lb.addEventListener('click', function (e) {
      if (e.target.closest('.lnav')) { show(li + (e.target.closest('.next') ? 1 : -1)); return; }
      if (e.target === lbi && n > 1) return;
      closeLb();
    });
    var sx = null;
    lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 40 && n > 1) show(li + (dx < 0 ? 1 : -1));
    });
    document.addEventListener('keydown', function (e) {
      if (lb.hidden) {
        if (n > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) go(cur + (e.key === 'ArrowRight' ? 1 : -1));
        return;
      }
      if (e.key === 'Escape') closeLb();
      else if (e.key === 'ArrowRight') show(li + 1);
      else if (e.key === 'ArrowLeft') show(li - 1);
    });

    var box = $('#res');
    var msgAsk = 'Hola, me interesa «' + title + '» (' + price + ' €) de la colección del Merkachusta. ' + location.href;
    function waBtn(text, label) {
      var l = waLink(text);
      return l ? '<a class="btn wa" target="_blank" rel="noopener" href="' + l + '" data-msg="' + esc(text) + '">' + label + '</a><p class="small">Al pulsar se copia el mensaje: pégalo en el chat de Instagram.</p>' : '';
    }
    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function renderDone(code, name) {
      var txt = 'Hola, soy ' + name + '. He reservado «' + title + '» (' + price + ' €) con el código ' + code + '. ' + location.href;
      box.innerHTML = '<h3>Reserva hecha</h3><p class="ok">Tu código: <span class="code">' + esc(code) + '</span></p>' +
        '<p>Recógelo y págalo en el puesto ' + esc(C.fecha || 'el día de la feria') + ', antes de las ' + esc(C.hasta || '12:00') + '. Te he enviado un correo con los datos.</p>' +
        '<p class="spam"><b>¿No te llega el correo?</b> Mira en la carpeta de <b>spam</b> o «Promociones» y márcalo como «No es spam». Si en 10 minutos no lo tienes, escríbeme por Instagram con tu código: la reserva está guardada igualmente.</p>' +
        '<p class="small">Si cambias de idea, responde a ese correo o escríbeme por Instagram y la libero.</p>' + waBtn(txt, 'Escribir por Instagram');
    }
    function renderTaken(estado) {
      box.innerHTML = '<h3>' + (estado === 'vendido' ? 'Vendido' : 'Reservado') + '</h3><p>' +
        (estado === 'vendido' ? 'Este producto ya se ha vendido.' : 'Alguien lo ha reservado. Si la reserva no se recoge, vuelve a estar a la venta.') + '</p>' +
        (estado === 'vendido' ? '' : waBtn('Hola, si se libera «' + title + '» me interesa. ' + location.href, 'Avísame si se libera'));
      var b = $('.info .stb'); b.textContent = LABEL[estado]; b.className = 'stb badge ' + estado; b.hidden = false;
    }
    function renderForm() {
      box.innerHTML = '<h3>Resérvalo gratis</h3><p class="small">Sin pagar nada ahora: lo pagas al recogerlo en el puesto ' + esc(C.fecha || '') + '.</p>' +
        '<form novalidate><label>Nombre o apodo<input name="n" autocomplete="given-name" maxlength="60" required></label>' +
        '<label>Email<input name="e" type="email" inputmode="email" autocomplete="email" placeholder="tu@correo.com" maxlength="120" required><small class="hint">Te llegará la confirmación. Si no la ves, mira en spam.</small></label>' +
        '<label>Móvil (opcional)<input name="p" type="tel" inputmode="tel" autocomplete="tel" placeholder="600 000 000"></label>' +
        '<label class="ck"><input type="checkbox" name="c" required><span>Acepto que se guarden mi nombre, email y móvil solo para gestionar esta reserva, según la <a href="' + UP + 'privacidad.html" target="_blank">política de privacidad</a>. Se borran tras la feria.</span></label>' +
        '<button class="btn">Reservar con mi email</button><p class="err" hidden></p></form>' +
        '<p class="small">También puedes preguntar antes: ' + (C.instagram ? '<a target="_blank" rel="noopener" href="' + waLink() + '" data-msg="' + esc(msgAsk) + '">escríbeme por Instagram</a>' : 'pregunta en el puesto') + '.</p>';
      var f = $('form', box), err = $('.err', f), btn = $('button', f);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var n = f.n.value.trim(), em = f.e.value.trim(), p = f.p.value.trim();
        function fail(t) { err.textContent = t; err.hidden = false; }
        if (n.length < 2) return fail('Escribe tu nombre.');
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(em)) return fail('Revisa el email.');
        if (p && p.replace(/\D/g, '').length < 9) return fail('Revisa el número de móvil.');
        if (!f.c.checked) return fail('Necesito tu permiso para guardar tus datos.');
        btn.disabled = true; btn.textContent = 'Reservando…'; err.hidden = true;
        if (!HAS_DB) {  // vista previa sin base de datos: simula la reserva sin guardar nada
          renderDone('PRUEBA', n);
          box.insertAdjacentHTML('afterbegin', '<p class="err">Vista previa: esta reserva es de prueba, no se ha guardado ni se ha enviado ningún correo.</p>');
          return;
        }
        rpc('reservar', { p_item: id, p_name: n, p_email: em, p_phone: p, p_consent: true, p_url: location.href.split('#')[0] }).then(function (r) {
          if (r.ok) {
            mine[id] = { code: r.code, name: n }; try { localStorage.setItem('reservas', JSON.stringify(mine)); } catch (e) {}
            renderDone(r.code, n);
            var b = $('.info .stb'); b.textContent = 'Reservado por ti'; b.className = 'stb badge'; b.hidden = false;
            return;
          }
          var E = {
            reservado: 'Vaya, alguien lo acaba de reservar.', movil: 'Ese móvil no parece válido. Usa un móvil español (6xx o 7xx) o pon el prefijo internacional.',
            nombre: 'Escribe tu nombre.', consentimiento: 'Necesito tu permiso para guardar tus datos.', email: 'Ese email no parece válido.',
            limite: 'Ya tienes ' + (r.max || 2) + ' reservas activas con este email. Escríbeme por Instagram si quieres más.',
            cerrado: 'Las reservas están cerradas. Puedes comprarlo directamente en el puesto si sigue disponible.',
            saturado: 'Hay muchas reservas ahora mismo. Prueba en unos minutos.', producto: 'No encuentro este producto.'
          };
          if (r.error === 'reservado') return renderTaken('reservado');
          fail(E[r.error] || 'No se ha podido reservar.');
          btn.disabled = false; btn.textContent = 'Reservar con mi email';
        }).catch(function () {
          fail('No hay conexión con el sistema de reservas. Prueba otra vez o escríbeme por Instagram.');
          btn.disabled = false; btn.textContent = 'Reservar con mi email';
        });
      });
    }
    if (!HAS_DB && C.demo) {
      renderForm();
    } else if (!HAS_DB) {
      box.innerHTML = '<h3>¿Lo quieres?</h3><p>Escríbeme por Instagram y te lo guardo hasta la feria.</p>' +
        (waBtn(msgAsk, 'Reservar por Instagram') || '<p class="small">Pregunta en el puesto.</p>');
    } else if (mine[id]) {
      renderDone(mine[id].code, mine[id].name);
      loadStatus().then(function (m) { if (m && m[id] && m[id].estado === 'disponible') { delete mine[id]; try { localStorage.setItem('reservas', JSON.stringify(mine)); } catch (e) {} renderForm(); } });
    } else {
      box.innerHTML = '<p class="small">Comprobando disponibilidad…</p>';
      loadStatus().then(function (m) {
        if (m === null) { box.innerHTML = '<h3>¿Lo quieres?</h3><p>Ahora mismo no puedo comprobar las reservas.</p>' + waBtn(msgAsk, 'Reservar por Instagram'); return; }
        var r = m[id];
        if (r && r.estado !== 'disponible') renderTaken(r.estado); else renderForm();
      });
    }
  }
})();
