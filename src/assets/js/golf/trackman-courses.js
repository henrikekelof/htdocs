(function () {
   const root = document.querySelector('[data-trackman-courses]');

   if (!root) {
      return;
   }

   const searchInput = root.querySelector('[data-trackman-search]');
   const tagSelect = root.querySelector('[data-trackman-tag]');
   const playedSelect = root.querySelector('[data-trackman-played]');
   const difficultySelect = root.querySelector('[data-trackman-difficulty]');
   const sortSelect = root.querySelector('[data-trackman-sort]');
   const list = root.querySelector('[data-trackman-list]');
   const summary = root.querySelector('[data-trackman-summary]');
   const noResults = root.querySelector('[data-trackman-no-results]');
   const cards = [...root.querySelectorAll('[data-trackman-card]')];
   const collator = new Intl.Collator('sv', { sensitivity: 'base' });

   const sorters = {
      'name-asc': (a, b) => collator.compare(a.dataset.name, b.dataset.name),
      'added-desc': (a, b) =>
         b.dataset.addedAt.localeCompare(a.dataset.addedAt),
      'added-asc': (a, b) => a.dataset.addedAt.localeCompare(b.dataset.addedAt),
      'length-desc': (a, b) =>
         Number(b.dataset.length) - Number(a.dataset.length),
      'par-desc': (a, b) => Number(b.dataset.par) - Number(a.dataset.par),
      'difficulty-desc': (a, b) =>
         Number(b.dataset.difficulty) - Number(a.dataset.difficulty),
   };

   function matches(card) {
      const query = searchInput.value.trim().toLowerCase();
      const tag = tagSelect.value;
      const played = playedSelect.value;
      const difficulty = difficultySelect.value;
      const tags = card.dataset.tags.split(' ').filter(Boolean);

      return (
         (!query || card.dataset.search.includes(query)) &&
         (!tag || tags.includes(tag)) &&
         (!played ||
            (played === 'updated'
               ? card.dataset.updated === 'true'
               : card.dataset.played === played)) &&
         (!difficulty || card.dataset.difficulty === difficulty)
      );
   }

   function update() {
      const sorter = sorters[sortSelect.value] || sorters['name-asc'];
      const visibleCards = cards.filter((card) => {
         const visible = matches(card);
         card.hidden = !visible;
         return visible;
      });
      list.append(...visibleCards.sort(sorter));

      const total = Number(root.dataset.total);
      summary.textContent =
         visibleCards.length === total
            ? `Visar alla ${total.toLocaleString('sv-SE')} banor.`
            : `Visar ${visibleCards.length.toLocaleString('sv-SE')} av ${total.toLocaleString('sv-SE')} banor.`;
      noResults.hidden = visibleCards.length > 0;
   }

   searchInput.addEventListener('input', update);
   [tagSelect, playedSelect, difficultySelect, sortSelect].forEach(
      (control) => {
         control.addEventListener('change', update);
      }
   );

   update();
})();
