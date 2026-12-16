document.addEventListener('DOMContentLoaded', function () {
  'use strict';
  var C = window.TIENDA || {};
  var $ = function (s) { return document.querySelector(s); };
  if (!C.supabaseUrl || !window.supabase) { $('#lmsg').textContent = 'Falta configurar Supabase en config.js.'; return; }
  var sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey);
  var ITEMS = {};
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var ACT = ['pendiente', 'confirmada'];

  $('#lf').addEventListener('submit', function (e) {
    e.preventDefault();
    sb.auth.signInWithOtp({ email: $('#em').value.trim(), options: { emailRedirectTo: location.href.split('#')[0], shouldCreateUser: true } })
      .then(function (r) { $('#lmsg').textContent = r.error ? 'Error: ' + r.error.message : 'Revisa tu correo y abre el enlace en este mismo navegador.'; });
  });
  $('#out').onclick = function () { sb.auth.signOut().then(function () { location.reload(); }); };
  $('#reload').onclick = load;
  $('#fs').onchange = load;


  function load() {
    var f = $('#fs').value, q = sb.from('reservations').select('*').order('created_at', { ascending: false });
    if (f === 'activas') q = q.in('status', ACT); else if (f !== 'todas') q = q.eq('status', f);
    q.then(function (r) {
      if (r.error) { $('#sum').textContent = 'Error: ' + r.error.message + '. ¿Está tu correo en la tabla admins?'; return; }
      var rows = r.data, tot = 0;
      $('#rows').innerHTML = rows.map(function (x) {
        var it = ITEMS[x.item_id] || { title: x.item_id, price: 0 };
        if (x.status !== 'anulada') tot += it.price;
        var d = new Date(x.created_at);
        return '<tr data-id="' + x.id + '"><td><b>' + esc(x.code) + '</b></td><td><a href="../p/' + esc(x.item_id) + '/" target="_blank">' + esc(it.title) + '</a></td><td>' + esc(it.price) + ' €</td>' +
          '<td>' + esc(x.name) + '</td><td><a href="mailto:' + esc(x.email || '') + '">' + esc(x.email || '') + '</a><br><small>' + esc(x.phone || '') + '</small></td>' +
          '<td>' + d.toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + '</td>' +
          '<td class="s-' + x.status + '">' + x.status + '</td><td>' +
          (x.status === 'pendiente' ? '<button class="btn" data-a="confirmada">Confirmar</button>' : '') +
          (ACT.indexOf(x.status) >= 0 ? '<button class="btn" data-a="vendida">Vendido</button><button class="btn ghost" data-a="anulada">Anular</button>' : '') +
          (x.status === 'anulada' ? '<button class="btn ghost" data-a="pendiente">Reactivar</button>' : '') +
          '</td></tr>';
      }).join('');
      $('#sum').textContent = rows.length + ' reservas · ' + tot + ' € en total';
    });
  }
  $('#rows').addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var id = b.closest('tr').getAttribute('data-id'), st = b.getAttribute('data-a');
    if (st === 'anulada' && !confirm('¿Anular esta reserva? El producto vuelve a estar disponible.')) { e.preventDefault(); return; }
    sb.from('reservations').update({ status: st }).eq('id', id).then(function (r) { if (r.error) alert(r.error.message); load(); });
  });
  $('#sf').addEventListener('submit', function (e) {
    e.preventDefault();
    var t = $('#sq').value, id = Object.keys(ITEMS).find(function (k) { return ITEMS[k].title + ' · ' + k === t; });
    if (!id) { $('#smsg').textContent = 'Elige un producto de la lista.'; return; }
    sb.from('items').select('sold_direct,qty').eq('id', id).single().then(function (r) {
      if (r.error) { $('#smsg').textContent = r.error.message; return; }
      return sb.from('items').update({ sold_direct: Math.min(r.data.sold_direct + 1, r.data.qty) }).eq('id', id).then(function (u) {
        $('#smsg').textContent = u.error ? u.error.message : 'Marcado como vendido: ' + ITEMS[id].title; $('#sq').value = '';
      });
    });
  });

  function start(session) {
    if (!session) { $('#login').hidden = false; $('#panel').hidden = true; return; }
    $('#login').hidden = true; $('#panel').hidden = false; $('#who').textContent = session.user.email;
    fetch('../items.json').then(function (r) { return r.json(); }).then(function (list) {
      list.forEach(function (i) { ITEMS[i.id] = i; });
      $('#itl').innerHTML = list.map(function (i) { return '<option value="' + esc(i.title + ' · ' + i.id) + '">'; }).join('');
      load();
    });
  }
  sb.auth.getSession().then(function (r) { start(r.data.session); });
  sb.auth.onAuthStateChange(function (_e, s) { start(s); });
});
