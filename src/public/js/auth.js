'use strict';

(function () {
    const api = window.NovaApi;
    const $ = id => document.getElementById(id);
    const views = ['loading', 'login', 'organizations'];
    const chooseOnLoad = new URLSearchParams(window.location.search).get('choose') === '1';
    let passwordChanged = new URLSearchParams(window.location.search).get('passwordChanged') === '1';
    let profile = null;
    let organizations = [];
    let busy = false;
    let current = 'loading';

    function message(text = '', success = false) {
        $('status-message').classList.toggle('auth-success', success);
        $('status-message').setAttribute('role', success ? 'status' : 'alert');
        $('status-message').textContent = text;
        $('status-message').hidden = !text;
    }

    function show(view, focus = true) {
        current = view;
        for (const name of views) $(name + '-view').hidden = name !== view;
        $('logout').hidden = !profile;
        if (focus) $(view + '-title')?.focus();
    }

    function updateBusy(active, text = '') {
        busy = active;
        $('busy-message').textContent = text;
        $('busy-message').hidden = !active;
        for (const id of ['login-fields', 'create-fields', 'logout', 'retry', 'return-workspace']) $(id).disabled = active;
        $('organizations-list').querySelectorAll('button').forEach(button => button.disabled = active);
        $('auth-inner').setAttribute('aria-busy', String(active));
        $('loading-spinner').hidden = !active;
    }

    function initials(name) {
        return (String(name || '').trim().split(/\s+/).slice(0, 2).map(part => [...part][0] || '').join('').toUpperCase() || 'NS');
    }

    function fullName(user) {
        return [user.first_name, user.last_name].filter(Boolean).join(' ') || user.nick_name || 'deportista';
    }

    function clearPassword() {
        $('password').value = '';
        $('password').type = 'password';
        $('password-toggle').textContent = 'Mostrar';
        $('password-toggle').setAttribute('aria-pressed', 'false');
    }

    function clearSession(text = '') {
        profile = null;
        organizations = [];
        $('organizations-list').replaceChildren();
        $('organizations-description').textContent = '';
        $('create-form').reset();
        $('login-form').reset();
        clearPassword();
        show('login');
        message(text);
    }

    function renderOrganizations() {
        show('organizations');
        $('organizations-description').textContent = 'Hola, ' + fullName(profile.user) + '. Selecciona el espacio al que quieres entrar.';
        const list = $('organizations-list');
        list.replaceChildren();
        for (const org of organizations) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'org-option';
            button.disabled = busy;
            const avatar = document.createElement('span');
            avatar.className = 'org-avatar';
            avatar.setAttribute('aria-hidden', 'true');
            avatar.textContent = initials(org.name);
            const copy = document.createElement('span');
            copy.className = 'org-option-copy';
            const name = document.createElement('strong');
            name.textContent = org.name || org.id;
            const detail = document.createElement('small');
            detail.textContent = org.id === profile.organization?.id ? 'Organización activa' : 'Ingresar a la organización';
            copy.append(name, detail);
            const arrow = document.createElement('span');
            arrow.className = 'org-option-arrow';
            arrow.setAttribute('aria-hidden', 'true');
            arrow.textContent = '→';
            button.append(avatar, copy, arrow);
            button.addEventListener('click', () => perform('Seleccionando organización…', async () => {
                await api.selectOrganization(org.id);
                await refreshSession();
            }));
            list.append(button);
        }
        $('empty-organizations').hidden = !!organizations.length || profile.user.is_super_admin === true;
        $('create-form').hidden = profile.user.is_super_admin !== true;
        $('return-workspace').hidden = !profile.organization;
    }

    // Al entrar o recargar, consultamos la sesión y las organizaciones en el backend.
    // No confiamos en datos previamente almacenados por el navegador.
    async function refreshSession({ expectCookie = false, choose = false } = {}) {
        let nextProfile, nextOrganizations;
        try {
            nextProfile = await api.me();
            nextOrganizations = await api.organizations();
        } catch (error) {
            if (error.status === 401) {
                clearSession(expectCookie ? 'La sesión no se pudo conservar. Revisa que ambos proyectos usen localhost o dominios del mismo sitio.' : passwordChanged ? 'Contraseña actualizada. Inicia sesión con tu nueva contraseña.' : '');
                if(passwordChanged){
                    if(!expectCookie)message('Contraseña actualizada. Inicia sesión con tu nueva contraseña.', true);
                    passwordChanged=false; window.history.replaceState(null,'','/access.html');
                }
                return;
            }
            // Nunca mostrar permisos/contexto antiguos tras un cambio de organización fallido.
            show('loading');
            $('loading-title').textContent = 'No pudimos comprobar tu sesión';
            $('retry').hidden = false;
            throw error;
        }
        if (!nextProfile?.user?.id || !Array.isArray(nextOrganizations)) {
            show('loading');
            $('loading-title').textContent = 'Respuesta inesperada de la API';
            $('retry').hidden = false;
            throw new Error('Verifica la versión de las rutas de autenticación.');
        }
        profile = nextProfile;
        organizations = nextOrganizations.filter(item => typeof item?.id === 'string');
        if (profile.organization?.id && !choose) window.location.replace('/dashboard.html');
        else renderOrganizations();
    }

    async function perform(text, operation, { login = false } = {}) {
        if (busy) return;
        message();
        updateBusy(true, text);
        try {
            await operation();
        } catch (error) {
            if (error.status === 401 && !login) {
                clearSession('Tu sesión ha terminado. Inicia sesión de nuevo.');
            } else {
                message(error.message || 'Ocurrió un error. Vuelve a intentar.');
                if (current === 'loading') {
                    $('loading-title').textContent = 'No pudimos comprobar tu sesión';
                    $('retry').hidden = false;
                }
            }
        } finally {
            updateBusy(false);
        }
    }

    $('password-toggle').addEventListener('click', () => {
        const input = $('password');
        const visible = input.type === 'password';
        input.type = visible ? 'text' : 'password';
        $('password-toggle').textContent = visible ? 'Ocultar' : 'Mostrar';
        $('password-toggle').setAttribute('aria-pressed', String(visible));
    });

    $('login-form').addEventListener('submit', event => {
        event.preventDefault();
        if (busy) return;
        const email = $('email').value.trim().toLowerCase();
        const password = $('password').value;
        perform('Iniciando sesión…', async () => {
            try { await api.login(email, password); }
            finally { clearPassword(); }
            await refreshSession({ expectCookie: true, choose: chooseOnLoad });
        }, { login: true });
    });

    $('retry').addEventListener('click', () => perform('Comprobando sesión…', () => refreshSession({ choose: chooseOnLoad })));
    $('return-workspace').addEventListener('click', () => perform('Comprobando sesión…', () => refreshSession()));

    $('create-form').addEventListener('submit', event => {
        event.preventDefault();
        if (busy || profile?.user?.is_super_admin !== true) return;
        const name = $('organization-name').value.trim();
        const slug = $('organization-slug').value.trim();
        perform('Creando organización…', async () => {
            await api.createOrganization(name, slug);
            $('create-form').reset();
            await refreshSession({ choose: true });
        });
    });

    $('logout').addEventListener('click', () => perform('Cerrando sesión…', async () => {
        try { await api.logout(); }
        catch (error) { if (error.status !== 401) throw error; }
        clearSession();
    }));

    // No mostrar campos de credenciales si la configuración no se ha cargado.
    $('busy-message').hidden = true;
    if (!api) {
        $('loading-title').textContent = 'Configuración no disponible';
        message('Inicia el portal desde el servidor Express. No abras el HTML directamente.');
        return;
    }
    perform('Comprobando sesión…', () => refreshSession({ choose: chooseOnLoad }));
})();
