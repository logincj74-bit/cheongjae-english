'use strict';
window.CJPayments = (() => {
  const money = value => Number(value || 0).toLocaleString('ko-KR') + '원';
  function view(rows, {h, E, button, status}) {
    filter = 'all';
    composing = false;
    const paid = rows.filter(row => row.data.paid);
    const unpaid = rows.filter(row => !row.data.paid);
    const sum = items => money(items.reduce((value, row) => value + Number(row.data.amount || 0), 0));
    return h('입금관리', '주 2회 · 회당 2시간 기준. 중등부 350,000원 · 고등부 400,000원. 추가 수업은 청구 금액에서 조정합니다.') + status() + `
      <section class="panel"><div class="portal-toolbar">
      <span>전체 ${rows.length}건 · ${sum(rows)}</span><span>수납 ${paid.length}건 · ${sum(paid)}</span><span>미납 ${unpaid.length}건 · ${sum(unpaid)}</span></div>
      <div class="portal-toolbar">${button('교육비 안내 작성','bill-compose')}${button('휴지통','go','data-route="trash"',true)}</div>
      <label class="payment-search-label" for="payment-search">학생 이름 검색</label>
      <input class="portal-search payment-search" id="payment-search" type="search" placeholder="학생 이름을 입력해주세요" autocomplete="off" enterkeyhint="search" aria-controls="payment-records" aria-describedby="payment-results-status">
      <p id="payment-results-status" class="portal-meta" role="status" aria-live="polite"></p>
      <div class="portal-toolbar" id="payment-filters">${[['all','전체'],['unpaid','미납'],['paid','수납 완료']].map(([key,label])=>`<button class="portal-btn secondary" data-payment-filter="${key}" aria-pressed="${key==='all'}">${label}</button>`).join('')}</div>
      <p>청구 건을 열어 실제 입금일·입금액·입금자명을 확인하고 수납 상태를 저장해주세요.</p>
      <div class="portal-list" id="payment-records">${rows.map(row=>`<button class="portal-row" data-op="open-post" data-id="${E(row.id)}" data-payment-state="${row.data.paid?'paid':'unpaid'}" data-payment-name="${E(row.data.studentName||'')}"><strong>${E(row.data.studentName)} · ${money(row.data.amount)}</strong><small>${E(row.data.period?.start)} ~ ${E(row.data.period?.end)} · ${row.data.paid?'수납 완료':'미납'}</small></button>`).join('')||'<p>등록된 청구가 없습니다.</p>'}</div></section>`;
  }
  let filter = 'all', composing = false;
  const normalize = value => String(value || '').normalize('NFC').replace(/\s+/g, '').toLocaleLowerCase('ko-KR');
  function apply() {
    const input = document.querySelector('#payment-search');
    if (!input) return;
    const query = normalize(input.value);
    let visible = 0, total = 0;
    document.querySelectorAll('[data-payment-state]').forEach(row => {
      total++;
      row.hidden = (filter !== 'all' && row.dataset.paymentState !== filter) || !normalize(row.dataset.paymentName).includes(query);
      if (!row.hidden) visible++;
    });
    const status = document.querySelector('#payment-results-status');
    if (status) status.textContent = !total ? '' : visible ? `검색 결과 ${visible}건` : '조건에 맞는 청구가 없습니다. 학생 이름이나 수납 상태를 확인해주세요.';
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-payment-filter]');
    if (!button) return;
    filter = button.dataset.paymentFilter;
    document.querySelectorAll('[data-payment-filter]').forEach(node=>node.setAttribute('aria-pressed',String(node===button)));
    apply();
  });
  document.addEventListener('compositionstart',event=>{if(event.target.id==='payment-search')composing=true;});
  document.addEventListener('compositionend',event=>{if(event.target.id==='payment-search'){composing=false;apply();}});
  document.addEventListener('input',event=>{if(event.target.id==='payment-search'&&!composing&&!event.isComposing)apply();});
  document.addEventListener('search',event=>{if(event.target.id==='payment-search')apply();});
  return {view};
})();
