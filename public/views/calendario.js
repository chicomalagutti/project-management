// VIEW: CALENDÁRIO
window.VIEWS = window.VIEWS || {};
window.VIEWS['calendario'] = async function (container, { DB, navigateTo }) {
  container.innerHTML = '<div class="page-loading-inner"><div class="spinner-md"></div></div>';

  const projects = await DB.getProjects();
  let viewDate = new Date();
  viewDate.setDate(1);

  function buildCalendar() {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const monthNames = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
    const dayNames = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];

    const deadlineMap = {};
    for (const p of projects) {
      if (!p.deadline) continue;
      const d = new Date(p.deadline + 'T00:00:00');
      if (d.getFullYear() === year && d.getMonth() === month) {
        const day = d.getDate();
        if (!deadlineMap[day]) deadlineMap[day] = [];
        deadlineMap[day].push(p);
      }
    }

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    const today = new Date();
    const isToday = (d) => d === today.getDate() && month === today.getMonth() && year === today.getFullYear();

    let cellsHtml = dayNames.map(d => `<div class="cal-day-name">${d}</div>`).join('');

    for (let i = firstDay - 1; i >= 0; i--) {
      cellsHtml += `<div class="cal-day other-month"><div class="cal-day-num">${daysInPrevMonth - i}</div></div>`;
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const events = (deadlineMap[d] || []).map(p =>
        `<div class="cal-event" data-project-id="${p.id}" title="${p.title}">${p.emoji ? p.emoji + ' ' : ''}${p.title}</div>`
      ).join('');
      cellsHtml += `<div class="cal-day${isToday(d) ? ' today' : ''}"><div class="cal-day-num">${d}</div>${events}</div>`;
    }
    const totalCells = firstDay + daysInMonth;
    const remaining = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
    for (let d = 1; d <= remaining; d++) {
      cellsHtml += `<div class="cal-day other-month"><div class="cal-day-num">${d}</div></div>`;
    }

    container.innerHTML = `
      <div class="page-header" style="margin-bottom:24px"><h1>Calendário</h1></div>
      <div style="background:var(--surface-panel);border:1px solid var(--border-light);border-radius:var(--radius-md);padding:20px;">
        <div class="cal-nav">
          <button class="btn-outline" id="cal-prev" style="padding:6px 10px;"><i class="ph ph-caret-left"></i></button>
          <div class="cal-month-label">${monthNames[month]} ${year}</div>
          <button class="btn-outline" id="cal-next" style="padding:6px 10px;"><i class="ph ph-caret-right"></i></button>
          <button class="btn-outline btn-sm" id="cal-today" style="margin-left:auto;">Hoje</button>
        </div>
        <div class="cal-grid" id="cal-grid">${cellsHtml}</div>
      </div>`;

    document.getElementById('cal-prev').addEventListener('click', () => { viewDate.setMonth(viewDate.getMonth() - 1); buildCalendar(); });
    document.getElementById('cal-next').addEventListener('click', () => { viewDate.setMonth(viewDate.getMonth() + 1); buildCalendar(); });
    document.getElementById('cal-today').addEventListener('click', () => { viewDate = new Date(); viewDate.setDate(1); buildCalendar(); });
    document.getElementById('cal-grid').addEventListener('click', (e) => {
      const ev = e.target.closest('.cal-event[data-project-id]');
      if (ev) navigateTo('detalhe', ev.dataset.projectId);
    });
  }

  buildCalendar();
};
