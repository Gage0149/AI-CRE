
/* ===== 二级界面：鼠标滚轮翻页 + 上下页键（所有 modal-card 通用） ===== */
(function () {
  var RATIO = 0.85;
  var HOSTS = '.gen-left,.ai-log,.ai-side-body,.ai-result,.modal-body,.tag-grid,.preview,.img-raw pre,.ai-side';

  function scrollable(el) {
    if (!el || el.nodeType !== 1) return false;
    var st;
    try { st = getComputedStyle(el); } catch (e) { return false; }
    if (!/(auto|scroll)/.test(st.overflowY)) return false;
    return el.scrollHeight - el.clientHeight > 4;
  }

  function nearest(card, node) {
    var el = node && node.nodeType === 1 ? node : null;
    while (el && el !== card) {
      if (scrollable(el)) return el;
      el = el.parentElement;
    }
    return null;
  }

  function main(card) {
    var list = card.querySelectorAll(HOSTS), best = null, span = 0;
    for (var i = 0; i < list.length; i++) {
      if (!scrollable(list[i])) continue;
      var d = list[i].scrollHeight - list[i].clientHeight;
      if (d > span) { span = d; best = list[i]; }
    }
    return best;
  }

  function hostFor(card, target) {
    return nearest(card, target) || main(card);
  }

  function page(el, dir, instant) {
    if (!el) return;
    var step = Math.max(140, Math.round(el.clientHeight * RATIO));
    var max = Math.max(0, el.scrollHeight - el.clientHeight);
    var from = Math.round(el.scrollTop);
    var to = Math.min(max, Math.max(0, from + dir * step));
    if (to === from) { sync(el); return; }
    if (el._pgTimer) { clearInterval(el._pgTimer); el._pgTimer = null; }
    if (instant) { el.scrollTop = to; sync(el); return; }
    var t0 = Date.now(), dur = 190;
    el._pgTimer = setInterval(function () {
      var p = Math.min(1, (Date.now() - t0) / dur);
      var k = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      el.scrollTop = Math.round(from + (to - from) * k);
      if (p >= 1) { clearInterval(el._pgTimer); el._pgTimer = null; sync(el); }
    }, 16);
    sync(el);
  }

  function sync(el) {
    if (!el || !el._pgFlip) return;
    var max = Math.max(0, el.scrollHeight - el.clientHeight);
    el._pgFlip[0].disabled = el.scrollTop <= 1;
    el._pgFlip[1].disabled = el.scrollTop >= max - 1;
  }

  function attach(card) {
    if (!card || card._pgReady || (parent !== window && card.parentElement?.dataset.generatorPage)) return;
    card._pgReady = true;

    var bar = document.createElement('div');
    bar.className = 'pg-flip';
    var up = document.createElement('button');
    var dn = document.createElement('button');
    up.type = dn.type = 'button';
    up.textContent = '▲';
    dn.textContent = '▼';
    up.title = '上一页（也可直接滚鼠标滚轮）';
    dn.title = '下一页（也可直接滚鼠标滚轮）';
    bar.appendChild(up);
    bar.appendChild(dn);
    card.appendChild(bar);

    bar._pair = [up, dn];
    up.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var h = main(card); if (h) { h._pgFlip = bar._pair; page(h, -1); }
    });
    dn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var h = main(card); if (h) { h._pgFlip = bar._pair; page(h, 1); }
    });
    bar.addEventListener('wheel', function (e) {
      e.preventDefault(); e.stopPropagation();
      var h = main(card); if (h) { h._pgFlip = bar._pair; page(h, e.deltaY > 0 ? 1 : -1); }
    }, { passive: false });

    card.addEventListener('wheel', function (e) {
      var host = hostFor(card, e.target);
      var lead = main(card);
      if (!host) return;
      host._pgFlip = bar._pair;
      if (lead) lead._pgFlip = bar._pair;
      if (host === lead) { sync(host); return; }
      var atTop = host.scrollTop <= 1 && e.deltaY < 0;
      var atEnd = host.scrollTop >= host.scrollHeight - host.clientHeight - 1 && e.deltaY > 0;
      if (!atTop && !atEnd) return;
      e.preventDefault();
      page(lead || host, e.deltaY > 0 ? 1 : -1);
    }, { passive: false });
  }

  function activeCard() {
    var cards = document.querySelectorAll('.modal-card');
    for (var i = 0; i < cards.length; i++) {
      var m = cards[i].parentElement;
      if (!m || m.hidden || (document.body.classList.contains('embedded-generator') && m.dataset.generatorPage)) continue;
      var st;
      try { st = getComputedStyle(m); } catch (e) { continue; }
      if (st.display === 'none' || st.visibility === 'hidden') continue;
      return cards[i];
    }
    return null;
  }

  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var k = e.key;
    if (k !== 'PageDown' && k !== 'PageUp' && k !== 'Home' && k !== 'End') return;
    var card = activeCard();
    if (!card) return;
    var tag = (e.target && e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;
    var host = main(card);
    if (!host) return;
    e.preventDefault();
    if (k === 'PageDown') page(host, 1);
    else if (k === 'PageUp') page(host, -1);
    else if (k === 'Home') { host.scrollTop = 0; sync(host); }
    else { host.scrollTop = host.scrollHeight - host.clientHeight; sync(host); }
  }, true);

  function boot() {
    var cards = document.querySelectorAll('.modal-card');
    for (var i = 0; i < cards.length; i++) attach(cards[i]);
    // 打开弹窗时刷新一次翻页键状态
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.closest && t.closest('[data-open],[data-modal],#btnGen,#btnSettings,#btnAi,#btnTrans')) {
        setTimeout(function () {
          var cs = document.querySelectorAll('.modal-card');
          for (var k = 0; k < cs.length; k++) {
            var h = main(cs[k]);
            if (h && cs[k]._pgReady) sync(h);
          }
        }, 60);
      }
    }, true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
