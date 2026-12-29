// Optional: the full list is already in the HTML. This only narrows it.
{
  const form = document.getElementById('filter');
  if (form) {
    const rows = [...document.querySelectorAll('[data-topic]')], count = document.getElementById('count');
    const run = () => {
      const q = form.q.value.trim().toLowerCase(), t = form.topic.value, c = form.country.value;
      let n = 0;
      for (const r of rows) {
        const ok = (!t || r.dataset.topic === t) && (!c || r.dataset.countries.split(' ').includes(c)) && (!q || r.textContent.toLowerCase().includes(q));
        r.hidden = !ok; n += ok;
      }
      count.textContent = n ? `${n} ${n === 1 ? 'item' : 'items'}` : 'Nothing matches. Try a wider filter.';
    };
    form.hidden = false;
    form.addEventListener('input', run);
    form.addEventListener('submit', e => e.preventDefault());
  }
}
