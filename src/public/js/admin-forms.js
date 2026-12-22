'use strict';

// Formularios compartidos por los módulos que ya tienen rutas de escritura.
// Los permisos de la interfaz mejoran la navegación; la API valida cada operación.
(function () {
    const operations = window.NovaOperations;
    const $ = id => document.getElementById(id);
    const element = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    };
    const addressFields = [
                { heading: 'Domicilio' },
                { key: 'address.street', label: 'Calle', max: 200, wide: true },
                { key: 'address.exterior_number', label: 'Número exterior', max: 200 },
                { key: 'address.interior_number', label: 'Número interior', max: 200 },
                { key: 'address.neighborhood', label: 'Colonia', max: 200 },
                { key: 'address.postal_code', label: 'Código postal', max: 200 },
                { key: 'address.municipality', label: 'Municipio / alcaldía', max: 200 },
                { key: 'address.state', label: 'Estado', max: 200 },
                { key: 'address.country', label: 'País', max: 200 }
    ];
    const permissionModules = [
        ['organizations', 'Organizaciones'], ['sports_centers', 'Centros deportivos'], ['users', 'Usuarios'],
        ['roles', 'Roles'], ['memberships', 'Membresías'], ['students', 'Alumnos'], ['teachers', 'Profesores'],
        ['disciplines', 'Disciplinas'], ['groups', 'Grupos'], ['class_sessions', 'Clases y asistencias'],
        ['evaluations', 'Evaluaciones'], ['payment_plans', 'Planes de pago'], ['charges', 'Cargos'],
        ['payments', 'Pagos'], ['events', 'Eventos'],
        ['notifications', 'Notificaciones']
    ];
    const permissionActions = [['read', 'Consultar'], ['create', 'Crear'], ['update', 'Editar'], ['delete', 'Baja']];
    const nameOf = user => [user.first_name, user.last_name, user.second_last_name].filter(Boolean).join(' ') || user.nick_name || user.id;
    const sameSet = (a, b) => a.length === b.length && a.every(value => b.includes(value));
    const asIds = value => Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string'))] : [];
    const config = {
        organizations: {
            noun: 'organización', fields: [
                { key: 'name', label: 'Nombre', required: true, max: 120, wide: true },
                { key: 'slug', label: 'Identificador único', required: true, max: 80, immutable: true, hint: 'Minúsculas, números y guiones.' },
                { key: 'legal_name', label: 'Razón social', max: 500 },
                { key: 'tax_id', label: 'RFC / identificación fiscal', max: 500 },
                { key: 'email', label: 'Correo electrónico', type: 'email', max: 254 },
                { key: 'phone', label: 'Teléfono', type: 'tel', max: 500 },
                { key: 'website', label: 'Sitio web', max: 500 },
                { key: 'logo', label: 'URL del logotipo', max: 500, wide: true },
                { key: 'description', label: 'Descripción', type: 'textarea', max: 4000, wide: true },
                { heading: 'Configuración regional' },
                { key: 'country', label: 'País (ISO)', max: 2, uppercase: true, pattern: '[A-Za-z]{2}', default: 'MX', nonEmpty: true },
                { key: 'currency', label: 'Moneda (ISO)', max: 3, uppercase: true, pattern: '[A-Za-z]{3}', default: 'MXN', nonEmpty: true },
                { key: 'timezone', label: 'Zona horaria', max: 80, default: 'America/Mexico_City', nonEmpty: true, wide: true }
            ]
        },
        sports_centers: {
            noun: 'centro deportivo', fields: [
                { key: 'name', label: 'Nombre', required: true, max: 120, wide: true },
                { key: 'email', label: 'Correo electrónico', type: 'email', max: 254 },
                { key: 'phone', label: 'Teléfono', type: 'tel', max: 500 },
                { key: 'image', label: 'URL de imagen', max: 500, wide: true },
                { key: 'description', label: 'Descripción', type: 'textarea', max: 4000, wide: true },
                ...addressFields,
                { heading: 'Ubicación (opcional)' },
                { key: 'location.latitude', label: 'Latitud', type: 'number', min: -90, upper: 90 },
                { key: 'location.longitude', label: 'Longitud', type: 'number', min: -180, upper: 180 }
            ]
        },
        users: {
            noun: 'usuario', fields: [
                { key: 'first_name', label: 'Nombre(s)', required: true, max: 120 },
                { key: 'last_name', label: 'Primer apellido', required: true, max: 120 },
                { key: 'second_last_name', label: 'Segundo apellido', max: 500 },
                { key: 'nick_name', label: 'Nombre de usuario / alias', max: 500 },
                { key: 'birth_date', label: 'Fecha de nacimiento', type: 'date' },
                { key: 'gender', label: 'Género', max: 500 },
                { key: 'curp', label: 'CURP', max: 500, uppercase: true },
                { key: 'phone', label: 'Teléfono', type: 'tel', max: 500 },
                { key: 'alternative_phone', label: 'Teléfono alternativo', type: 'tel', max: 500 },
                { key: 'image', label: 'URL de fotografía', max: 500, wide: true },
                ...addressFields,
                { heading: 'Acceso a la plataforma (opcional)', createOnly: true },
                { key: 'email', label: 'Correo de acceso', type: 'email', max: 254, createOnly: true },
                { key: 'password', label: 'Contraseña inicial', type: 'password', max: 72, createOnly: true,
                    hint: 'Deja en blanco si la persona todavía no tendrá acceso.' }
            ],
            accessFields: [
                { key: 'email', label: 'Correo de acceso', type: 'email', max: 254, lockExisting: true, wide: true },
                { key: 'password', label: 'Nueva contraseña', type: 'password', max: 72, wide: true,
                    hint: 'Déjala en blanco si no quieres cambiarla. Si nunca se asignó una contraseña, debes establecerla para habilitar el acceso.' },
                { key: 'has_access', label: 'Acceso a la plataforma', type: 'select', options: [['true','Habilitado'],['false','Deshabilitado']], boolean: true, fallback: 'false' },
                { key: 'state', label: 'Estado de la cuenta', type: 'select', options: [['active','Activo'],['inactive','Inactivo']], fallback: 'active' }
            ]
        },
        roles: {
            noun: 'rol', fields: [
                { key: 'name', label: 'Nombre del rol', required: true, max: 120, wide: true },
                { key: 'code', label: 'Código', required: true, max: 40, uppercase: true, immutable: true, pattern: '[A-Za-z][A-Za-z0-9_]*',
                    hint: 'Letras, números o guion bajo; ADMIN está reservado.' },
                { key: 'description', label: 'Descripción', type: 'textarea', max: 1000, wide: true },
                { heading: 'Permisos por módulo' },
                { key: 'permissions', type: 'permissions' }
            ]
        },
        memberships: { noun: 'membresía', fields: [] },
        students: { noun: 'alumno', fields: [
            { key: 'enrollment_number', label: 'Matrícula interna', max: 60, uppercase: true },
            { key: 'registration_date', label: 'Fecha de registro', type: 'date', immutable: true, hint: 'Si la dejas en blanco, se usará la fecha actual de la organización.' },
            { key: 'observations', label: 'Observaciones internas', type: 'textarea', max: 4000, wide: true },
            { key: 'medical_information', label: 'Información médica relevante (opcional)', type: 'textarea', max: 4000, wide: true,
                hint: 'Registra únicamente los datos necesarios para la seguridad del alumno. Consulta restringida al personal autorizado.' },
            { heading: 'Contacto de emergencia (opcional)' },
            { key: 'emergency_contact.name', label: 'Nombre', max: 200 },
            { key: 'emergency_contact.phone', label: 'Teléfono', type: 'tel', max: 60 },
            { key: 'emergency_contact.relationship', label: 'Parentesco o relación', max: 120, wide: true }
        ] },
        groups: { noun: 'grupo', fields: [
            { key: 'name', label: 'Nombre del grupo', required: true, max: 120, wide: true },
            { key: 'code', label: 'Código único', required: true, max: 40, uppercase: true, immutable: true, pattern: '[A-Za-z][A-Za-z0-9_]*', hint: 'Ej. TAEKWONDO_INFANTIL.' },
            { key: 'capacity', label: 'Cupo máximo', required: true, type: 'number', min: 1, upper: 10000, integer: true },
            { key: 'minimum_age', label: 'Edad mínima (años)', type: 'number', min: 0, upper: 120, integer: true },
            { key: 'maximum_age', label: 'Edad máxima (años)', type: 'number', min: 0, upper: 120, integer: true },
            { key: 'start_date', label: 'Fecha de inicio (opcional)', type: 'date' },
            { key: 'end_date', label: 'Fecha de fin (opcional)', type: 'date' },
            { key: 'description', label: 'Descripción', type: 'textarea', max: 4000, wide: true },
            { key: 'allow_enrollment', label: 'Inscripciones', type: 'select', options: [['true','Permitidas'],['false','Suspendidas']], boolean: true, default: 'true', fallback: 'true' },
            { key: 'is_public', label: 'Publicación', type: 'select', options: [['false','Privado'],['true','Preparado para publicación']], boolean: true, default: 'false', fallback: 'false' }
        ] },
        teachers: { noun: 'profesor', fields: [
            { key: 'employee_number', label: 'Número de profesor', max: 60, uppercase: true },
            { key: 'experience_years', label: 'Años de experiencia', type: 'number', min: 0, upper: 100, integer: true },
            { key: 'hire_date', label: 'Fecha de ingreso', type: 'date' },
            { key: 'biography', label: 'Biografía', type: 'textarea', max: 4000, wide: true },
            { key: 'certifications', label: 'Certificaciones', type: 'textarea', list: true, max: 12030, wide: true, hint: 'Una certificación por línea, máximo 30.' },
            { key: 'observations', label: 'Observaciones internas', type: 'textarea', max: 4000, wide: true },
            { heading: 'Contacto de emergencia (opcional)' },
            { key: 'emergency_contact.name', label: 'Nombre del contacto', max: 200 },
            { key: 'emergency_contact.phone', label: 'Teléfono del contacto', type: 'tel', max: 60 },
            { key: 'emergency_contact.relationship', label: 'Parentesco o relación', max: 120, wide: true }
        ] },
        disciplines: {
            noun: 'disciplina', fields: [
                { key: 'name', label: 'Nombre de la disciplina', required: true, max: 120, wide: true },
                { key: 'code', label: 'Código único', required: true, max: 40, uppercase: true, immutable: true, pattern: '[A-Za-z][A-Za-z0-9_]*',
                    hint: 'Ejemplo: TAEKWONDO. Letras, números y guion bajo.' },
                { key: 'color', label: 'Color (HEX)', max: 7, uppercase: true, pattern: '#[0-9A-Fa-f]{6}', placeholder: '#498DFF' },
                { key: 'image', label: 'URL de imagen', max: 500, wide: true },
                { key: 'description', label: 'Descripción', type: 'textarea', max: 4000, wide: true },
                { key: 'benefits', label: 'Beneficios', type: 'textarea', list: true, max: 12030, wide: true, hint: 'Un beneficio por línea, máximo 30.' },
                { key: 'requirements', label: 'Requisitos', type: 'textarea', list: true, max: 12030, wide: true, hint: 'Un requisito por línea, máximo 30.' },
                { key: 'is_public', label: 'Publicación', type: 'select', options: [['false','Privada'],['true','Preparada para publicación']],
                    boolean: true, default: 'false', fallback: 'false', wide: true, hint: 'El catálogo público se conectará en una etapa posterior.' },
                { heading: 'Niveles de la disciplina' },
                { key: 'levels', type: 'levels' }
            ]
        }
    };

    function allowed(resource, action, profile, row) {
        if (operations?.has(resource)) return operations.allowed(resource, action, profile, row);
        if (!Object.hasOwn(config, resource) || !profile?.organization?.id || !profile.user?.id) return false;
        const isSuper = profile.user.is_super_admin === true;
        const org = profile.organization;
        const permission = key => org.all_sports_centers === true && Array.isArray(org.permissions) && org.permissions.includes(key);
        if (resource === 'organizations') {
            if (action === 'create') return isSuper;
            if (action === 'edit') return isSuper || (row?.id === org.id && permission('organizations.update'));
            if (action === 'deactivate') return isSuper && row?.state === 'active' && row.id !== org.id;
            if (action === 'activate') return isSuper && row?.state === 'inactive';
        }
        if (resource === 'sports_centers') {
            if (row?.organization_id && row.organization_id !== org.id) return false;
            if (action === 'create') return permission('sports_centers.create');
            if (action === 'edit') return permission('sports_centers.update');
            if (action === 'deactivate') return row?.state === 'active' && permission('sports_centers.delete');
        }
        if (resource === 'students') {
            if (row?.organization_id && row.organization_id !== org.id) return false;
            if (action === 'create') return permission('students.create');
            if (action === 'edit') return permission('students.update');
            if (action === 'deactivate') return row?.state === 'active' && permission('students.delete');
            if (action === 'activate') return row?.state === 'inactive' && permission('students.update');
            if (action === 'enrollments') return permission('students.read');
            if (action === 'view') return permission('students.read') && !permission('students.update');
        }
        if (resource === 'groups') {
            if (row?.organization_id && row.organization_id !== org.id) return false;
            const scope = org.all_sports_centers === true || (Array.isArray(org.sports_center_ids) && org.sports_center_ids.includes(row?.sports_center_id));
            if (row && !scope) return false;
            if (action === 'create') return permission('groups.create');
            if (action === 'edit') return permission('groups.update');
            if (action === 'deactivate') return row?.state === 'active' && permission('groups.delete');
            if (action === 'activate') return row?.state === 'inactive' && permission('groups.update');
            if (action === 'view') return scope && Array.isArray(org.permissions) && org.permissions.includes('groups.read') && !permission('groups.update');
        }
        if (resource === 'teachers') {
            if (row?.organization_id && row.organization_id !== org.id) return false;
            if (action === 'create') return permission('teachers.create');
            if (action === 'edit') return permission('teachers.update');
            if (action === 'deactivate') return row?.state === 'active' && permission('teachers.delete');
            if (action === 'activate') return row?.state === 'inactive' && permission('teachers.update');
            if (action === 'view') return permission('teachers.read') && !permission('teachers.update');
        }
        if (resource === 'disciplines') {
            if (row?.organization_id && row.organization_id !== org.id) return false;
            const read = Array.isArray(org.permissions) && org.permissions.includes('disciplines.read');
            if (action === 'create') return permission('disciplines.create');
            if (action === 'edit') return permission('disciplines.update');
            if (action === 'deactivate') return row?.state === 'active' && permission('disciplines.delete');
            if (action === 'activate') return row?.state === 'inactive' && permission('disciplines.update');
            if (action === 'view') return read && !permission('disciplines.update');
        }
        if (resource === 'users') {
            if (action === 'create' || action === 'edit') return isSuper;
            if (action === 'access') return isSuper && row?.id !== profile.user.id && row?.is_super_admin !== true;
        }
        if (resource === 'roles' || resource === 'memberships') {
            if (org.all_sports_centers !== true || (row?.organization_id && row.organization_id !== org.id)) return false;
            if (resource === 'roles' && action === 'view') return permission('roles.read') && (!isSuper || row?.code === 'ADMIN');
            if (!isSuper || (resource === 'roles' && row?.code === 'ADMIN')) return false;
            if (action === 'create' || action === 'edit') return true;
            if (action === 'deactivate') return row?.state === 'active';
            if (action === 'activate') return row?.state === 'inactive';
        }
        return false;
    }

    function rowActions(resource, profile, row) {
        if (typeof row?.id !== 'string' || !/^[A-Za-z0-9_-]{1,150}$/.test(row.id)) return [];
        if (operations?.has(resource)) return operations.rowActions(resource, profile, row);
        return ['edit', 'access', 'view', 'enrollments', 'deactivate', 'activate'].filter(action => allowed(resource, action, profile, row));
    }

    function createManager({ api, getProfile, getOrganizationName, onSaved, onSessionChanged }) {
        const dialog = $('record-dialog');
        const form = $('record-form');
        const fields = $('dialog-fields');
        const submit = $('dialog-submit');
        let current = null;
        let busy = false;
        let unresolved = false;
        let controls = new Map();
        let original = new Map();
        let permissionInputs = new Map();
        let membership = null;
        let levelEditor = null;
        let teacherEditor = null;
        let groupEditor = null;
        let studentEditor = null;
        let enrollmentEditor = null;
        let operationEditor = null;

        function error(message = '') {
            $('dialog-error').textContent = message;
            $('dialog-error').hidden = !message;
        }

        const enhanced=new WeakSet();
        function searchSelects(){
            for(const select of fields.querySelectorAll('select')){
                if(select.options.length<12||enhanced.has(select)||select.disabled)continue;
                enhanced.add(select);
                const search=element('input','select-search');search.type='search';search.placeholder='Buscar opción…';search.setAttribute('aria-label','Buscar opciones de '+(select.labels?.[0]?.textContent||'la lista'));
                select.before(search);
                search.addEventListener('input',()=>{const term=search.value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();for(const option of select.options)option.hidden=!!option.value&&!option.selected&&!option.textContent.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(term);});
            }
        }
        function setBusy(value) {
            busy = value;
            fields.disabled = value || unresolved || current?.action === 'view';
            submit.disabled = value || unresolved;
            submit.hidden = current?.action === 'view' || (operations?.has(current?.resource) && !['deactivate','activate'].includes(current?.action) && !operationEditor?.canSave) || (current?.action === 'enrollments' && !enrollmentEditor?.canAdd);
            $('dialog-close').disabled = value;
            $('dialog-cancel').disabled = value;
            form.setAttribute('aria-busy', String(value));
            submit.textContent = value ? 'Procesando…' : current?.action === 'deactivate' ? 'Desactivar' : current?.action === 'activate' ? 'Reactivar' : current?.action === 'enrollments' ? 'Inscribir' : current?.action === 'participants' ? 'Registrar participante' : current?.action === 'read' ? 'Marcar leída' : 'Guardar';
            $('dialog-cancel').textContent = ['view','enrollments'].includes(current?.action) ? 'Cerrar' : 'Cancelar';
            if(!value&&!unresolved&&current?.action!=='view')searchSelects();
        }

        function close() {
            if (busy) return;
            if (dialog.open) dialog.close();
            form.reset();
            fields.replaceChildren();
            current = null;
            controls.clear();
            original.clear();
            permissionInputs.clear();
            membership = null;
            levelEditor = null;
            teacherEditor = null;
            groupEditor = null;
            studentEditor = null;
            enrollmentEditor = null;
            operationEditor = null;
            unresolved = false;
        }

        function valueAt(record, key) {
            return key.split('.').reduce((value, part) => value?.[part], record);
        }

        function renderField(field, row, creating) {
            if (field.createOnly && !creating) return;
            if (field.type === 'permissions') { renderPermissions(row, creating); return; }
            if (field.type === 'levels') { renderLevels(row); return; }
            if (field.heading) {
                fields.append(element('h3', 'dialog-group-title', field.heading));
                return;
            }
            const wrap = element('div', 'dialog-field' + (field.wide ? ' full' : ''));
            const id = 'record-' + field.key.replaceAll('.', '-');
            const label = element('label', '', field.label + (field.required && !(field.immutable && !creating) ? ' *' : ''));
            label.htmlFor = id;
            const input = element(field.type === 'textarea' ? 'textarea' : field.type === 'select' ? 'select' : 'input');
            input.id = id;
            input.name = field.key;
            if (field.type === 'select') {
                for (const [value, label] of field.options) {
                    const option = element('option', '', label);
                    option.value = value;
                    input.append(option);
                }
            } else if (field.type !== 'textarea') input.type = field.type || 'text';
            else input.rows = 3;
            if (field.type === 'password') input.autocomplete = 'new-password';
            input.maxLength = field.max || 4000;
            if (field.placeholder) input.placeholder = field.placeholder;
            if (field.type === 'number') {
                input.min = field.min;
                input.max = field.upper;
                input.step = field.integer ? '1' : 'any';
            }
            input.readOnly = (!!field.immutable && !creating) || (!!field.lockExisting && !!valueAt(row, field.key));
            input.required = !input.readOnly && (!!field.required || (creating && !!field.nonEmpty));
            if (field.key === 'slug' && creating) input.pattern = '[a-z0-9]+(-[a-z0-9]+)*';
            if (field.pattern) input.pattern = field.pattern;
            if (field.key === 'slug' || field.uppercase) {
                input.autocapitalize = 'none';
                input.spellcheck = false;
            }
            const value = field.type === 'password' ? '' : creating ? (field.default ?? '') : (valueAt(row, field.key) ?? field.fallback ?? '');
            input.value = field.list && Array.isArray(value) ? value.join('\n') : String(value);
            original.set(field.key, input.value);
            controls.set(field.key, { field, input });
            wrap.append(label, input);
            if (input.readOnly) wrap.append(element('small', '', 'No se puede modificar después del registro.'));
            else if (field.hint) wrap.append(element('small', '', field.hint));
            fields.append(wrap);
        }

        function renderLevels(row) {
            const wrap = element('div', 'dialog-field full level-editor');
            const originalRows = row?.levels ?? [];
            const readonly = current.action === 'view';
            const validId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,150}$/.test(id);
            const validExisting = Array.isArray(originalRows) && originalRows.length <= 60 &&
                originalRows.every(level => validId(level?.id) && typeof level.name === 'string' && level.name.trim() && level.name.trim().length <= 120 &&
                    (level.description == null || (typeof level.description === 'string' && level.description.trim().length <= 1000)) &&
                    (!level.state || ['active','inactive'].includes(level.state)) &&
                    (level.color == null || /^#[0-9a-fA-F]{6}$/.test(level.color))) &&
                new Set(originalRows.map(level => level.id)).size === originalRows.length;
            if (!validExisting) {
                wrap.append(element('p', 'form-hint', 'Hay niveles guardados con un formato anterior. No se modificarán hasta revisar sus identificadores. Puedes editar los demás datos de la disciplina.'));
                fields.append(wrap);
                return;
            }

            const top = element('div', 'level-toolbar');
            const count = element('p', 'permission-count');
            count.setAttribute('role', 'status');
            const addButton = element('button', 'panel-button', '+ Agregar nivel');
            addButton.type = 'button';
            addButton.hidden = readonly;
            top.append(count, addButton);
            const list = element('div', 'level-list');
            const entries = [];

            function field(card, labelText, type, value, max, placeholder, options) {
                const fieldWrap = element('div', 'dialog-field' + (type === 'textarea' ? ' full' : ''));
                const label = element('label', '', labelText);
                const input = element(type === 'textarea' ? 'textarea' : type === 'select' ? 'select' : 'input');
                if (type === 'select') {
                    for (const [key, name] of options) {
                        const option = element('option', '', name);
                        option.value = key;
                        input.append(option);
                    }
                } else if (type === 'textarea') input.rows = 2;
                else input.type = type;
                if (max) input.maxLength = max;
                if (placeholder) input.placeholder = placeholder;
                input.value = String(value ?? '');
                input.setAttribute('aria-label', labelText);
                label.append(input);
                fieldWrap.append(label);
                card.append(fieldWrap);
                return input;
            }

            function renderList() {
                list.replaceChildren(...entries.map((entry, index) => {
                    entry.title.textContent = 'Nivel ' + (index + 1) + (entry.id ? '' : ' · nuevo');
                    entry.up.disabled = index === 0;
                    entry.down.disabled = index === entries.length - 1;
                    entry.up.setAttribute('aria-label', 'Subir nivel ' + (index + 1));
                    entry.down.setAttribute('aria-label', 'Bajar nivel ' + (index + 1));
                    return entry.card;
                }));
                count.textContent = entries.length + ' de 60 niveles';
                if (!entries.length) list.append(element('p', 'form-hint', 'Esta disciplina no tiene niveles. Puedes dejarla así.'));
                addButton.disabled = entries.length >= 60;
            }

            function addLevel(level = {}) {
                if (entries.length >= 60) return;
                const card = element('article', 'level-card');
                const heading = element('div', 'level-heading');
                const title = element('strong');
                const actions = element('div', 'level-actions');
                const up = element('button', 'row-button', '↑');
                const down = element('button', 'row-button', '↓');
                const remove = element('button', 'row-button danger', 'Quitar');
                for (const button of [up, down, remove]) button.type = 'button';
                actions.hidden = readonly;
                remove.hidden = !!level.id;
                actions.append(up, down, remove);
                heading.append(title, actions);
                const grid = element('div', 'level-grid');
                const name = field(grid, 'Nombre *', 'text', level.name, 120, 'Ej. Cinta blanca');
                name.required = true;
                const color = field(grid, 'Color (HEX)', 'text', level.color, 7, '#FFFFFF');
                color.pattern = '#[0-9A-Fa-f]{6}';
                const state = field(grid, 'Estado', 'select', level.state || 'active', null, null, [['active','Activo'],['inactive','Inactivo']]);
                const description = field(grid, 'Descripción', 'textarea', level.description, 1000, 'Opcional');
                const entry = { id: level.id, card, title, up, down, name, color, state, description };
                function move(direction) {
                    const from = entries.indexOf(entry);
                    const to = from + direction;
                    if (to < 0 || to >= entries.length) return;
                    [entries[from], entries[to]] = [entries[to], entries[from]];
                    renderList();
                }
                up.addEventListener('click', () => move(-1));
                down.addEventListener('click', () => move(1));
                remove.addEventListener('click', () => {
                    if (entry.id) return;
                    const index = entries.indexOf(entry);
                    if (index >= 0) entries.splice(index, 1);
                    renderList();
                });
                card.append(heading, grid);
                entries.push(entry);
                renderList();
            }

            function read() {
                return entries.map((entry, index) => {
                    const name = entry.name.value.trim();
                    const color = entry.color.value.trim().toUpperCase();
                    const description = entry.description.value.trim();
                    if (!name || name.length > 120) throw new Error('Indica un nombre válido para el nivel ' + (index + 1) + '.');
                    if (color && !/^#[A-F0-9]{6}$/.test(color)) throw new Error('El color del nivel ' + (index + 1) + ' debe ser hexadecimal.');
                    if (description.length > 1000) throw new Error('La descripción del nivel ' + (index + 1) + ' es demasiado larga.');
                    const result = { name, order: index + 1, color: color || null, description: description || null, state: entry.state.value };
                    if (entry.id) result.id = entry.id;
                    return result;
                });
            }
            for (const item of originalRows) addLevel(item);
            renderList();
            addButton.addEventListener('click', () => addLevel());
            wrap.append(element('p', 'form-hint', 'Ordena los niveles de menor a mayor avance. Los niveles ya guardados se pueden desactivar, pero no eliminar.'));
            wrap.append(top, list);
            fields.append(wrap);
            levelEditor = { read, original: JSON.stringify(read()) };
        }

        function renderPermissions(row, creating) {
            const selected = new Set(asIds(row?.permissions));
            const block = element('div', 'dialog-field full');
            const help = element('p', 'form-hint', 'Selecciona las acciones por módulo. Las operaciones reservadas al superadministrador siguen protegidas por la API.');
            const count = element('p', 'permission-count');
            count.setAttribute('role', 'status');
            const scroll = element('div', 'permission-scroll');
            const table = element('table', 'permission-table');
            const head = element('thead');
            const header = element('tr');
            header.append(element('th', '', 'Módulo'));
            for (const [, label] of permissionActions) header.append(element('th', '', label));
            head.append(header);
            const body = element('tbody');
            function updateCount() {
                count.textContent = [...permissionInputs.values()].filter(input => input.checked).length + ' permisos seleccionados';
            }
            for (const [module, label] of permissionModules) {
                const tr = element('tr');
                const title = element('th', '', label);
                title.scope = 'row';
                tr.append(title);
                for (const [action, actionLabel] of permissionActions) {
                    const key = module + '.' + action;
                    const td = element('td');
                    const check = element('input');
                    check.type = 'checkbox';
                    check.value = key;
                    check.checked = !creating && selected.has(key);
                    check.setAttribute('aria-label', actionLabel + ' ' + label);
                    check.addEventListener('change', updateCount);
                    permissionInputs.set(key, check);
                    td.append(check);
                    tr.append(td);
                }
                body.append(tr);
            }
            table.append(head, body);
            scroll.append(table);
            block.append(help, count, scroll);
            if ([...selected].some(key => !permissionInputs.has(key))) {
                block.append(element('small', '', 'Hay permisos antiguos que no aparecen en el catálogo; se conservan mientras no modifiques la selección.'));
            }
            fields.append(block);
            updateCount();
        }

        function referenceList(title, records, selected, makeLabel, note) {
            const wrap = element('div', 'dialog-field full');
            wrap.append(element('h3', 'dialog-group-title', title));
            if (note) wrap.append(element('small', '', note));
            const list = element('div', 'reference-list');
            const inputs = new Map();
            const seen = new Set();
            function add(id, label, unavailable = false) {
                if (seen.has(id)) return;
                seen.add(id);
                const option = element('label', 'reference-option' + (unavailable ? ' unavailable' : ''));
                const check = element('input');
                check.type = 'checkbox';
                check.value = id;
                check.checked = selected.includes(id);
                option.append(check, element('span', '', label));
                list.append(option);
                inputs.set(id, check);
            }
            for (const row of records) add(row.id, makeLabel(row));
            for (const id of selected) if (!seen.has(id)) add(id, id + ' — no disponible en la consulta; puedes quitarlo', true);
            if (!inputs.size) list.append(element('p', 'form-hint', 'No hay registros activos disponibles.'));
            wrap.append(list);
            fields.append(wrap);
            return { wrap, inputs };
        }

        function renderMembership(row, users, roles, centers, creating) {
            const task = current;
            const eligibleUsers = users.filter(user => user.state === 'active' && user.id !== task.userId && user.is_super_admin !== true);
            const roleRows = roles.filter(role => role.state === 'active' && (!role.organization_id || role.organization_id === task.orgId));
            const centerRows = centers.filter(center => center.state === 'active' && (!center.organization_id || center.organization_id === task.orgId));
            const userWrap = element('div', 'dialog-field full');
            const label = element('label', '', 'Usuario' + (creating ? ' *' : ''));
            label.htmlFor = 'membership-user';
            let userInput;
            if (creating) {
                userInput = element('select');
                userInput.id = 'membership-user';
                userInput.required = true;
                const placeholder = element('option', '', 'Selecciona un usuario activo');
                placeholder.value = '';
                userInput.append(placeholder);
                for (const user of eligibleUsers) {
                    const option = element('option', '', nameOf(user) + (user.email ? ' · ' + user.email : ' · ' + user.id));
                    option.value = user.id;
                    userInput.append(option);
                }
                userWrap.append(label, userInput);
                if (!eligibleUsers.length) userWrap.append(element('small', '', 'Primero registra un usuario activo desde Usuarios.'));
            } else {
                userInput = element('input');
                userInput.id = 'membership-user';
                userInput.type = 'text';
                userInput.readOnly = true;
                const person = users.find(user => user.id === row.user_id);
                userInput.value = person ? nameOf(person) + ' · ' + person.id : row.user_id || '';
                userWrap.append(label, userInput, element('small', '', 'El usuario de una membresía no puede modificarse.'));
            }
            fields.append(userWrap);
            const roleList = referenceList('Roles asignados *', roleRows, asIds(row?.role_ids),
                role => (role.name || role.id) + (role.code ? ' · ' + role.code : ''), 'Selecciona al menos un rol activo.');
            const scope = element('div', 'dialog-field full');
            scope.append(element('h3', 'dialog-group-title', 'Alcance de la membresía'));
            const fullOption = element('label', 'reference-option');
            const all = element('input');
            all.type = 'checkbox';
            all.id = 'membership-all-centers';
            all.checked = row?.all_sports_centers === true;
            fullOption.append(all, element('span', '', 'Acceso a todos los centros de esta organización'));
            scope.append(fullOption);
            fields.append(scope);
            const centerList = referenceList('Centros deportivos *', centerRows, asIds(row?.sports_center_ids),
                center => center.name || center.id, 'Selecciona al menos un centro si el acceso es limitado.');
            const toggleCenters = () => {
                centerList.wrap.hidden = all.checked;
                for (const input of centerList.inputs.values()) input.disabled = all.checked;
            };
            all.addEventListener('change', toggleCenters);
            toggleCenters();
            fields.append(element('p', 'form-hint full', 'Las listas muestran hasta 100 registros por consulta. Los roles y centros deben pertenecer a la organización activa.'));
            membership = { userInput, roleList, centerList, all };
        }

        function renderTeacher(row, options, creating) {
            const userWrap = element('div', 'dialog-field full');
            const label = element('label', '', 'Usuario' + (creating ? ' *' : ''));
            label.htmlFor = 'teacher-user';
            const userInput = element(creating ? 'select' : 'input');
            userInput.id = 'teacher-user';
            if (creating) {
                userInput.required = true;
                const placeholder = element('option', '', 'Selecciona un usuario');
                placeholder.value = '';
                userInput.append(placeholder);
                for (const user of options.users) {
                    const option = element('option', '', nameOf(user) + ' · ' + user.id);
                    option.value = user.id;
                    userInput.append(option);
                }
                userWrap.append(label, userInput, element('small', '', options.users.length
                    ? 'Usuarios con membresía activa que aún no tienen perfil de profesor.'
                    : 'No hay usuarios elegibles en la consulta. Registra un usuario y una membresía activa en esta organización.'));
            } else {
                userInput.type = 'text';
                userInput.readOnly = true;
                userInput.value = row.user ? nameOf(row.user) + ' · ' + row.user_id : row.user_id;
                userWrap.append(label, userInput, element('small', '', 'El usuario asociado no puede modificarse.'));
            }
            fields.append(userWrap);

            const selected = asIds(row?.specialties);
            const records = new Map(options.disciplines.map(item => [item.id, item]));
            for (const detail of row?.specialty_details || []) {
                if (selected.includes(detail.id) && !records.has(detail.id)) records.set(detail.id, detail);
            }
            const specialtiesList = referenceList('Especialidades', [...records.values()], selected,
                item => (item.name || item.id) + (item.code ? ' · ' + item.code : '') + (item.state === 'inactive' ? ' (inactiva)' : ''),
                current.action === 'view' ? 'Disciplinas vinculadas al profesor.' : 'Selecciona hasta 20 disciplinas. Si cambias la selección, conserva únicamente disciplinas activas.');
            for (const field of config.teachers.fields) renderField(field, row, creating);
            if (current.action !== 'view') fields.append(element('p', 'form-hint full', 'Opciones de hasta 100 registros por consulta. El perfil deportivo no concede acceso ni cambia los roles del usuario.'));
            teacherEditor = { userInput, specialtiesList };
        }

        function renderStudent(row, options, creating) {
            const readonly = current.action === 'view';
            const wrap = element('div', 'dialog-field full');
            const label = element('label', '', 'Usuario' + (creating ? ' *' : ''));
            label.htmlFor = 'student-user';
            const userInput = element(creating ? 'select' : 'input');
            userInput.id = 'student-user';
            if (creating) {
                userInput.required = true;
                const placeholder = element('option', '', 'Selecciona un usuario');
                placeholder.value = '';
                userInput.append(placeholder);
                for (const user of options.users) {
                    const option = element('option', '', nameOf(user) + ' · ' + user.id);
                    option.value = user.id;
                    userInput.append(option);
                }
                wrap.append(label, userInput, element('small', '', options.users.length
                    ? 'Usuarios con membresía activa que todavía no tienen perfil de alumno.'
                    : 'Primero registra un usuario y asígnale una membresía activa.'));
            } else {
                userInput.type = 'text';
                userInput.readOnly = true;
                userInput.value = row.user ? nameOf(row.user) + ' · ' + row.user_id : row.user_id;
                wrap.append(label, userInput, element('small', '', 'El usuario asociado no se puede modificar.'));
            }
            fields.append(wrap);
            for (const field of config.students.fields) renderField(field, row, creating);
            fields.append(element('h3', 'dialog-group-title', 'Madres, padres o tutores'));
            const block = element('div', 'dialog-field full level-editor');
            const toolbar = element('div', 'level-toolbar');
            const count = element('p', 'permission-count');
            count.setAttribute('role', 'status');
            const add = element('button', 'panel-button', '+ Agregar tutor');
            add.type = 'button';
            add.hidden = readonly;
            toolbar.append(count, add);
            const list = element('div', 'level-list'), entries = [];
            function redraw() {
                list.replaceChildren(...entries.map((entry, i) => {
                    entry.title.textContent = 'Tutor ' + (i + 1);
                    entry.remove.setAttribute('aria-label', 'Quitar tutor ' + (i + 1));
                    return entry.card;
                }));
                if (!entries.length) list.append(element('p', 'form-hint', 'No hay tutores registrados.'));
                count.textContent = entries.length + ' de 5 tutores';
                add.disabled = entries.length >= 5;
            }
            function appendGuardian(value = {}) {
                if (entries.length >= 5) return;
                const card = element('article', 'level-card');
                const heading = element('div', 'level-heading');
                const title = element('strong');
                const remove = element('button', 'row-button danger', 'Quitar');
                remove.type = 'button';
                remove.hidden = readonly;
                heading.append(title, remove);
                const grid = element('div', 'guardian-grid');
                function field(labelText, key, type, max, required) {
                    const item = element('div', 'dialog-field');
                    const label = element('label', '', labelText + (required ? ' *' : ''));
                    const input = element('input');
                    input.type = type; input.maxLength = max;
                    input.required = required && !readonly;
                    input.value = value[key] ?? '';
                    label.append(input); item.append(label); grid.append(item);
                    return input;
                }
                const name = field('Nombre', 'name', 'text', 200, true);
                const relationship = field('Parentesco', 'relationship', 'text', 120, true);
                const phone = field('Teléfono', 'phone', 'tel', 60, true);
                const email = field('Correo', 'email', 'email', 254, false);
                const entry = { card, title, remove, name, relationship, phone, email };
                remove.addEventListener('click', () => {
                    const i = entries.indexOf(entry);
                    if (i >= 0) entries.splice(i, 1);
                    redraw();
                });
                card.append(heading, grid);
                entries.push(entry);
                redraw();
            }
            const initial = Array.isArray(row?.guardians) ? row.guardians : [];
            for (const value of initial) appendGuardian(value);
            redraw();
            add.addEventListener('click', () => appendGuardian());
            block.append(element('small', '', 'Para inscribir a menores normalmente se requiere al menos un tutor.'), toolbar, list);
            fields.append(block);
            function read() {
                return entries.map(entry => {
                    const result = { name: entry.name.value.trim(), relationship: entry.relationship.value.trim(), phone: entry.phone.value.trim(), email: entry.email.value.trim().toLowerCase() || null };
                    if (!result.name || !result.relationship || !result.phone) throw new Error('Completa nombre, parentesco y teléfono de cada tutor.');
                    return result;
                });
            }
            studentEditor = { userInput, read, original: JSON.stringify(initial.map(item => ({
                name: item.name ?? '', relationship: item.relationship ?? '', phone: item.phone ?? '', email: item.email || null
            }))) };
        }

        function renderEnrollments(row, options, editable) {
            const history = element('div', 'dialog-field full level-editor');
            const enrollments = Array.isArray(row.enrollments) ? row.enrollments : [];
            const details = new Map((row.enrollment_details || []).map(item => [item.id, item]));
            history.append(element('h3', 'dialog-group-title', 'Historial de inscripciones'));
            const count = element('p', 'permission-count', enrollments.filter(item => item.state === 'active').length + ' activas · ' + enrollments.length + ' registradas');
            history.append(count);
            const list = element('div', 'level-list');
            if (!enrollments.length) list.append(element('p', 'form-hint', 'Este alumno todavía no tiene inscripciones.'));
            for (const item of [...enrollments].reverse()) {
                const detail = details.get(item.id);
                const card = element('article', 'level-card');
                const heading = element('div', 'level-heading');
                heading.append(element('strong', '', detail?.group_name || item.group_id));
                const action = element('div', 'level-actions');
                action.append(element('span', 'status-label ' + (item.state === 'active' ? 'active' : 'inactive'), item.state === 'active' ? 'Activa' : 'Inactiva'));
                if (editable && item.state === 'active') {
                    const button = element('button', 'row-button danger', 'Dar de baja');
                    button.type = 'button';
                    button.setAttribute('aria-label', 'Dar de baja inscripción ' + (detail?.group_name || item.group_id));
                    button.addEventListener('click', () => withdrawEnrollment(item));
                    action.append(button);
                }
                heading.append(action);
                card.append(heading,
                    element('p', 'form-hint', (detail?.discipline_name || item.discipline_id || 'Disciplina') + (detail?.level_name ? ' · ' + detail.level_name : '')),
                    element('p', 'form-hint', 'Alta: ' + (item.start_date || '—') + (item.end_date ? ' · Baja: ' + item.end_date : '')));
                list.append(card);
            }
            history.append(list);
            fields.append(history);
            const groups = editable && row.state === 'active' ? options.groups : [];
            const canAdd = groups.length > 0;
            if (editable && row.state === 'active') {
                fields.append(element('h3', 'dialog-group-title', 'Nueva inscripción'));
                if (!canAdd) fields.append(element('p', 'form-hint full', 'No hay grupos elegibles con cupo en la consulta. Revisa la membresía, los centros y las inscripciones disponibles.'));
            }
            if (!canAdd) {
                enrollmentEditor = { canAdd: false };
                return;
            }
            const groupWrap = element('div', 'dialog-field full');
            const groupLabel = element('label', '', 'Grupo *');
            groupLabel.htmlFor = 'student-group';
            const groupInput = element('select');
            groupInput.id = 'student-group';
            groupInput.required = true;
            const placeholder = element('option', '', 'Selecciona un grupo');
            placeholder.value = '';
            groupInput.append(placeholder);
            for (const group of groups) {
                const option = element('option', '', (group.name || group.id) + ' · ' + group.center_name + ' · ' +
                    group.enrolled_count + '/' + group.capacity + ' ocupados');
                option.value = group.id;
                groupInput.append(option);
            }
            groupInput.value = '';
            const hint = element('small', '', 'La disponibilidad se confirma al guardar.');
            groupWrap.append(groupLabel, groupInput, hint);
            const levelWrap = element('div', 'dialog-field full');
            const levelLabel = element('label', '', 'Nivel');
            levelLabel.htmlFor = 'student-level';
            const levelInput = element('select');
            levelInput.id = 'student-level';
            levelWrap.append(levelLabel, levelInput);
            function updateLevels() {
                const group = groups.find(item => item.id === groupInput.value);
                levelInput.replaceChildren();
                const option = element('option', '', group?.level_required ? 'Selecciona un nivel' : 'Sin nivel asignado');
                option.value = '';
                levelInput.append(option);
                for (const level of group?.levels || []) {
                    const item = element('option', '', level.name || level.id);
                    item.value = level.id;
                    levelInput.append(item);
                }
                levelInput.value = '';
                levelInput.required = group?.level_required === true;
                levelLabel.textContent = levelInput.required ? 'Nivel *' : 'Nivel (opcional)';
                const age = group && (group.minimum_age != null || group.maximum_age != null)
                    ? ' · Edad permitida: ' + (group.minimum_age ?? 'sin mínimo') + '–' + (group.maximum_age ?? 'sin máximo') : '';
                hint.textContent = group ? group.discipline_name + age : 'La disponibilidad se confirma al guardar.';
            }
            groupInput.addEventListener('change', updateLevels);
            updateLevels();
            fields.append(groupWrap, levelWrap, element('p', 'form-hint full', 'La inscripción reserva un lugar desde el alta. No genera cargos ni cambia el acceso a la plataforma.'));
            enrollmentEditor = {
                canAdd,
                read() {
                    const group = groups.find(item => item.id === groupInput.value);
                    if (!group) throw new Error('Selecciona un grupo.');
                    if (group.level_required && !levelInput.value) throw new Error('Selecciona un nivel.');
                    return { group_id: group.id, level_id: levelInput.value || null };
                }
            };
        }

        async function withdrawEnrollment(item) {
            if (busy || unresolved || current?.action !== 'enrollments' || !allowed('students', 'edit', getProfile(), current.row)) return;
            if (!window.confirm('¿Dar de baja esta inscripción? Se liberará el cupo y se conservará el historial.')) return;
            const task = current;
            error();
            setBusy(true);
            let written = false;
            try {
                const latest = await api.me();
                if (latest?.user?.id !== task.userId || latest?.organization?.id !== task.orgId ||
                    !allowed('students', 'edit', latest, task.row)) {
                    setBusy(false); close(); onSessionChanged('Tu organización o permisos cambiaron.'); return;
                }
                await api.withdrawEnrollment(task.row.id, item.id);
                written = true;
                setBusy(false); close();
                await onSaved('Inscripción desactivada. El cupo se liberó correctamente.');
            } catch (err) {
                if (written) { onSessionChanged('La baja se guardó, pero no pudimos actualizar el panel.'); return; }
                if (err.status === 401 || err.status === 403) {
                    setBusy(false); close(); onSessionChanged(err.message || 'El acceso cambió.'); return;
                }
                if (!err.status || err.status >= 500) {
                    unresolved = true;
                    error('No se pudo confirmar el resultado. Cierra y actualiza la lista antes de volver a intentar.');
                } else error(err.message || 'No se pudo dar de baja la inscripción.');
            } finally { setBusy(false); }
        }

        function renderGroup(row, options, creating) {
            const readonly = current.action === 'view';
            for (const field of config.groups.fields) renderField(field, row, creating);

            fields.append(element('h3', 'dialog-group-title', 'Centro, disciplina y profesores'));
            function referenceSelect(id, title, records, savedId, savedRecord) {
                const wrap = element('div', 'dialog-field');
                const label = element('label', '', title + ' *');
                label.htmlFor = id;
                const input = element(creating ? 'select' : 'input');
                input.id = id;
                if (creating) {
                    input.required = true;
                    const placeholder = element('option', '', 'Selecciona…');
                    placeholder.value = '';
                    input.append(placeholder);
                    for (const record of records) {
                        const option = element('option', '', record.name || record.id);
                        option.value = record.id;
                        input.append(option);
                    }
                    input.value = '';
                } else {
                    input.type = 'text';
                    input.readOnly = true;
                    input.value = savedRecord ? (savedRecord.name || savedId) : savedId || '';
                }
                wrap.append(label, input);
                if (!creating) wrap.append(element('small', '', 'No se puede modificar después del registro.'));
                fields.append(wrap);
                return input;
            }
            const centerInput = referenceSelect('group-center', 'Centro deportivo', options.centers, row?.sports_center_id, row?.center);
            const disciplineInput = referenceSelect('group-discipline', 'Disciplina', options.disciplines, row?.discipline_id, row?.discipline);
            const referenceHolder = element('div', 'dialog-field full');
            fields.append(referenceHolder);
            let teacherList, levelList;
            const selected = list => list ? [...list.inputs].filter(([, input]) => input.checked).map(([id]) => id) : [];
            const teacherLabel = item => (item.user ? nameOf(item.user) : item.id) +
                (item.state === 'inactive' ? ' (inactivo)' : '') + (item.unavailable ? ' (no disponible)' : '');

            function refreshReferences(teacherIds, levelIds) {
                referenceHolder.replaceChildren();
                const centerId = creating ? centerInput.value : row.sports_center_id;
                const disciplineId = creating ? disciplineInput.value : row.discipline_id;
                const availableTeachers = options.teachers.filter(item => Array.isArray(item.sports_center_ids) && item.sports_center_ids.includes(centerId));
                const teachers = new Map(availableTeachers.map(item => [item.id, item]));
                for (const detail of row?.teacher_details || []) {
                    if (teacherIds.includes(detail.id) && !teachers.has(detail.id)) teachers.set(detail.id, { ...detail, unavailable: !readonly });
                }
                teacherList = referenceList('Profesores *', [...teachers.values()], teacherIds, teacherLabel,
                    readonly ? '' : 'Selecciona al menos un profesor con membresía activa en este centro.');
                referenceHolder.append(teacherList.wrap);
                const discipline = options.disciplines.find(item => item.id === disciplineId) || row?.discipline;
                const levels = (discipline?.levels || []).filter(level => level.state === 'active' || levelIds.includes(level.id));
                levelList = referenceList('Niveles permitidos', levels, levelIds,
                    level => (level.name || level.id) + (level.state === 'inactive' ? ' (inactivo)' : ''),
                    'Si no seleccionas niveles, el grupo admite cualquier nivel de la disciplina.');
                referenceHolder.append(levelList.wrap);
            }
            refreshReferences(asIds(row?.teacher_ids), asIds(row?.level_ids));
            if (creating) {
                centerInput.addEventListener('change', () => refreshReferences([], selected(levelList)));
                disciplineInput.addEventListener('change', () => refreshReferences(selected(teacherList), []));
            }

            // Cada clase semanal tiene día ISO (lunes=1), hora de inicio y fin.
            fields.append(element('h3', 'dialog-group-title', 'Horario semanal'));
            const scheduleWrap = element('div', 'dialog-field full level-editor');
            const toolbar = element('div', 'level-toolbar');
            const count = element('p', 'permission-count');
            count.setAttribute('role', 'status');
            const add = element('button', 'panel-button', '+ Agregar horario');
            add.type = 'button';
            add.hidden = readonly;
            toolbar.append(count, add);
            const list = element('div', 'level-list');
            const entries = [];
            const days = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
            function redraw() {
                list.replaceChildren(...entries.map((entry, index) => {
                    entry.title.textContent = 'Horario ' + (index + 1);
                    entry.remove.disabled = entries.length <= 1;
                    entry.remove.setAttribute('aria-label', 'Quitar horario ' + (index + 1));
                    return entry.card;
                }));
                count.textContent = entries.length + ' de 35 horarios';
                add.disabled = entries.length >= 35;
            }
            function addSchedule(value = {}) {
                if (entries.length >= 35) return;
                const card = element('article', 'level-card');
                const heading = element('div', 'level-heading');
                const title = element('strong');
                const remove = element('button', 'row-button danger', 'Quitar');
                remove.type = 'button';
                remove.hidden = readonly;
                heading.append(title, remove);
                const grid = element('div', 'level-grid schedule-grid');
                function inputFor(labelText, input) {
                    const wrap = element('div', 'dialog-field');
                    const label = element('label', '', labelText);
                    label.append(input);
                    input.required = !readonly;
                    wrap.append(label);
                    grid.append(wrap);
                    return input;
                }
                const day = element('select');
                for (let i = 0; i < days.length; i++) {
                    const option = element('option', '', days[i]);
                    option.value = String(i + 1);
                    day.append(option);
                }
                day.value = String(value.day_of_week ?? 1);
                inputFor('Día', day);
                const start = element('input'), end = element('input');
                start.type = end.type = 'time';
                start.step = end.step = '60';
                start.value = value.start_time || '';
                end.value = value.end_time || '';
                inputFor('Hora de inicio', start);
                inputFor('Hora de fin', end);
                const entry = { card, title, remove, day, start, end };
                remove.addEventListener('click', () => {
                    if (entries.length <= 1) return;
                    const index = entries.indexOf(entry);
                    if (index >= 0) entries.splice(index, 1);
                    redraw();
                });
                card.append(heading, grid);
                entries.push(entry);
                redraw();
            }

            function sortSchedules(items) {
                return [...items].sort((a,b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time));
            }
            function readSchedules() {
                const time = /^([01]\d|2[0-3]):[0-5]\d$/;
                if (!entries.length) throw new Error('Agrega al menos un horario.');
                const schedules = sortSchedules(entries.map(entry => {
                    const day_of_week = Number(entry.day.value);
                    const start_time = entry.start.value, end_time = entry.end.value;
                    if (!Number.isInteger(day_of_week) || day_of_week < 1 || day_of_week > 7 || !time.test(start_time) || !time.test(end_time) || start_time >= end_time) {
                        throw new Error('Cada horario debe tener día y horas válidas; la hora de fin debe ser posterior a la de inicio.');
                    }
                    return { day_of_week, start_time, end_time };
                }));
                for (let i = 1; i < schedules.length; i++) {
                    if (schedules[i-1].day_of_week === schedules[i].day_of_week && schedules[i-1].end_time > schedules[i].start_time) {
                        throw new Error('Los horarios del mismo grupo no deben traslaparse.');
                    }
                }
                return schedules;
            }
            const originalSchedules = Array.isArray(row?.schedules) ? row.schedules : [];
            for (const value of originalSchedules) addSchedule(value);
            if (!entries.length && !readonly) addSchedule();
            redraw();
            if (!entries.length) list.append(element('p', 'form-hint', 'No hay horarios registrados.'));
            add.addEventListener('click', () => addSchedule());
            scheduleWrap.append(element('small', '', 'Horas locales del centro; no se admiten clases que atraviesen la medianoche.'), toolbar, list);
            fields.append(scheduleWrap);
            if (!readonly) fields.append(element('p', 'form-hint full', 'Las opciones muestran hasta 100 registros por consulta. La publicación e inscripción en línea se conectarán más adelante.'));
            groupEditor = {
                read() {
                    const result = {};
                    if (creating) {
                        if (!centerInput.value || !disciplineInput.value) throw new Error('Selecciona un centro y una disciplina.');
                        result.sports_center_id = centerInput.value;
                        result.discipline_id = disciplineInput.value;
                    }
                    const teachers = selected(teacherList), levels = selected(levelList);
                    if (!teachers.length || teachers.length > 20) throw new Error('Selecciona entre 1 y 20 profesores.');
                    if (levels.length > 60) throw new Error('Selecciona hasta 60 niveles.');
                    if (creating || !sameSet(teachers, asIds(row?.teacher_ids))) result.teacher_ids = teachers;
                    if (creating || !sameSet(levels, asIds(row?.level_ids))) result.level_ids = levels;
                    const schedules = readSchedules();
                    const old = originalSchedules.map(({day_of_week,start_time,end_time}) => ({day_of_week,start_time,end_time}));
                    if (creating || JSON.stringify(schedules) !== JSON.stringify(old)) result.schedules = schedules;
                    return result;
                }
            };
        }

        function membershipPayload() {
            if (!membership) throw new Error('No se pudieron cargar las opciones de membresía.');
            const creating = current.action === 'create';
            const row = current.row || {};
            const selected = inputs => [...inputs].filter(([, input]) => input.checked).map(([id]) => id);
            const role_ids = selected(membership.roleList.inputs);
            const all_sports_centers = membership.all.checked;
            const sports_center_ids = all_sports_centers ? [] : selected(membership.centerList.inputs);
            if (creating && !membership.userInput.value) throw new Error('Selecciona un usuario.');
            if (!role_ids.length || role_ids.length > 20) throw new Error('Selecciona entre 1 y 20 roles.');
            if ((!all_sports_centers && !sports_center_ids.length) || sports_center_ids.length > 100) throw new Error('Selecciona entre 1 y 100 centros, o activa el acceso a todos los centros.');
            if (!creating && current.action !== 'activate' && sameSet(role_ids, asIds(row.role_ids)) &&
                sameSet(sports_center_ids, asIds(row.sports_center_ids)) && all_sports_centers === (row.all_sports_centers === true)) {
                throw new Error('No hay cambios para guardar.');
            }
            const data = { role_ids, all_sports_centers, sports_center_ids };
            if (creating) data.user_id = membership.userInput.value;
            if (current.action === 'activate') data.state = 'active';
            return data;
        }

        function normalizeInput(field, value) {
            const v = field.type === 'password' ? value : value.trim();
            return field.uppercase ? v.toUpperCase() : v;
        }

        function payload() {
            const creating = current.action === 'create';
            if (current.resource === 'memberships') return membershipPayload();
            const data = {};
            const dirtyGroups = new Set();
            const groupValues = { address: {}, location: {}, emergency_contact: {} };
            for (const [key, { field, input }] of controls) {
                if (input.readOnly) continue;
                const value = normalizeInput(field, input.value);
                const old = normalizeInput(field, original.get(key) || '');
                const dirty = creating ? value !== '' : value !== old;
                if (field.required && !value) throw new Error(field.label + ' es obligatorio.');
                if (field.nonEmpty && dirty && !value) throw new Error(field.label + ' no puede quedar vacío.');
                if (key.includes('.')) {
                    const [group, part] = key.split('.');
                    if (dirty) dirtyGroups.add(group);
                    if (value !== '') groupValues[group][part] = value;
                    continue;
                }
                if (dirty) {
                    if (field.list) {
                        const items = [...new Set(value.split(/\r?\n/).map(item => item.trim()).filter(Boolean))];
                        if (items.length > 30 || items.some(item => item.length > 400)) throw new Error(field.label + ': máximo 30 elementos de hasta 400 caracteres.');
                        data[key] = items;
                    } else if (field.integer && value !== '') {
                        const number = Number(value);
                        if (!Number.isInteger(number) || number < field.min || number > field.upper) throw new Error(field.label + ': valor fuera de rango.');
                        data[key] = number;
                    } else data[key] = field.boolean ? value === 'true' : value === '' ? null : value;
                }
            }
            if (dirtyGroups.has('address')) data.address = Object.keys(groupValues.address).length ? groupValues.address : null;
            if (dirtyGroups.has('location')) {
                const { latitude, longitude } = groupValues.location;
                if (latitude === undefined && longitude === undefined) data.location = null;
                else {
                    if (latitude === undefined || longitude === undefined) throw new Error('Indica ambas coordenadas: latitud y longitud.');
                    const lat = Number(latitude), lon = Number(longitude);
                    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error('Las coordenadas no son válidas.');
                    data.location = { latitude: lat, longitude: lon };
                }
            }
            if (dirtyGroups.has('emergency_contact')) {
                const contact = groupValues.emergency_contact;
                if (Object.keys(contact).length && (!contact.name || !contact.phone)) throw new Error('Indica nombre y teléfono del contacto de emergencia.');
                data.emergency_contact = Object.keys(contact).length ? contact : null;
            }
            if (current.resource === 'teachers') {
                if (!teacherEditor) throw new Error('No se pudieron cargar las opciones de profesor.');
                const specialties = [...teacherEditor.specialtiesList.inputs].filter(([, input]) => input.checked).map(([id]) => id);
                if (specialties.length > 20) throw new Error('Selecciona hasta 20 especialidades.');
                if (creating || !sameSet(specialties, asIds(current.row?.specialties))) data.specialties = specialties;
                if (creating) {
                    if (!teacherEditor.userInput.value) throw new Error('Selecciona un usuario.');
                    data.user_id = teacherEditor.userInput.value;
                }
            }
            if (current.resource === 'students') {
                if (!studentEditor) throw new Error('No se pudieron cargar las opciones de alumno.');
                if (creating) {
                    if (!studentEditor.userInput.value) throw new Error('Selecciona un usuario.');
                    data.user_id = studentEditor.userInput.value;
                }
                const guardians = studentEditor.read();
                if (creating || JSON.stringify(guardians) !== studentEditor.original) data.guardians = guardians;
            }
            if (current.resource === 'groups') {
                if (!groupEditor) throw new Error('No se pudieron cargar las opciones de grupo.');
                Object.assign(data, groupEditor.read());
                const next = { ...current.row, ...data };
                if (next.minimum_age != null && next.maximum_age != null && next.minimum_age > next.maximum_age) throw new Error('La edad mínima no puede superar la máxima.');
                if (next.start_date && next.end_date && next.start_date > next.end_date) throw new Error('La fecha de inicio no puede ser posterior a la de fin.');
            }
            if (data.timezone) {
                try { new Intl.DateTimeFormat('es-MX', { timeZone: data.timezone }); }
                catch { throw new Error('Indica una zona horaria válida, como America/Mexico_City.'); }
            }
            if (current.resource === 'users' && creating && data.password && !data.email) throw new Error('Indica un correo para habilitar el acceso.');
            if (current.resource === 'users' && current.action === 'access') {
                const enable = controls.get('has_access').input.value === 'true';
                if (enable && !controls.get('email').input.value.trim()) throw new Error('El acceso requiere un correo electrónico.');
            }
            if (current.resource === 'roles') {
                if (creating && data.code === 'ADMIN') throw new Error('El código ADMIN está reservado.');
                const selected = [...permissionInputs].filter(([, input]) => input.checked).map(([key]) => key);
                if(!creating)for(const key of asIds(current.row?.permissions))if(/^(announcements|audits)\.(read|create|update|delete)$/.test(key))selected.push(key);
                const previous = asIds(current.row?.permissions).filter(key=>permissionInputs.has(key)||/^(announcements|audits)\.(read|create|update|delete)$/.test(key));
                if (creating || !sameSet(selected, previous)) data.permissions = selected;
            }
            if (current.resource === 'disciplines' && levelEditor) {
                const levels = levelEditor.read();
                if (creating || JSON.stringify(levels) !== levelEditor.original) data.levels = levels;
            }
            if (!Object.keys(data).length) throw new Error('No hay cambios para guardar.');
            return data;
        }

        async function open(resource, action, row = null) {
            if (busy || dialog.open) return;
            const profile = getProfile();
            if (!allowed(resource, action, profile, row)) return;
            if (action !== 'create' && !rowActions(resource, profile, row).includes(action)) return;
            current = { resource, action, row, userId: profile.user.id, orgId: profile.organization.id };
            controls.clear();
            original.clear();
            permissionInputs.clear();
            membership = null;
            levelEditor = null;
            teacherEditor = null;
            groupEditor = null;
            studentEditor = null;
            enrollmentEditor = null;
            operationEditor = null;
            unresolved = false;
            fields.replaceChildren();
            error();
            const { noun } = operations?.has(resource) ? operations.configs[resource] : config[resource];
            const labels = { create: 'Registrar', edit: 'Editar', deactivate: 'Desactivar', activate: 'Reactivar', access: 'Administrar acceso de', view: 'Consultar', enrollments: 'Inscripciones de', attendance: 'Asistencia de', participants: 'Participantes de', read: 'Leer' };
            $('dialog-title').textContent = labels[action] + ' ' + noun;
            const scoped = operations?.has(resource) || ['sports_centers', 'roles', 'memberships', 'disciplines', 'teachers', 'groups', 'students'].includes(resource);
            const subject = row && (operations?.has(resource) ? row.name || row.title || row.concept || row.group_name || row.receipt_number || row.id : resource === 'users' ? nameOf(row) : ['teachers','students'].includes(resource) && row.user ? nameOf(row.user) : row.name || row.user_id || row.id);
            $('dialog-description').textContent = operations?.has(resource) && subject ? subject + ' · ' + getOrganizationName() : action === 'enrollments' ? subject + ' · ' + getOrganizationName() : scoped ? 'Organización: ' + getOrganizationName() : subject || 'Datos de ' + noun;
            const confirming = action === 'deactivate' || (action === 'activate' && resource !== 'memberships');
            fields.hidden = confirming;
            $('dialog-confirm').hidden = !confirming;
            submit.classList.toggle('dialog-submit-danger', action === 'deactivate');
            if (confirming) {
                const name = subject || row.id;
                const consequences = {
                    sports_centers: 'El backend aún no dispone de una ruta para reactivar centros.',
                    organizations: 'Las cuentas ya no podrán seleccionar esta organización mientras esté inactiva.',
                    class_sessions: 'Se cancelará la clase si no tiene asistencias registradas.',
                    evaluations: 'El resultado se conservará en el historial.',
                    payment_plans: 'Los cargos existentes no cambiarán.',
                    charges: 'Solo se cancelará si no tiene pagos aplicados.',
                    payments: 'Se anulará el registro y se restablecerá el saldo del cargo. No se efectúa una devolución bancaria.',
                    events: 'Se cerrará el registro de participantes.',
                    notifications: 'El mensaje dejará de aparecer en la bandeja.',
                    students: 'Se cerrarán sus inscripciones activas y se liberarán los cupos. La cuenta y membresía se mantienen.',
                    groups: 'Se conservará el historial del grupo.',
                    teachers: 'No se desactivarán la cuenta, la membresía ni los roles del usuario.',
                    disciplines: 'Se marcará como inactiva; los niveles y su historial se conservan.',
                    roles: 'Sus permisos dejarán de aplicarse a las membresías mientras esté inactivo.',
                    memberships: 'El usuario dejará de tener acceso mediante esta membresía; su cuenta global se conserva.'
                };
                $('dialog-confirm').textContent = action === 'activate'
                    ? '¿Reactivar "' + name + '"? Volverá a estar disponible para las cuentas autorizadas.'
                    : '¿Desactivar "' + name + '"? El registro se conservará. ' + consequences[resource];
            } else if (operations?.has(resource)) {
                if (action === 'view' || action === 'read') operationEditor = operations.render({resource,action,row,options:{},fields,element,profile,runAction:runOperationAction});
                else fields.append(element('p','form-hint full','Cargando opciones…'));
            } else if (resource === 'students') {
                if (action === 'view' || action === 'edit') renderStudent(row, { users: [] }, false);
                else if (action === 'enrollments' && (!allowed(resource, 'edit', profile, row) || row.state !== 'active')) {
                    renderEnrollments(row, { groups: [] }, allowed(resource, 'edit', profile, row));
                } else fields.append(element('p', 'form-hint full', 'Cargando opciones de alumnos…'));
            } else if (resource === 'groups') {
                if (action === 'view') renderGroup(row, { centers: [], disciplines: [], teachers: [] }, false);
                else fields.append(element('p', 'form-hint full', 'Cargando centros, disciplinas y profesores…'));
            } else if (resource === 'teachers') {
                if (action === 'view') renderTeacher(row, { users: [], disciplines: [] }, false);
                else fields.append(element('p', 'form-hint full', 'Cargando usuarios y disciplinas…'));
            } else if (resource !== 'memberships') {
                if (action === 'access') fields.append(element('p', 'form-hint full', 'Los cambios de acceso cierran las sesiones existentes. Un correo ya registrado no puede sustituirse.'));
                if (action === 'view' && row.code === 'ADMIN') fields.append(element('p', 'form-hint full', 'El rol ADMIN del sistema está protegido y no puede editarse ni desactivarse.'));
                const formFields = action === 'access' ? config[resource].accessFields : config[resource].fields;
                for (const field of formFields) renderField(field, row, action === 'create');
            } else fields.append(element('p', 'form-hint full', 'Cargando usuarios, roles y centros deportivos…'));

            setBusy(false);
            dialog.showModal();
            if (confirming || action === 'view' || action === 'read') $('dialog-cancel').focus();
            else if (operations?.has(resource)) {
                setBusy(true);
                try {
                    const options=await operations.loadOptions(api,resource,action,row,profile);
                    const latest=await api.me();
                    if (latest?.user?.id!==current.userId || latest?.organization?.id!==current.orgId || !allowed(resource,action,latest,row)) {
                        setBusy(false);close();onSessionChanged('Tu organización o permisos cambiaron.');return;
                    }
                    fields.replaceChildren();
                    operationEditor=operations.render({resource,action,row,options,fields,element,profile:latest,runAction:runOperationAction});
                } catch(err) {
                    if(err.status===401||err.status===403){setBusy(false);close();onSessionChanged(err.message||'El acceso cambió.');return;}
                    fields.replaceChildren();unresolved=true;error(err.message||'No se pudieron cargar las opciones.');
                } finally {setBusy(false);}
            }
            else if (['memberships', 'teachers', 'groups'].includes(resource) ||
                (resource === 'students' && (action === 'create' || (action === 'enrollments' && !enrollmentEditor)))) {
                setBusy(true);
                try {
                    const values = resource === 'students' ? await api.studentOptions(action === 'enrollments' ? row.id : undefined) : resource === 'groups' ? await api.groupOptions() : resource === 'teachers' ? await api.teacherOptions() :
                        await Promise.all(['users','roles','sports_centers'].map(key => api.listRecords(key)));
                    const latest = await api.me();
                    if (latest?.user?.id !== current.userId || latest?.organization?.id !== current.orgId ||
                        !allowed(resource, action, latest, row)) {
                        setBusy(false);
                        close();
                        onSessionChanged('Tu organización o permisos cambiaron.');
                        return;
                    }
                    const valid = list => list.filter(item => typeof item?.id === 'string' && /^[A-Za-z0-9_-]{1,150}$/.test(item.id));
                    fields.replaceChildren();
                    if (resource === 'students') {
                        if (!Array.isArray(values?.users) || !Array.isArray(values?.groups)) throw new Error('La API devolvió opciones inesperadas.');
                        if (action === 'enrollments') renderEnrollments(row, { groups: valid(values.groups) }, allowed(resource, 'edit', latest, row));
                        else renderStudent(row, { users: valid(values.users) }, true);
                    } else if (resource === 'groups') {
                        if (!Array.isArray(values?.centers) || !Array.isArray(values?.disciplines) || !Array.isArray(values?.teachers)) throw new Error('La API devolvió opciones inesperadas.');
                        renderGroup(row, { centers: valid(values.centers), disciplines: valid(values.disciplines), teachers: valid(values.teachers) }, action === 'create');
                    } else if (resource === 'teachers') {
                        if (!Array.isArray(values?.users) || !Array.isArray(values?.disciplines)) throw new Error('La API devolvió opciones inesperadas.');
                        renderTeacher(row, { users: valid(values.users), disciplines: valid(values.disciplines) }, action === 'create');
                    } else {
                        if (!values.every(Array.isArray)) throw new Error('La API devolvió opciones inesperadas.');
                        renderMembership(row, ...values.map(valid), action === 'create');
                    }
                } catch (err) {
                    if (err.status === 401 || err.status === 403) {
                        setBusy(false);
                        close();
                        onSessionChanged(err.message || 'El acceso cambió.');
                        return;
                    }
                    fields.replaceChildren();
                    unresolved = true;
                    error('No se pudieron cargar las opciones. Cierra e intenta nuevamente.');
                } finally {
                    setBusy(false);
                }
            } else fields.querySelector('input:not([readonly])')?.focus();
        }

        async function runOperationAction(sub, method, extra, message) {
            if(busy||unresolved||!current||!operations?.has(current.resource)||!allowed(current.resource,'edit',getProfile(),current.row))return;
            if(!window.confirm(message))return;
            const task=current;error();setBusy(true);let written=false;
            try{
                const latest=await api.me();
                if(latest?.user?.id!==task.userId||latest?.organization?.id!==task.orgId||!allowed(task.resource,'edit',latest,task.row)){
                    setBusy(false);close();onSessionChanged('Tu organización o permisos cambiaron.');return;
                }
                await api.operationAction(task.resource,sub,method,task.row.id,undefined,extra);written=true;
                setBusy(false);close();await onSaved('Registro actualizado correctamente.');
            }catch(err){
                if(written){onSessionChanged('La operación se guardó; actualiza el panel.');return;}
                if(err.status===401||err.status===403){setBusy(false);close();onSessionChanged(err.message||'El acceso cambió.');return;}
                if(!err.status||err.status>=500){unresolved=true;error('No se pudo confirmar. Cierra y actualiza la lista.');}
                else error(err.message||'No se pudo guardar.');
            }finally{setBusy(false);}
        }

        async function save(event) {
            event.preventDefault();
            if (!current || busy || unresolved || current.action === 'view') return;
            const task = current;
            let data;
            error();
            try {
                if (operations?.has(task.resource)) {
                    if (!['deactivate','activate'].includes(task.action)) {
                        if (!operationEditor?.canSave) return;
                        data=operationEditor.read();
                    }
                } else if (task.action === 'enrollments') {
                    if (!enrollmentEditor?.canAdd) return;
                    data = enrollmentEditor.read();
                } else if (['create','edit','access'].includes(task.action) || (task.resource === 'memberships' && task.action === 'activate')) data = payload();
            } catch (err) {
                error(err.message);
                return;
            }
            setBusy(true);
            let written = false;
            try {
                const latest = await api.me();
                if (latest?.user?.id !== task.userId || latest?.organization?.id !== task.orgId ||
                    !allowed(task.resource, task.action, latest, task.row) ||
                    (task.action === 'enrollments' && !allowed('students', 'edit', latest, task.row))) {
                    setBusy(false);
                    close();
                    onSessionChanged('Tu organización o permisos cambiaron. Revisa los datos antes de guardar.');
                    return;
                }
                if (operations?.has(task.resource)) await operations.save(api,task,data);
                else if (task.action === 'enrollments') await api.enrollStudent(task.row.id, data);
                else if (task.action === 'create') await api.createRecord(task.resource, data);
                else if (task.action === 'edit') await api.updateRecord(task.resource, task.row.id, data);
                else if (task.action === 'access') await api.updateUserAccess(task.row.id, data);
                else if (task.action === 'activate') await api.updateRecord(task.resource, task.row.id, data || { state: 'active' });
                else await api.deactivateRecord(task.resource, task.row.id);
                written = true;
                setBusy(false);
                close();
                await onSaved(operations?.has(task.resource) ? 'Operación registrada correctamente.' : task.action === 'enrollments' ? 'Inscripción registrada correctamente.' : task.action === 'create' ? 'Registro creado correctamente.' : ['edit','access'].includes(task.action) ? 'Cambios guardados correctamente.' : task.action === 'activate' ? 'Registro reactivado correctamente.' : 'Registro desactivado correctamente.');
            } catch (err) {
                if (written) {
                    onSessionChanged('La operación se guardó, pero no pudimos actualizar el panel. Vuelve a consultar.');
                    return;
                }
                if (err.status === 401 || err.status === 403) {
                    setBusy(false);
                    close();
                    onSessionChanged(err.message || 'El acceso cambió.');
                    return;
                }
                // Una respuesta perdida no permite saber si la escritura se confirmó.
                if (!err.status || err.status >= 500) {
                    unresolved = true;
                    error('No se pudo confirmar el resultado. Cierra el formulario y actualiza la lista antes de volver a intentar.');
                } else error(err.message || 'No se pudo guardar.');
            } finally {
                setBusy(false);
            }
        }

        $('dialog-close').addEventListener('click', close);
        $('dialog-cancel').addEventListener('click', close);
        dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
        form.addEventListener('submit', save);
        return { open, close, isOpen: () => dialog.open, isBusy: () => busy };
    }

    window.NovaAdmin = { allowed, rowActions, createManager };
})();
