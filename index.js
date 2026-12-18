const express = require('express');
const path = require('node:path');

const port = process.env.PORT || 3003;

function getApiOrigin(value = process.env.API_URL || 'http://localhost:3002') {
    const url = new URL(value);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
        url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
        throw new Error('API_URL debe ser el origen HTTPS de la API (HTTP solo para desarrollo local).');
    }
    return url.origin;
}

function createApp(apiOrigin = getApiOrigin()) {
    apiOrigin = getApiOrigin(apiOrigin);
    const app = express();
    app.disable('x-powered-by');

    app.use((req, res, next) => {
        res.set('X-Content-Type-Options', 'nosniff');
        res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
        res.set('Content-Security-Policy', `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self' ${apiOrigin}; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`);
        if (req.path === '/access.html' || req.path === '/config.js') res.set('Cache-Control', 'no-store');
        next();
    });

    // Solo se publica la URL de la API, nunca variables privadas.
    app.get('/config.js', (req, res) => {
        res.type('application/javascript').send(`window.NovaConfig = Object.freeze(${JSON.stringify({ apiOrigin })});`);
    });
    app.get('/public/index.html', (req, res) => res.redirect('/'));
    app.get('/public/access.html', (req, res) => res.redirect('/access.html'));
    app.use(express.static(path.join(__dirname, 'src', 'public')));
    app.use((req, res) => res.status(404).send('Página no encontrada'));
    return app;
}

if (require.main === module) {
    createApp().listen(port, () => console.log(`🚀 Nova Sport Web en http://localhost:${port}`));
}

module.exports = { createApp, getApiOrigin };
