'use strict';

const catalog = window.NovaCatalog;
const grid = document.querySelector('#discipline-grid');
const dialog = document.querySelector('#detail-dialog');
const filters = [...document.querySelectorAll('.filter')];
const toggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('.main-nav');
let previousFocus = null;

function renderDisciplines(category = 'all') {
    grid.replaceChildren();
    const items = catalog.filter(item => category === 'all' || item.category === category);
    for (const item of items) {
        const article = document.createElement('article');
        article.className = 'discipline-card';
        const image = document.createElement('img');
        image.src = item.image;
        image.alt = item.alt;
        image.loading = 'lazy';
        image.width = 640;
        image.height = 400;
        const body = document.createElement('div');
        body.className = 'card-body';
        const label = document.createElement('p');
        label.className = 'card-category';
        label.textContent = item.categoryName;
        const title = document.createElement('h3');
        title.textContent = item.name;
        const description = document.createElement('p');
        description.className = 'card-description';
        description.textContent = item.summary;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'text-link';
        button.textContent = 'Conocer disciplina ';
        const arrow = document.createElement('span');
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '→';
        button.append(arrow);
        button.addEventListener('click', () => showDiscipline(item, button));
        body.append(label, title, description, button);
        article.append(image, body);
        grid.append(article);
    }
}

function showDetail({ category, title, description, list, image, alt, note }, trigger) {
    previousFocus = trigger || document.activeElement;
    document.querySelector('#dialog-category').textContent = category;
    document.querySelector('#dialog-title').textContent = title;
    document.querySelector('#dialog-description').textContent = description;
    const listElement = document.querySelector('#dialog-list');
    listElement.replaceChildren();
    for (const item of list) {
        const li = document.createElement('li');
        li.textContent = item;
        listElement.append(li);
    }
    const picture = document.querySelector('#dialog-image');
    picture.hidden = !image;
    if (image) {
        picture.src = image;
        picture.alt = alt;
    } else {
        picture.removeAttribute('src');
        picture.alt = '';
    }
    document.querySelector('#dialog-note').textContent = note;
    dialog.showModal();
    document.body.classList.add('dialog-open');
    document.querySelector('.dialog-close').focus();
}

function showDiscipline(item, trigger) {
    showDetail({
        category: item.categoryName, title: item.name,
        description: item.description, list: item.benefits,
        image: item.image, alt: item.alt,
        note: 'Catálogo de demostración. Los centros, horarios e inscripciones estarán disponibles cuando se conecte el portal al backend.'
    }, trigger);
}

filters.forEach(button => button.addEventListener('click', () => {
    filters.forEach(filter => {
        const selected = filter === button;
        filter.classList.toggle('active', selected);
        filter.setAttribute('aria-pressed', String(selected));
    });
    renderDisciplines(button.dataset.filter);
}));

document.querySelector('[data-open="event-info"]').addEventListener('click', event => {
    showDetail({
        category: 'Eventos deportivos', title: 'Actividades para compartir',
        description: 'Nova Sport reunirá las actividades que cada organización deportiva publique en su calendario.',
        list: ['Torneos, competencias y encuentros deportivos', 'Talleres, seminarios y clases especiales', 'Exhibiciones y evaluaciones de nivel'],
        note: 'Por ahora no hay eventos registrados en este portal de demostración.'
    }, event.currentTarget);
});

function closeMenu() {
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Abrir menú');
    nav.classList.remove('open');
}

toggle.addEventListener('click', () => {
    if (toggle.getAttribute('aria-expanded') === 'true') return closeMenu();
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Cerrar menú');
    nav.classList.add('open');
});
nav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
        closeMenu();
        toggle.focus();
    }
});
document.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
document.querySelector('.dialog-done').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
});
dialog.addEventListener('close', () => {
    document.body.classList.remove('dialog-open');
    previousFocus?.focus();
});
document.querySelector('#year').textContent = new Date().getFullYear();
renderDisciplines();
