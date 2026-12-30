'use strict';
/* TAG 页易用性优化：只看已选开关 + 已选数量实时提示 */
(() => {
  const grid = document.getElementById('tagGrid');
  const tools = document.querySelector('.content-tools');
  if (!grid || !tools) return;
  let onlySelected = false;
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'opt-toggle';
  toggle.textContent = '只看已选';
  toggle.title = '只显示当前分类里已经选中的标签，方便检查和取消';
  const wrap = document.createElement('span');
  wrap.className = 'opt-tools';
  wrap.append(toggle);
  tools.prepend(wrap);
  function apply() {
    grid.querySelectorAll('.chip').forEach(chip => {
      chip.classList.toggle('opt-hide', onlySelected && !chip.classList.contains('on'));
    });
    const selected = grid.querySelectorAll('.chip.on').length;
    toggle.textContent = onlySelected ? `显示全部（已选 ${selected}）` : `只看已选${selected ? `（${selected}）` : ''}`;
    toggle.classList.toggle('on', onlySelected);
  }
  toggle.addEventListener('click', () => { onlySelected = !onlySelected; apply(); });
  new MutationObserver(apply).observe(grid, {childList: true, subtree: true, attributes: true, attributeFilter: ['class']});
  apply();
})();
