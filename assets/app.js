(() => {
  const recordBar = document.querySelector('.record-bar');
  if (recordBar) {
    const updateBarHeight = () => {
      document.documentElement.style.setProperty('--record-bar-height', `${Math.ceil(recordBar.getBoundingClientRect().height)}px`);
    };
    updateBarHeight();
    if ('ResizeObserver' in window) new ResizeObserver(updateBarHeight).observe(recordBar);
    else window.addEventListener('resize', updateBarHeight);
  }
  const form = document.querySelector('#article-form');
  if (!form) return;
  let dirty = false;
  let editRevision = 0;
  let submitting = false;
  const state = document.querySelector('#save-state');
  const showSaveState = () => {
    state.textContent = dirty ? 'Ungespeicherte Änderungen' : 'Alle Änderungen gespeichert';
    state.classList.toggle('dirty', dirty);
  };
  const markDirty = () => {
    dirty = true;
    editRevision++;
    showSaveState();
  };
  const resetAttachmentUpload = setupAttachmentUpload();
  form.addEventListener('input', (event) => {
    const row = event.target.closest('.relation-row');
    if (row && event.target.type !== 'hidden') {
      row.querySelector('[type="hidden"]').value = '';
      const badge = row.querySelector('.author-id');
      if (badge) badge.hidden = true;
    }
    if (event.target.form === form) markDirty();
    updateCitation();
  });
  form.addEventListener('change', (event) => {
    if (event.target.form === form) markDirty();
    if (event.target.matches('.relation-row select')) {
      const option = event.target.selectedOptions[0];
      event.target.closest('.relation-row').querySelector('[type="hidden"]').value = option.dataset.id ?? '';
      if (option.dataset.new) {
        const input = relationInput(event.target);
        event.target.replaceWith(input); input.focus();
      }
      updateCitation();
    }
  });
  form.addEventListener('submit', () => { submitting = true; });
  document.querySelector('#new-article-form')?.addEventListener('submit', (event) => {
    if (dirty && !window.confirm('Ungespeicherte Änderungen verwerfen und einen neuen Artikel öffnen?')) event.preventDefault();
    else submitting = true;
  });
  document.querySelectorAll('#delete-request-form, #project-delete-request-form').forEach(deleteForm => deleteForm.addEventListener('submit', (event) => {
    if (dirty && !window.confirm('Ungespeicherte Änderungen verwerfen und zur Löschbestätigung wechseln?')) event.preventDefault();
    else submitting = true;
  }));
  window.addEventListener('beforeunload', (event) => {
    if (dirty && !submitting) { event.preventDefault(); event.returnValue = ''; }
  });
  const filters = document.querySelector('#filter-form');
  filters.addEventListener('submit', (event) => {
    if (dirty && !window.confirm('Ungespeicherte Änderungen verwerfen?')) event.preventDefault();
    else submitting = true;
  });
  const articleSelect = document.querySelector('#article-select');
  document.querySelectorAll('.filter-select').forEach(select => select.addEventListener('change', () => filters.requestSubmit()));
  const authorDialog = document.querySelector('#author-dialog');
  const authorSearch = authorDialog.querySelector('input');
  const authorResults = authorDialog.querySelector('select');
  const authorStatus = authorDialog.querySelector('[role="status"]');
  let authorRow;
  let authorRequest;
  let authorTimer;

  function searchAuthors() {
    clearTimeout(authorTimer);
    authorRequest?.abort();
    authorResults.replaceChildren();
    authorStatus.textContent = 'Suche läuft …';
    const request = new AbortController();
    authorRequest = request;
    const query = new URLSearchParams({ q: authorSearch.value.trim() });
    authorTimer = setTimeout(async () => {
      try {
        const response = await fetch(`author-search.php?${query}`, { signal: request.signal });
        if (request.signal.aborted) return;
        if (response.status === 401) {
          authorStatus.textContent = 'Bitte erneut anmelden.';
          return;
        }
        if (!response.ok) throw new Error();
        const { authors, more } = await response.json();
        if (request.signal.aborted) return;
        for (const { ID, label, ambiguous } of authors) {
          const option = new Option(ambiguous ? `${label} [ID: ${ID}]` : label, ID);
          option.dataset.label = label;
          if (ambiguous) option.dataset.ambiguous = '';
          authorResults.add(option);
        }
        authorStatus.textContent = more ? 'Weitere Treffer verfügbar. Bitte Suche eingrenzen.'
          : authors.length ? `${authors.length} Treffer` : 'Keine Treffer.';
      } catch {
        if (!request.signal.aborted) authorStatus.textContent = 'Die Autorensuche ist momentan nicht verfügbar.';
      }
    }, 180);
  }
  authorSearch.addEventListener('input', searchAuthors);
  authorDialog.addEventListener('close', () => {
    clearTimeout(authorTimer);
    authorRequest?.abort();
  });
  authorDialog.querySelector('form').addEventListener('submit', (event) => {
    if (event.submitter?.value !== 'choose') return;
    const enteredName = authorRow.querySelector('input[name="authors[]"]');
    const selectedId = authorRow.querySelector('input[type="hidden"]');
    const option = authorResults.selectedOptions[0];
    if (enteredName.value !== option.dataset.label || selectedId.value !== option.value) markDirty();
    enteredName.value = option.dataset.label;
    selectedId.value = option.value;
    const badge = authorRow.querySelector('.author-id');
    badge.hidden = !('ambiguous' in option.dataset);
    badge.textContent = `ID: ${option.value}`;
    updateCitation();
  });

  form.addEventListener('click', (event) => {
    const editor = event.target.closest('.relation-editor');
    if (!editor) return;
    const row = event.target.closest('.relation-row');
    if (event.target.closest('.find-author')) {
      authorRow = row;
      authorSearch.value = row.querySelector('input[name="authors[]"]').value;
      authorDialog.showModal();
      searchAuthors();
    } else if (event.target.closest('.add-row')) {
      const newRow = editor.querySelector('template').content.firstElementChild.cloneNode(true);
      editor.querySelector('.relation-rows').append(newRow);
      newRow.querySelector('select, input:not([type="hidden"])').focus();
      markDirty();
    } else if (event.target.closest('.remove-row')) {
      row.remove();
      markDirty();
      updateCitation();
    } else if (event.target.closest('.move-row') && row.previousElementSibling) {
      row.previousElementSibling.before(row);
      markDirty();
      updateCitation();
    }
  });

  const journalSelect = document.querySelector('#journal-select');
  journalSelect.addEventListener('change', () => {
    updateJournalFields();
    updateCitation();
  });
  function updateJournalFields() {
    const data = journalSelect.selectedOptions[0].dataset;
    const isNew = journalSelect.value === 'new';
    document.querySelector('#new-journal-title').hidden = !isNew;
    document.querySelector('#new-journal-title input').required = isNew;
    document.querySelector('#journal-version').value = data.version || '';
    for (const key of ['issn', 'impact', 'publisher', 'url']) {
      document.querySelector(`#journal-${key}`).value = data[key] || '';
      document.querySelector(`#journal-${key}`).disabled = journalSelect.value === '';
    }
    updateJournalLink();
  }
  function updateCitation() {
    const title = form.elements.Titel.value.trim();
    const authors = Array.from(form.querySelectorAll('[name="authors[]"]')).map(input => input.value.trim()).filter(Boolean);
    const year = form.elements.Jahrgang.value;
    const band = form.elements.Band.value;
    const from = form.elements.SeiteVon.value;
    const to = form.elements.SeiteBis.value;
    const journal = journalSelect.value === 'new' ? document.querySelector('#new-journal-title input').value : journalSelect.selectedOptions[0].dataset.title || '';
    document.querySelector('#citation').value = `${authors.length ? authors.join(', ') + ' ' : ''}${year ? '(' + year + '): ' : ''}${title}. ${journal}${band ? ' ' + band : ''}${from ? ', ' + from : ''}${to ? '–' + to : ''}.`;
  }
  document.querySelector('#copy-citation').addEventListener('click', async (event) => {
    const citation = document.querySelector('#citation');
    try { await navigator.clipboard.writeText(citation.value); event.target.textContent = 'Kopiert'; }
    catch { citation.focus(); citation.select(); event.target.textContent = 'Text ausgewählt'; }
    window.setTimeout(() => { event.target.textContent = 'Kopieren'; }, 2000);
  });
  if (new URLSearchParams(window.location.search).has('new')) state.textContent = 'Neuer Artikel';
  if (form.dataset.unsaved === 'true') markDirty();
  function updateDoiLink() {
    const link = document.querySelector('#doi-open');
    let doi = document.querySelector('#doi-input').value.trim().replace(/^doi:\s*/i, '');
    const prefix = doi.match(/^https?:\/\/(?:dx\.)?doi\.org\//i);
    if (prefix) {
      try { doi = decodeURIComponent(doi.slice(prefix[0].length)); }
      catch { doi = ''; }
    }
    link.hidden = !/^10\.\d+(?:\.\d+)*\/[^\s\u0000-\u001f\u007f]+$/u.test(doi);
    if (link.hidden) { link.removeAttribute('href'); return; }
    const encoded = encodeURIComponent(doi)
      .replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())
      .replace(/%2F/g, '/');
    link.href = 'https://doi.org/' + encoded;
  }
  document.querySelector('#doi-input').addEventListener('input', updateDoiLink);
  updateDoiLink();
  function updateJournalLink() {
    const link = document.querySelector('#journal-open');
    const value = document.querySelector('#journal-url').value;
    try {
      const url = new URL(value);
      link.hidden = !['http:', 'https:'].includes(url.protocol);
      if (!link.hidden) link.href = url.href;
    } catch { link.hidden = true; }
  }
  document.querySelector('#journal-url').addEventListener('input', updateJournalLink);

  const navigateFromList = form.hasAttribute('data-article-navigation') ? setupArticleNavigation() : null;
  articleSelect.addEventListener('change', () => {
    if (navigateFromList?.()) return;
    // Nur eine ausdrückliche Artikelauswahl sendet eine ID mit.
    articleSelect.name = 'id';
    filters.requestSubmit();
    articleSelect.removeAttribute('name');
  });

  function relationInput(select, label = '') {
    const input = document.createElement('input');
    input.name = select.name;
    input.maxLength = 50;
    input.setAttribute('aria-label', select.getAttribute('aria-label'));
    input.placeholder = 'Neuen Eintrag eingeben';
    input.value = label;
    return input;
  }

  function applyArticle(article, url) {
    if (authorDialog.open) authorDialog.close();
    for (const name of ['Titel', 'DOI', 'Abstract', 'Jahrgang', 'Band', 'SeiteVon', 'SeiteBis', 'Standort', 'Signatur']) {
      form.elements.namedItem(name).value = article[name] ?? '';
    }
    form.elements.Kopiert.checked = Number(article.Kopiert) === 1;
    form.elements.id.value = article.ID;
    form.elements.version.value = article.version;
    document.querySelector('#article-number').textContent = `Nr. ${article.ID}`;
    for (const editor of form.querySelectorAll('.relation-editor')) {
      const { relation } = editor.dataset;
      const template = editor.querySelector('template');
      const rows = article[relation].length ? article[relation] : [{}];
      editor.querySelector('.relation-rows').replaceChildren(...rows.map(entry => {
        const row = template.content.firstElementChild.cloneNode(true);
        const id = String(entry.ID ?? '');
        const label = entry.label ?? '';
        row.querySelector('input[type="hidden"]').value = id;
        if (relation === 'authors') {
          row.querySelector('input[name="authors[]"]').value = label;
          const badge = row.querySelector('.author-id');
          badge.hidden = !entry.ambiguous;
          badge.textContent = entry.ambiguous ? `ID: ${id}` : '';
        } else if (label) {
          const select = row.querySelector('select');
          const option = Array.from(select.options).find(choice => choice.dataset.id === id && choice.value === label);
          if (option) option.selected = true;
          else select.replaceWith(relationInput(select, label));
        }
        return row;
      }));
    }
    if (article.journal) {
      const id = String(article.JournalID);
      let option = Array.from(journalSelect.options).find(choice => choice.value === id);
      if (!option) {
        option = new Option(article.journal.title, id);
        journalSelect.add(option, journalSelect.options.length - 1);
      }
      option.textContent = article.journal.title;
      Object.assign(option.dataset, article.journal);
    }
    journalSelect.value = article.journal ? String(article.JournalID) : '';
    document.querySelector('#new-journal-title input').value = '';
    updateJournalFields();
    updateDoiLink();
    document.querySelector('#citation').value = article.citation;

    resetAttachmentUpload?.();
    document.querySelector('#article-attachments').innerHTML = article.attachmentHtml;
    document.querySelector('#attachment-heading').textContent = article.attachmentCount ? `Anhänge (${article.attachmentCount})` : 'Anhänge';
    document.querySelector('#attachment-remove-hint').hidden = !article.attachmentCount;
    document.querySelector('#article-notice')?.remove();

    for (const target of [form, document.querySelector('#new-article-form'), document.querySelector('#project-delete-request-form')]) {
      target?.setAttribute('action', url.href);
    }
    const deleteForm = document.querySelector('#delete-request-form');
    deleteForm.setAttribute('action', url.href);
    deleteForm.elements.id.value = article.ID;
    deleteForm.elements.version.value = article.version;
    document.querySelector('#article-cancel').href = url;
    dirty = false;
  }

  function setupArticleNavigation() {
    const base = new URL(form.getAttribute('action'), location.href);
    const ids = Array.from(articleSelect.options, option => option.value).filter(Boolean);
    const navLinks = recordBar.querySelectorAll('[data-article-nav]');
    const position = recordBar.querySelector('.record-count');
    const initialId = form.elements.id.value;
    const previous = history.state?.literaturArticle;
    let shown = previous?.id === initialId ? previous : { id: initialId, view: performance.timeOrigin, step: 0 };
    history.replaceState({ literaturArticle: shown }, '');
    let loading;

    function articleUrl(id) {
      const url = new URL(base);
      url.searchParams.set('id', id);
      return url;
    }
    function selectShownArticle() {
      articleSelect.value = ids.includes(shown.id) ? shown.id : '';
    }
    function updateNavigation() {
      selectShownArticle();
      const index = ids.indexOf(shown.id);
      const targets = {
        first: index > 0 ? ids[0] : null,
        previous: ids[index - 1],
        next: index >= 0 ? ids[index + 1] : null,
        last: index >= 0 && index < ids.length - 1 ? ids.at(-1) : null,
      };
      for (const link of navLinks) {
        const id = targets[link.dataset.articleNav];
        link.classList.toggle('disabled', !id);
        if (id) {
          link.href = articleUrl(id);
          link.removeAttribute('aria-disabled');
        } else {
          link.removeAttribute('href');
          link.setAttribute('aria-disabled', 'true');
        }
      }
      position.textContent = index >= 0 ? `${index + 1} von ${ids.length}` : `${ids.length} Treffer`;
    }
    function restoreHistoryPosition() {
      const entry = history.state?.literaturArticle;
      if (entry?.view === shown.view && entry.step !== shown.step) history.go(shown.step - entry.step);
    }
    async function navigate(id, url, entry = null) {
      loading?.abort();
      selectShownArticle();
      if (id === shown.id) {
        if (entry) shown = entry;
        return;
      }
      const confirmDiscard = () => window.confirm('Ungespeicherte Änderungen verwerfen?');
      if (dirty && !confirmDiscard()) {
        restoreHistoryPosition();
        return;
      }
      const editAtStart = editRevision;
      const request = new AbortController();
      loading = request;
      form.setAttribute('aria-busy', 'true');
      state.textContent = 'Artikel wird geladen …';
      const fallBack = () => {
        submitting = true;
        if (location.href === url.href) location.reload();
        else location.assign(url);
      };
      try {
        let article;
        try {
          const response = await fetch(`article-data.php?${new URLSearchParams({ id })}`, { signal: request.signal });
          if (response.ok) article = await response.json();
        } catch {
          // Bei einem fehlgeschlagenen Abruf übernimmt die normale Navigation.
        }
        if (request.signal.aborted || submitting) return;
        if (editRevision !== editAtStart && !confirmDiscard()) {
          restoreHistoryPosition();
          return;
        }
        if (String(article?.ID) !== id) {
          fallBack();
          return;
        }
        applyArticle(article, articleUrl(id));
        if (!entry) {
          entry = { id, view: shown.view, step: history.state.literaturArticle.step + 1 };
          history.pushState({ literaturArticle: entry }, '', url);
        }
        shown = entry;
        updateNavigation();
      } catch {
        fallBack();
      } finally {
        if (loading === request) {
          loading = null;
          form.removeAttribute('aria-busy');
          showSaveState();
        }
      }
    }
    recordBar.addEventListener('click', event => {
      const link = event.target.closest('[data-article-nav][href]');
      if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const url = new URL(link.href);
      void navigate(url.searchParams.get('id'), url);
    });
    window.addEventListener('popstate', event => {
      const entry = event.state?.literaturArticle;
      if (entry?.view === shown.view) void navigate(entry.id, new URL(location.href), entry);
      else location.reload();
    });
    return () => {
      const values = new FormData(filters);
      if (['q', 'project', 'attachments'].some(key => (values.get(key) ?? '') !== (base.searchParams.get(key) ?? ''))) return false;
      const id = articleSelect.value || ids[0];
      if (!id) return false;
      void navigate(id, articleUrl(id));
      return true;
    };
  }

  function setupAttachmentUpload() {
    const input = document.querySelector('#attachment-input');
    const zone = document.querySelector('#attachment-dropzone');
    if (!input || input.matches(':disabled')) return;
    const maxFiles = Number(input.dataset.maxFiles);
    const maxBytes = Number(input.dataset.maxBytes);
    // Die normale Dateiauswahl bleibt auch ohne FileList-Unterstützung nutzbar.
    try { input.files = new DataTransfer().files; }
    catch {
      input.addEventListener('change', () => {
        const tooLarge = Array.from(input.files).some(file => file.size > maxBytes);
        input.setCustomValidity(input.files.length > maxFiles ? `Bitte höchstens ${maxFiles} Dateien auf einmal hinzufügen.` : tooLarge ? 'Ein Anhang darf höchstens 10 MB groß sein.' : '');
        input.reportValidity();
      });
      return () => {
        input.value = '';
        input.setCustomValidity('');
      };
    }
    zone.querySelector('.drop-hint').hidden = false;
    const feedback = document.querySelector('#attachment-feedback');
    const pending = document.querySelector('#pending-attachments');
    const list = pending.querySelector('ul');
    let files = [];
    let dragDepth = 0;
    const hasFiles = event => Array.from(event.dataTransfer?.types || []).includes('Files');
    const message = text => { feedback.textContent = text; feedback.hidden = !text; };
    const sync = () => {
      const transfer = new DataTransfer();
      files.forEach(file => transfer.items.add(file));
      input.files = transfer.files;
      list.replaceChildren();
      pending.hidden = files.length === 0;
      pending.querySelector('[role="status"]').textContent = `${files.length} neue ${files.length === 1 ? 'Datei' : 'Dateien'} · beim Speichern hinzufügen`;
      files.forEach((file, index) => {
        const row = document.createElement('li');
        const name = document.createElement('span');
        name.textContent = `${file.name} (${file.size < 1024 ? file.size + ' B' : Math.ceil(file.size / 1024).toLocaleString('de-DE') + ' KB'})`;
        const remove = document.createElement('button');
        remove.type = 'button'; remove.className = 'remove-row'; remove.textContent = '×';
        remove.setAttribute('aria-label', `${file.name} aus der Auswahl entfernen`);
        remove.addEventListener('click', () => {
          files.splice(index, 1); message(''); sync(); markDirty();
          (list.children[Math.min(index, files.length - 1)]?.querySelector('button') || input).focus();
        });
        row.append(name, remove); list.append(row);
      });
    };
    const add = incoming => {
      const added = Array.from(incoming);
      if (!added.length) { sync(); return; }
      let error = '';
      if (files.length + added.length > maxFiles) error = `Bitte höchstens ${maxFiles} Dateien auf einmal hinzufügen.`;
      else if (added.some(file => file.size > maxBytes)) error = 'Ein Anhang darf höchstens 10 MB groß sein.';
      else if (added.some(file => file.size === 0)) error = 'Leere Dateien können nicht hinzugefügt werden.';
      else if (added.some(file => !/\.(pdf|jpe?g|png|gif|webp|tiff?)$/i.test(file.name))) error = 'Bitte PDF, JPG, PNG, GIF, WebP oder TIFF auswählen.';
      message(error);
      if (!error) { files.push(...added); markDirty(); }
      sync();
    };
    input.addEventListener('change', () => add(input.files));
    zone.addEventListener('dragenter', event => {
      if (!hasFiles(event)) return;
      event.preventDefault(); dragDepth++; zone.classList.add('drag-over');
    });
    zone.addEventListener('dragover', event => {
      if (!hasFiles(event)) return;
      event.preventDefault(); event.dataTransfer.dropEffect = 'copy';
    });
    zone.addEventListener('dragleave', event => {
      if (!hasFiles(event)) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) zone.classList.remove('drag-over');
    });
    zone.addEventListener('drop', event => {
      if (!hasFiles(event)) return;
      event.preventDefault(); dragDepth = 0; zone.classList.remove('drag-over');
      add(event.dataTransfer.files);
    });
    // Außerhalb der Fläche abgelegte Dateien dürfen die Formularseite nicht ersetzen.
    for (const type of ['dragover', 'drop']) document.addEventListener(type, event => {
      if (hasFiles(event)) event.preventDefault();
    });
    return () => {
      files = [];
      dragDepth = 0;
      zone.classList.remove('drag-over');
      message('');
      sync();
    };
  }
})();
