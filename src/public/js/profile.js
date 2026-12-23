'use strict';

(function () {
    const api = window.NovaApi;
    const node = (tag, className = '', content) => {
        const item = document.createElement(tag);
        if (className) item.className = className;
        if (content !== undefined) item.textContent = content;
        return item;
    };

    const basicFields = [
        ['first_name', 'Nombre(s)', 'text', 120, 'given-name', true],
        ['last_name', 'Apellido paterno', 'text', 120, 'family-name', true],
        ['second_last_name', 'Apellido materno', 'text', 500],
        ['nick_name', 'Alias', 'text', 500, 'nickname'],
        ['phone', 'Teléfono', 'tel', 500, 'tel'],
        ['alternative_phone', 'Teléfono alternativo', 'tel', 500],
        ['birth_date', 'Fecha de nacimiento', 'date', 0, 'bday'],
        ['gender', 'Género', 'text', 500]
    ];
    const addressFields = [
        ['street', 'Calle', 'text', 200, 'address-line1'],
        ['exterior_number', 'Número exterior', 'text', 200],
        ['interior_number', 'Número interior', 'text', 200],
        ['neighborhood', 'Colonia', 'text', 200],
        ['postal_code', 'Código postal', 'text', 200, 'postal-code'],
        ['municipality', 'Municipio / alcaldía', 'text', 200, 'address-level2'],
        ['state', 'Estado', 'text', 200, 'address-level1'],
        ['country', 'País', 'text', 200, 'country-name']
    ];
    const fullName = u => [u.first_name, u.last_name, u.second_last_name].filter(Boolean).join(' ') || u.nick_name || 'Mi cuenta';
    const initials = name => name.trim().split(/\s+/).slice(0, 2).map(part => [...part][0] || '').join('').toUpperCase();
    const bytes = value => new TextEncoder().encode(value).length;

    function field(spec, value, prefix = 'profile') {
        const [key, label, type = 'text', max = 0, autocomplete, required] = spec;
        const wrap = node('div', 'dialog-field');
        const input = node('input');
        input.id = prefix + '-' + key;
        input.name = key;
        input.type = type;
        if (max) input.maxLength = max;
        if (autocomplete) input.autocomplete = autocomplete;
        if (required) input.required = true;
        input.value = typeof value === 'string' ? value : '';
        const caption = node('label', '', label + (required ? ' *' : ''));
        caption.htmlFor = input.id;
        wrap.append(caption, input);
        return { wrap, input };
    }

    function button(label, type = 'button', primary = false) {
        const b = node('button', 'panel-button' + (primary ? ' panel-button-blue' : ''), label);
        b.type = type;
        return b;
    }

    function status(parent) {
        const error = node('p', 'panel-alert profile-status');
        const success = node('p', 'panel-notice profile-status');
        error.setAttribute('role', 'alert'); success.setAttribute('role', 'status');
        error.hidden = success.hidden = true;
        parent.append(error, success);
        return (text = '', ok = false) => {
            error.hidden = !text || ok; success.hidden = !text || !ok;
            error.textContent = ok ? '' : text; success.textContent = ok ? text : '';
        };
    }

    function card(title) {
        const form = node('form', 'profile-card calendar-card');
        form.append(node('h2', '', title));
        const set = node('fieldset', 'dialog-fields profile-fields');
        const message = status(form);
        form.append(set);
        const footer = node('div', 'profile-actions');
        form.append(footer);
        return { form, set, message, footer };
    }

    function render(root, profile, organization, live, onUpdated) {
        const user = profile.user;
        const heading = node('div', 'panel-page-heading');
        const title = node('div');
        const path = node('p', 'path-label');
        const back = node('a', '', 'Mi espacio'); back.href = '#inicio';
        path.append(back, document.createTextNode(' / Mi perfil'));
        title.append(path, node('h1', '', 'Mi perfil'));
        heading.append(title);
        const summary = node('section', 'profile-summary calendar-card');
        const avatar = node('span', 'student-avatar profile-avatar', initials(fullName(user)));
        avatar.setAttribute('aria-hidden', 'true');
        const identity = node('div', 'profile-identity');
        const name = node('h2', '', fullName(user));
        const role = user.is_super_admin ? 'Superadministrador' : profile.organization.is_admin ? 'Administrador' : 'Cuenta de organización';
        identity.append(name, node('p', '', role + ' · ' + organization));
        summary.append(avatar, identity);

        const layout = node('div', 'profile-layout');
        const data = card('Datos personales');
        const inputs = new Map();
        const original = new Map();
        function add(spec, value, parent, prefix) {
            const item = field(spec, value, prefix);
            const key = prefix === 'address' ? 'address.' + spec[0] : spec[0];
            inputs.set(key, item.input); original.set(key, item.input.value.trim());
            parent.append(item.wrap);
        }
        for (const spec of basicFields) add(spec, user[spec[0]], data.set);
        const email = field(['email', 'Correo de acceso', 'email'], user.email);
        email.input.readOnly = true;
        email.wrap.classList.add('full');
        email.wrap.append(node('small', '', 'El correo de acceso no se modifica desde esta pantalla.'));
        const curp = field(['curp', 'CURP'], user.curp);
        curp.input.readOnly = true;
        data.set.append(email.wrap, curp.wrap);

        const address = node('details', 'profile-address');
        address.append(node('summary', '', 'Domicilio'));
        const addressGrid = node('div', 'dialog-fields profile-address-fields');
        for (const spec of addressFields) add(spec, user.address?.[spec[0]], addressGrid, 'address');
        address.append(addressGrid);
        data.set.append(address);
        const contacts=window.NovaContacts.mount(data.set,user.emergency_contacts||[]);
        const cancel = button('Restablecer');
        const save = button('Guardar cambios', 'submit', true);
        data.footer.append(cancel, save);

        const security = card('Cambiar contraseña');
        const current = field(['current_password', 'Contraseña actual', 'password', 72, 'current-password', true], '', 'security');
        const next = field(['new_password', 'Nueva contraseña', 'password', 72, 'new-password', true], '', 'security');
        const confirm = field(['confirm_password', 'Confirmar nueva contraseña', 'password', 72, 'new-password', true], '', 'security');
        next.input.minLength = confirm.input.minLength = 6;
        for (const item of [current, next, confirm]) {
            item.wrap.classList.add('full'); security.set.append(item.wrap);
        }
        next.wrap.append(node('small', '', 'Mínimo 6 caracteres. El servidor valida la contraseña.'));
        const reveal = node('label', 'profile-reveal');
        const checkbox = node('input'); checkbox.type = 'checkbox';
        reveal.append(checkbox, document.createTextNode('Mostrar contraseñas'));
        checkbox.addEventListener('change', () => {
            for (const item of [current, next, confirm]) item.input.type = checkbox.checked ? 'text' : 'password';
        });
        security.set.append(reveal, node('p', 'profile-security-note', 'Al actualizar tu contraseña, se cerrará la sesión en todos tus dispositivos. Deberás iniciar sesión nuevamente.'));
        const change = button('Actualizar contraseña', 'submit', true);
        security.footer.append(change);
        layout.append(data.form, security.form);
        root.replaceChildren(heading, summary, layout);

        let busy = false;
        function locked(value) {
            busy = value;
            for (const card of [data, security]) card.set.disabled = value;
            for (const b of [cancel, save, change]) b.disabled = value;
        }
        async function verifyAccount() {
            const latest = await api.me();
            if (!live()) return false;
            if (latest?.user?.id !== user.id || latest?.organization?.id !== profile.organization.id) {
                window.location.reload();
                return false;
            }
            return true;
        }
        function handleError(error, message, password = false) {
            if (!live()) return;
            if (error.status === 401 && !(password && /contraseña actual incorrecta/i.test(error.message))) {
                window.location.replace('/access.html');
                return;
            }
            message(error.message || 'No se pudo completar la operación.');
        }

        cancel.addEventListener('click', () => {
            if (busy) return;
            for (const [key, input] of inputs) input.value = original.get(key);
            contacts.reset();
            data.message();
        });

        data.form.addEventListener('submit', async event => {
            event.preventDefault();
            if (busy || !live()) return;
            data.message();
            const changes = {};
            for (const [key, input] of inputs) {
                const value = input.value.trim();
                if (value === original.get(key)) continue;
                if (key.startsWith('address.')) {
                    changes.address ||= {};
                    changes.address[key.slice(8)] = value || null;
                } else changes[key] = value || null;
            }
            try{const values=contacts.read();if(JSON.stringify(values)!==contacts.original)changes.emergency_contacts=values;}catch(error){return data.message(error.message);}
            if (!Object.keys(changes).length) return data.message('No hay cambios pendientes.', true);
            if (!inputs.get('first_name').value.trim() || !inputs.get('last_name').value.trim()) return data.message('El nombre y apellido paterno son obligatorios.');
            locked(true);
            try {
                if (!await verifyAccount()) return;
                const updated = await api.updateProfile(changes);
                if (!live()) return;
                if (updated?.id !== user.id) throw new Error('Respuesta de perfil inesperada. Actualiza la página.');
                for (const [key, input] of inputs) {
                    const value = key.startsWith('address.') ? updated.address?.[key.slice(8)] : updated[key];
                    input.value = typeof value === 'string' ? value : '';
                    original.set(key, input.value.trim());
                }
                contacts.replace(updated.emergency_contacts||[]);
                name.textContent = fullName(updated);
                avatar.textContent = initials(fullName(updated));
                onUpdated(updated);
                data.message('Datos actualizados correctamente.', true);
            } catch (error) { handleError(error, data.message); }
            finally { locked(false); }
        });

        security.form.addEventListener('submit', async event => {
            event.preventDefault();
            if (busy || !live()) return;
            security.message();
            const oldPassword = current.input.value, newPassword = next.input.value;
            if (newPassword.length < 6 || bytes(newPassword) > 72) return security.message('La nueva contraseña debe tener al menos 6 caracteres y máximo 72 bytes.');
            if (newPassword !== confirm.input.value) return security.message('Las nuevas contraseñas no coinciden.');
            if (oldPassword === newPassword) return security.message('La nueva contraseña debe ser distinta de la actual.');
            locked(true);
            try {
                if (!await verifyAccount()) return;
                await api.changePassword(oldPassword, newPassword);
                // La ruta existente invalida la versión de sesión y elimina la cookie.
                security.form.reset();
                root.replaceChildren();
                window.location.replace('/access.html?passwordChanged=1');
            } catch (error) {
                current.input.value = ''; next.input.value = ''; confirm.input.value = '';
                handleError(error, security.message, true);
            } finally { locked(false); }
        });
    }

    window.NovaProfile = { render };
})();
