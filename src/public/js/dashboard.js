'use strict';

(function () {
    const api = window.NovaApi;
    const access = window.NovaPermissions;
    const admin = window.NovaAdmin;
    const operations = window.NovaOperations;
    const workspace=window.NovaWorkspace;
    const personal=window.NovaProfile;
    const savedFilters=new Map(), advancedFilters=new Map();
    const $ = id => document.getElementById(id);
    const text = (id, value) => { $(id).textContent = value; };
    const element = (tag, className, content) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (content !== undefined) node.textContent = content;
        return node;
    };

    const nameOf = user => [user.first_name, user.last_name, user.second_last_name].filter(Boolean).join(' ') || user.nick_name || user.id || 'Deportista';
    const initials = name => name.trim().split(/\s+/).slice(0, 2).map(part => [...part][0] || '').join('').toUpperCase();
    const stateColumn = { label: 'Estado', key: 'state' };

    // Módulos con rutas de consulta implementadas en SportBack.
    const modules = [
        { key: 'organizations', label: 'Organizaciones', icon: '◈', description: 'Consulta y administra las organizaciones.', full: true, global: true,
            columns: [{ label: 'Organización', key: 'name' }, { label: 'Identificador', key: 'slug' }, { label: 'Correo', key: 'email' }, stateColumn] },
        { key: 'sports_centers', label: 'Centros deportivos', icon: '⌂', description: 'Consulta y administra los centros deportivos a los que tienes acceso.',
            columns: [{ label: 'Centro deportivo', key: 'name' }, { label: 'Teléfono', key: 'phone' }, { label: 'Correo', key: 'email' }, stateColumn] },
        { key: 'users', label: 'Usuarios', icon: '♙', description: 'Consulta los usuarios y administra sus datos y acceso cuando tengas autorización.', full: true, global: true,
            columns: [{ label: 'Nombre', value: nameOf }, { label: 'Usuario', key: 'nick_name' },
                { label: 'Correo', key: 'email', superOnly: true },
                { label: 'Acceso', value: row => row.has_access === true ? 'Habilitado' : row.has_access === false ? 'Deshabilitado' : '—', superOnly: true },
                { label: 'ID', key: 'id' }, stateColumn] },
        { key: 'roles', label: 'Roles', icon: '⚿', description: 'Consulta y configura los roles y permisos de la organización.', full: true,
            columns: [{ label: 'Rol', key: 'name' }, { label: 'Código', key: 'code' }, { label: 'Permisos', value: row => Array.isArray(row.permissions) ? row.permissions.length : '—' }, stateColumn] },
        { key: 'memberships', label: 'Membresías', icon: '▤', description: 'Vincula usuarios, roles y centros deportivos de la organización.', full: true,
            columns: [{ label: 'Usuario', value: row => membershipNames.get(row.user_id) || row.user_id }, { label: 'Roles asignados', value: row => Array.isArray(row.role_ids) ? row.role_ids.length : '—' },
                { label: 'Alcance', value: row => row.all_sports_centers ? 'Todos los centros' : (Array.isArray(row.sports_center_ids) ? row.sports_center_ids.length + ' centros' : '—') }, stateColumn] },
        { key: 'disciplines', label: 'Disciplinas', icon: '◇', description: 'Administra las disciplinas deportivas, sus niveles y requisitos.',
            columns: [{ label: 'Disciplina', key: 'name' }, { label: 'Código', key: 'code' },
                { label: 'Niveles activos', value: row => Array.isArray(row.levels) ? row.levels.filter(level => level?.state !== 'inactive').length + ' de ' + row.levels.length : '0' },
                { label: 'Publicación', value: row => row.is_public === true ? 'Preparada' : 'Privada' }, stateColumn] },
        { key: 'teachers', label: 'Profesores', icon: '♙', description: 'Gestiona los perfiles deportivos y especialidades de los profesores de tu organización.', full: true,
            columns: [{ label: 'Profesor', value: row => row.user ? nameOf(row.user) : row.user_id },
                { label: 'Número', key: 'employee_number' },
                { label: 'Especialidades', value: row => {
                    const details = new Map((row.specialty_details || []).map(item => [item.id, item.name]));
                    return (Array.isArray(row.specialties) ? row.specialties : []).map(id => details.get(id) || id).join(', ');
                } },
                { label: 'Experiencia', value: row => Number.isInteger(row.experience_years) ? row.experience_years + ' años' : '—' },
                stateColumn] },
        { key: 'groups', label: 'Grupos', icon: '▦', description: 'Organiza las clases semanales por centro, disciplina y profesor.',
            columns: [{ label: 'Grupo', key: 'name' }, { label: 'Centro', value: row => row.center?.name || row.sports_center_id },
                { label: 'Disciplina', value: row => row.discipline?.name || row.discipline_id },
                { label: 'Profesores', value: row => {
                    const people = new Map((row.teacher_details || []).map(item => [item.id, item.user ? nameOf(item.user) : item.id]));
                    return (Array.isArray(row.teacher_ids) ? row.teacher_ids : []).map(id => people.get(id) || id).join(', ');
                } },
                { label: 'Horario', value: row => {
                    const days = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
                    const schedules = Array.isArray(row.schedules) ? row.schedules : [];
                    return schedules.map(item => (days[item.day_of_week - 1] || '—') + ' ' + item.start_time + '–' + item.end_time).join(', ');
                } },
                { label: 'Ocupación', value: row => (row.enrolled_count ?? 0) + ' / ' + (row.capacity ?? '—') }, stateColumn] },
        { key: 'students', label: 'Alumnos', icon: '♙', description: 'Administra los perfiles de los alumnos y sus inscripciones en grupos.', full: true,
            columns: [{ label: 'Alumno', value: row => row.user ? nameOf(row.user) : row.user_id },
                { label: 'Matrícula', key: 'enrollment_number' },
                { label: 'Inscripciones activas', value: row => (Array.isArray(row.enrollments) ? row.enrollments : []).filter(item => item.state === 'active').length },
                { label: 'Registro', key: 'registration_date' }, stateColumn] },
        { key:'class_sessions',label:'Clases y asistencias',icon:'▦',description:'Programa clases y registra la asistencia.',
            columns:[{label:'Grupo',key:'group_name'},{label:'Fecha',key:'date'},{label:'Horario',value:r=>r.start_time+'–'+r.end_time},
                {label:'Tema',key:'topic'},{label:'Presentes y retardos',value:r=>(r.attendance||[]).filter(a=>['present','late'].includes(a.status)).length+' / '+(r.attendance||[]).length},
                {label:'Situación',value:r=>operations.labelStatus(r.status)},stateColumn]},
        { key:'evaluations',label:'Evaluaciones',icon:'✓',description:'Registra el avance deportivo y resultados de los alumnos.',
            columns:[{label:'Alumno',key:'student_name'},{label:'Evaluación',key:'title'},{label:'Profesor',key:'teacher_name'},{label:'Fecha',key:'date'},
                {label:'Puntuación',value:r=>r.score==null?'—':r.score+' / '+r.maximum_score},{label:'Resultado',value:r=>operations.labelStatus(r.result)},stateColumn]},
        { key:'payment_plans',label:'Planes de pago',icon:'▤',description:'Configura importes, frecuencias y reglas de cobro.',full:true,
            columns:[{label:'Plan',key:'name'},{label:'Código',key:'code'},{label:'Importe',value:r=>operations.money(r.amount,r.currency)},
                {label:'Frecuencia',value:r=>r.frequency==='monthly'?'Mensual':'Pago único'},stateColumn]},
        { key:'charges',label:'Cobranza',icon:'＄',description:'Genera cargos por inscripción y consulta sus vencimientos y saldos.',full:true,
            columns:[{label:'Alumno',key:'user_name'},{label:'Concepto',key:'concept'},{label:'Vencimiento',key:'due_date'},
                {label:'Total',value:r=>operations.money(r.total,r.currency)},{label:'Pagado',value:r=>operations.money(r.paid_amount,r.currency)},
                {label:'Saldo',value:r=>operations.money(r.balance,r.currency)},{label:'Situación',value:r=>r.state==='active'&&Number(r.balance)>0&&r.due_date<new Date().toLocaleDateString('sv-SE')?'Vencido · '+r.overdue?(r.status==='partial'?'Vencido · parcial':'Vencido'):operations.labelStatus(r.status):r.overdue?(r.status==='partial'?'Vencido · parcial':'Vencido'):operations.labelStatus(r.status)},stateColumn]},
        { key:'events',label:'Eventos',icon:'◇',description:'Organiza competencias, seminarios y demás actividades.',full:true,
            columns:[{label:'Evento',key:'name'},{label:'Centro',key:'center_name'},{label:'Inicio',key:'start_date'},{label:'Fin',key:'end_date'},
                {label:'Ocupación',value:r=>(r.participants||[]).filter(p=>p.state==='active').length+' / '+r.capacity},{label:'Cuota',value:r=>operations.money(r.registration_fee,r.currency)},stateColumn]},
        { key:'notifications',label:'Notificaciones',icon:'✉',description:'Envía mensajes individuales dentro de Nova Sport.',full:true,
            columns:[{label:'Destinatario',key:'user_name'},{label:'Título',key:'title'},{label:'Prioridad',value:r=>r.priority==='high'?'Alta':'Normal'},
                {label:'Lectura',value:r=>r.is_read?'Leída':'Sin leer'},stateColumn]},
        { key:'my_notifications',label:'Mi bandeja',icon:'✉',description:'Consulta tus notificaciones personales.',personal:true,
            columns:[{label:'Mensaje',key:'title'},{label:'Prioridad',value:r=>r.priority==='high'?'Alta':'Normal'},
                {label:'Enviada',value:r=>typeof r.sent_date==='string'?r.sent_date.slice(0,10):'—'},{label:'Lectura',value:r=>r.is_read?'Leída':'Sin leer'}]}
    ];
    const monthFields = {class_sessions:'date',evaluations:'date',charges:'due_date',payments:'payment_date',events:'start_date'};

    let profile = null;
    let organizations = [];
    let available = [];
    let active = null;
    let rows = [];
    let membershipNames = new Map();
    let sequence = 0;
    let closing = false;
    let loaded = false;

    function canRead(module, current = profile) {
        if (!current?.organization?.id) return false;
        if(module.personal)return !!current.user?.id;
        if(module.key==='charges')return current.organization.is_student===true||current.organization.permissions?.includes('charges.read');
        // Usuarios y organizaciones son globales únicamente para superadmin.
        if (module.global && current.user?.is_super_admin === true) return true;
        const context = current.organization;
        return (!module.full || access.full(current)) && access.has(current,module.key + '.read');
    }

    const canMetrics=(p=profile)=>access.has(p,'metrics.read');
    function filterKey(module=active){return profile&&module?[profile.user.id,profile.organization.id,module.key].join(':'):null;}
    function rememberFilters(){const k=filterKey();if(k)savedFilters.set(k,{search:$('records-search').value,status:$('status-filter').value,month:$('month-filter').value});}
    function restoreFilters(module){const f=savedFilters.get(filterKey(module));if(f){$('records-search').value=f.search;$('status-filter').value=f.status;$('month-filter').value=f.month;}}
    function hideWorkspace(){$('profile-view').replaceChildren();for(const id of ['overview-view','metrics-view','student-view','profile-view','group-charge-view'])$(id).hidden=true;workspace.closeActivity();}
    function currentOrganization() {
        return organizations.find(org => org.id === profile.organization.id)?.name || profile.organization.id;
    }

    function setError(message = '') {
        text('panel-error', message);
        $('panel-error').hidden = !message;
    }

    function setNotice(message = '') {
        text('panel-notice', message);
        $('panel-notice').hidden = !message;
    }

    function setLoading(heading, detail, retry = false) {
        hideWorkspace();
        $('records-view').hidden = true;
        $('panel-loading').hidden = false;
        text('loading-heading', heading);
        text('loading-detail', detail);
        $('panel-spinner').hidden = retry;
        $('retry-panel').hidden = !retry;
    }

    function resetRecords() {
        $('new-record').hidden = true;
        $('group-charge-button').hidden=true;
        $('advanced-filters').hidden=true;$('advanced-filters').replaceChildren();
        active = null;
        rows = [];
        membershipNames.clear();
        $('table-body').replaceChildren();
        $('table-head').replaceChildren();
        $('records-table').hidden = true;
        $('records-footer').hidden = true;
        text('records-count', '');
        text('records-status', '');
        $('records-search').value = '';
        $('status-filter').value = '';
        $('month-filter').value = '';
        $('month-filter-wrap').hidden = true;
    }

    function makeIcon(icon) {
        const node = element('span', 'nav-icon', icon);
        node.setAttribute('aria-hidden', 'true');
        return node;
    }

    function makeNav(key, label, icon, selected) {
        const link = element('a');
        link.href = '#' + key;
        link.append(makeIcon(icon), element('span', '', label));
        if (selected) link.setAttribute('aria-current', 'page');
        link.addEventListener('click', closeMenu);
        return link;
    }

    function renderNav(key) {
        const nav = $('panel-nav');
        nav.replaceChildren(makeNav('inicio', 'Inicio', '⌂', key === 'inicio'));
        const sections=[
            ['Gestión deportiva','◇',['disciplines','teachers','groups','students']],
            ['Actividades','▦',['class_sessions','evaluations','events']],
            ['Finanzas','＄',['payment_plans','charges']],
            ['Administración','◈',['organizations','sports_centers','users','roles','memberships','notifications','metrics']]
        ];
        for(const [label,icon,keys] of sections){
            const items=keys.map(id=>id==='metrics'&&canMetrics()?{key:'metrics',label:'Métricas',icon:'▥'}:available.find(item=>item.key===id)).filter(Boolean);
            if(!items.length)continue;
            if(items.length===1&&!['Gestión deportiva','Administración'].includes(label)){nav.append(makeNav(items[0].key,items[0].label,items[0].icon,key===items[0].key));continue;}
            const group=element('details','panel-nav-group');
            const summary=element('summary',items.some(item=>item.key===key)?'nav-current':'');
            summary.append(makeIcon(icon),element('span','',label),element('span','nav-chevron','⌄'));
            const menu=element('div','panel-nav-menu');
            for(const item of items)menu.append(makeNav(item.key,item.label,item.icon,key===item.key));
            group.append(summary,menu);nav.append(group);
            group.addEventListener('toggle',()=>{if(group.open)for(const other of nav.querySelectorAll('details[open]'))if(other!==group)other.open=false;});
        }
        text('mobile-section', key==='mi-perfil'?'Mi perfil':key==='metrics'?'Métricas':key==='inicio'?'Inicio':available.find(item=>item.key===key)?.label||'');
        $('panel-nav-wrap').hidden = false;
    }

    function closeMenu() {
        $('panel-nav').classList.remove('open');
        for(const item of $('panel-nav').querySelectorAll('details[open]'))item.open=false;
        $('panel-menu-toggle').setAttribute('aria-expanded', 'false');
    }

    function renderHeader() {
        const name = nameOf(profile.user);
        const org = currentOrganization();
        text('header-org', org);
        text('header-user', name);
        text('header-initials', initials(name));
        text('header-role', access.roleLabel(profile));
        $('panel-account').hidden = false;
    }

    function updateBell(token){
        $('notification-count').hidden=true;
        $('notification-bell').setAttribute('aria-label','Notificaciones');
        api.unread().then(data=>{
            if(token!==sequence||!profile)return;
            const count=Number(data.count)||0;
            text('notification-count',count>99?'99+':count);
            $('notification-count').hidden=count===0;
            $('notification-bell').setAttribute('aria-label',count+' notificaciones sin leer');
        }).catch(()=>{});
    }
    async function openContext(resource,action,ref){
        if(closing||manager.isBusy()||manager.isOpen())return;
        const token=sequence,user=profile.user.id,org=profile.organization.id;
        try{
            const row=typeof ref==='string'?await api.getRecord(resource,ref):ref;
            const latest=await api.me();
            if(token!==sequence)return;
            if(latest?.user?.id!==user||latest?.organization?.id!==org||!admin.allowed(resource,action,latest,row)){
                await load();setError('Tu organización o permisos cambiaron, o la acción no está autorizada.');return;
            }
            profile=latest;await manager.open(resource,action,row);
        }catch(err){if(token===sequence)setError(err.message||'No se pudo consultar el registro.');}
    }

    function readValue(column, row) {
        const value = column.value ? column.value(row) : row[column.key];
        if (column.key === 'state') return value === 'active' ? 'Activo' : value === 'inactive' ? 'Inactivo' : 'Sin estado';
        return value == null || value === '' ? '—' : String(value);
    }

    function normalize(value) {
        return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    }

    function actionsFor(row) {
        const actions=admin.rowActions(active.key,profile,row).filter(a=>!(active.key==='class_sessions'&&a==='view'));
        if(active.key==='charges'&&(row.user_id===profile.user.id||access.has(profile,'payments.read')))actions.unshift('history');
        if(active.key==='students'&&actions.includes('view')){actions.splice(actions.indexOf('view'),1,'expediente');}
        if(active.key==='charges'&&row.state==='active'&&['pending','partial'].includes(row.status)&&Number(row.balance)>0&&admin.allowed('payments','create',profile,row))actions.unshift('abono');
        return actions;
    }

    function isCurrentOrganization(row) {
        return active.key === 'organizations' && profile.user.is_super_admin === true &&
            row.id === profile.organization.id && row.state === 'active';
    }

    function hasActions() {
        return rows.some(row => actionsFor(row).length || isCurrentOrganization(row));
    }

    function actionCell(row) {
        const td = element('td');
        const box = element('div', 'row-actions');
        const labels = { history:'Historial', expediente:'Expediente', abono:'Registrar abono', edit: 'Editar', access: 'Acceso', view: operations?.has(active.key) ? 'Consultar' : active.key === 'disciplines' ? 'Ver niveles' : ['teachers','students'].includes(active.key) ? 'Ver perfil' : active.key === 'groups' ? 'Ver grupo' : 'Ver permisos', enrollments: 'Inscripciones', attendance:'Asistencia', participants:'Participantes', read:'Marcar leída', deactivate: active.key==='payments'?'Anular': ['charges','events','class_sessions','notifications'].includes(active.key)?'Cancelar':'Desactivar', activate: 'Reactivar' };
        for (const action of actionsFor(row)) {
            const button = element('button', 'row-button' + (action === 'deactivate' ? ' danger' : ''), labels[action]);
            button.type = 'button';
            button.setAttribute('aria-label', labels[action] + ' ' + (active.key === 'users' ? nameOf(row) : ['teachers','students'].includes(active.key) && row.user ? nameOf(row.user) : row.name || row.title || row.concept || row.group_name || row.receipt_number || row.user_id || row.id));
            button.addEventListener('click', () => {
                if(action==='history')window.NovaFinance.history(row,profile,()=>load());
                else if(action==='expediente')window.location.hash='expediente/'+row.id;
                else if(action==='abono')openContext('payments','create',{charge_id:row.id,organization_id:profile.organization.id});
                else manager.open(active.key,action,row);
            });
            box.append(button);
        }
        if (isCurrentOrganization(row)) {
            const hint = element('span', 'row-current', 'Cambia de organización para desactivarla');
            hint.title = 'Cambia de organización antes de desactivarla.';
            box.append(hint);
        }
        td.append(box);
        return td;
    }

    function visibleColumns(module) {
        return module.columns.filter(col => !col.superOnly || profile.user.is_super_admin === true);
    }

    function renderRows() {
        if (!active) return;
        const term = normalize($('records-search').value);
        const status = $('status-filter').value;
        const month = $('month-filter').value;
        const monthField = monthFields[active.key];
        const filtered = rows.filter(row => {
            if (status && row.state !== status) return false;
            if (month && monthField) {
                const value = String(row[monthField] || '');
                if (active.key === 'events') {
                    if (value.slice(0,7) > month || String(row.end_date || value).slice(0,7) < month) return false;
                } else if (!value.startsWith(month)) return false;
            }
            return !term || visibleColumns(active).some(col => normalize(readValue(col, row)).includes(term));
        });
        const body = $('table-body');
        const withActions = hasActions();
        body.replaceChildren();
        for (const row of filtered) {
            const tr = element('tr');
            for (const col of visibleColumns(active)) {
                const td = element('td');
                const value = readValue(col, row);
                if (col.key === 'state') {
                    const state = row.state === 'active' ? 'active' : row.state === 'inactive' ? 'inactive' : '';
                    td.append(element('span', 'status-label ' + state, value));
                } else if(active.key==='class_sessions'&&col.key==='group_name'){
                    const link=element('button','panel-text-button',value);link.type='button';link.addEventListener('click',()=>openContext('class_sessions','view',row));td.append(link);
                } else td.textContent = value;
                tr.append(td);
            }
            if (withActions) tr.append(actionCell(row));
            body.append(tr);
        }
        text('records-count', filtered.length + ' de ' + rows.length + ' registros recibidos');
        $('records-table').hidden = filtered.length === 0;
        $('records-footer').hidden = false;
        text('records-status', filtered.length ? '' : rows.length ? 'No hay coincidencias con los filtros.' : 'No hay registros disponibles.');
    }

    function renderAdvanced(module, options, selected) {
        const root=$('advanced-filters');root.hidden=false;root.replaceChildren();
        const k=filterKey(module),state={...selected},groups=options.groups||[];
        const match=(g,ignore)=> (ignore==='sports_center_id'||!state.sports_center_id||g.sports_center_id===state.sports_center_id)&&
            (ignore==='discipline_id'||!state.discipline_id||g.discipline_id===state.discipline_id)&&
            (ignore==='teacher_id'||!state.teacher_id||(g.teacher_ids||[]).includes(state.teacher_id));
        function change(key,value){
            state[key]=value;
            if(['sports_center_id','discipline_id','teacher_id'].includes(key)){state.group_id='';state.student_id='';state.payment_plan_id='';}
            if(key==='group_id'){state.student_id='';state.payment_plan_id='';}
            advancedFilters.set(k,state);load();
        }
        function selector(key,label,values){
            if(!values.length&&!state[key])return;
            const wrap=element('label','workspace-select',label),input=element('select');
            input.setAttribute('aria-label',label);const empty=element('option','','Todos');empty.value='';input.append(empty);
            for(const row of values){const o=element('option','',row.name);o.value=row.id;input.append(o);}
            input.value=state[key]||'';input.addEventListener('change',()=>change(key,input.value));wrap.append(input);root.append(wrap);
        }
        selector('sports_center_id','Centro deportivo',(options.centers||[]));
        selector('discipline_id','Disciplina',(options.disciplines||[]).filter(d=>groups.some(g=>g.discipline_id===d.id&&match(g,'discipline_id'))));
        if(module.key==='class_sessions')selector('teacher_id','Profesor',options.teachers||[]);
        selector('group_id','Grupo',groups.filter(g=>match(g)));
        if(module.key==='charges'){
            const scopedGroups=new Set(groups.filter(g=>match(g)&&(!state.group_id||g.id===state.group_id)).map(g=>g.id));
            if(profile.organization.permissions?.includes('charges.read')&&(options.students||[]).length>1)selector('student_id','Alumno',(options.students||[]).filter(v=>!state.group_id&&!state.discipline_id&&!state.sports_center_id||(v.group_ids||[]).some(id=>scopedGroups.has(id))));
            selector('payment_plan_id','Plan de pago',(options.plans||[]).filter(v=>!state.group_id&&!state.discipline_id&&!state.sports_center_id||(v.group_ids||[]).some(id=>scopedGroups.has(id))));
            const label=element('label','workspace-select','Periodo de mensualidad'),input=element('input');input.type='month';input.value=state.period||'';input.addEventListener('change',()=>change('period',input.value));label.append(input);root.append(label);
        }
        const statuses=module.key==='charges'?[['pending','Pendiente'],['partial','Parcial'],['paid','Liquidado'],['overdue','Vencido'],['cancelled','Cancelado']]:[['scheduled','Programada'],['completed','Finalizada'],['cancelled','Cancelada']];
        selector('status','Situación',statuses.map(([id,name])=>({id,name})));
        const clear=element('button','panel-text-button','Limpiar filtros');clear.type='button';clear.addEventListener('click',()=>{advancedFilters.delete(k);$('status-filter').value='';$('month-filter').value='';$('records-search').value='';load();});root.append(clear);
    }

    async function showRecords(module, token) {
        active = module;
        restoreFilters(module);
        $('panel-loading').hidden = true;
        $('overview-view').hidden = true;
        $('records-view').hidden = false;
        $('status-filter').closest('.select-box').hidden=module.personal===true;
        $('month-filter-wrap').hidden=!monthFields[module.key];
        text('records-heading', module.label);
        text('records-crumb', module.label);
        text('records-description', profile.user.is_super_admin === true && module.global
            ? module.description + ' Alcance global de superadministrador.' : module.description);
        text('records-status', 'Consultando registros…');
        $('refresh-records').disabled = true;
        $('records-search').disabled = true;
        $('status-filter').disabled = true;
        $('month-filter').disabled = true;
        const beforeOrg = profile.organization.id;
        const beforeUser = profile.user.id;
        try {
            const advanced=['class_sessions','charges'].includes(module.key);
            const f=advanced?(advancedFilters.get(filterKey(module))||{}):{};
            const [data,filterOptions]=await Promise.all([api.listRecords(module.key,advanced?{...f,month:$('month-filter').value,state:$('status-filter').value}:{}),advanced?api.recordFilters(module.key):Promise.resolve(null)]);
            if (token !== sequence) return;
            let people = [];
            const userModule = modules.find(item => item.key === 'users');
            if (module.key === 'memberships' && canRead(userModule)) {
                try {
                    const result = await api.listRecords('users');
                    if (Array.isArray(result)) people = result;
                } catch { /* Si el directorio no está disponible, se conserva el ID. */ }
            }
            if (token !== sequence) return;
            // Antes de presentar datos, comprueba que la sesión y el contexto
            // siguen siendo los mismos (por ejemplo, si hubo un cambio en otra pestaña).
            const latest = await api.me();
            if (token !== sequence) return;
            if (!latest?.organization?.id) {
                window.location.replace('/access.html');
                return;
            }
            if (latest.user?.id !== beforeUser || latest.organization.id !== beforeOrg ||
                !canRead(module, latest) || (latest.organization.all_sports_centers !== profile.organization.all_sports_centers) ||
                JSON.stringify(latest.organization.sports_center_ids || []) !== JSON.stringify(profile.organization.sports_center_ids || []) ||
                JSON.stringify(latest.organization.permissions || []) !== JSON.stringify(profile.organization.permissions || [])) {
                setLoading('Tu acceso cambió', 'Actualiza el panel para consultar el contexto vigente.', true);
                return;
            }
            if (!Array.isArray(data)) throw new Error('La API devolvió un formato de consulta inesperado.');
            profile = latest;
            available = modules.filter(item => canRead(item));
            renderHeader();
            renderNav(module.key);
            rows = data.filter(row => row && typeof row === 'object');
            if(filterOptions)renderAdvanced(module,filterOptions,f);
            if (module.key === 'memberships' && canRead(userModule)) {
                membershipNames = new Map(people.filter(user => typeof user?.id === 'string').map(user => [user.id, nameOf(user) + ' · ' + user.id]));
            }
            const headers = visibleColumns(module).map(col => {
                const th = element('th', '', col.label);
                th.scope = 'col';
                return th;
            });
            if (hasActions()) {
                const th = element('th', '', 'Acciones');
                th.scope = 'col';
                headers.push(th);
            }
            $('table-head').replaceChildren(...headers);
            const canCreate = admin.allowed(module.key, 'create', profile);
            $('new-record').hidden = !canCreate;
            $('group-charge-button').hidden=!(module.key==='charges'&&canCreate);
            const createLabels = {
                organizations: '+ Nueva organización', sports_centers: '+ Nuevo centro', users: '+ Nuevo usuario',
                roles: '+ Nuevo rol', memberships: '+ Nueva membresía', disciplines: '+ Nueva disciplina', teachers: '+ Nuevo profesor', groups: '+ Nuevo grupo', students: '+ Nuevo alumno', class_sessions:'+ Nueva clase', evaluations:'+ Nueva evaluación', payment_plans:'+ Nuevo plan', charges:'+ Cargo individual', payments:'+ Registrar pago', events:'+ Nuevo evento', notifications:'+ Enviar notificación'
            };
            $('new-record').textContent = createLabels[module.key] || '+ Nuevo registro';
            renderRows();
            loaded = true;
        } catch (error) {
            if (token !== sequence) return;
            if (error.status === 401) { window.location.replace('/access.html'); return; }
            text('records-status', error.status === 403 ? 'No tienes autorización para esta consulta. Actualiza el panel para verificar tus permisos.' : error.message || 'No se pudo completar la consulta.');
        } finally {
            if (token === sequence) {
                $('refresh-records').disabled = false;
                $('records-search').disabled = !loaded;
                $('status-filter').disabled = !loaded;
                $('month-filter').disabled = !loaded;
            }
        }
    }

    async function load() {
        if (closing || manager.isBusy()) return;
        if (manager.isOpen()) manager.close();
        const token = ++sequence;
        loaded = false;
        rememberFilters();
        closeMenu();
        resetRecords();
        setError();
        setNotice();
        // Oculta el contexto anterior durante la validación.
        $('panel-account').hidden = true;
        $('panel-nav-wrap').hidden = true;
        setLoading('Comprobando sesión', 'Conectando con Nova Sport…');
        if (!api) {
            setLoading('Configuración no disponible', 'Ejecuta el proyecto desde Express.', true);
            return;
        }
        try {
            const next = await api.me();
            if (token !== sequence) return;
            if (!next?.user?.id || !next.organization?.id) {
                window.location.replace('/access.html');
                return;
            }
            const list = await api.organizations();
            if (token !== sequence) return;
            if (!Array.isArray(list)) throw new Error('No se pudo comprobar la lista de organizaciones.');
            profile = next;
            organizations = list.filter(org => typeof org?.id === 'string');
            available = modules.filter(item => canRead(item));
            const requested=window.location.hash.slice(1)||'inicio';
            const module=available.find(item=>item.key===requested);
            const dossierMatch=/^expediente\/([A-Za-z0-9_-]{1,150})$/.exec(requested);
            const dossier=dossierMatch&&available.some(item=>item.key==='students');
            const metrics=requested==='metrics'&&canMetrics();
            const mine=requested==='mi-perfil';
            const batch=requested==='cobranza-grupo'&&admin.allowed('charges','create',profile)&&canRead(modules.find(m=>m.key==='charges'));
            const key=module?.key||(batch?'charges':mine?'mi-perfil':dossier?'students':metrics?'metrics':'inicio');
            if(!module&&!dossier&&!metrics&&!mine&&!batch&&requested!=='inicio')window.history.replaceState(null,'','#inicio');
            renderHeader();renderNav(key);
            if(mine)$('profile-link').setAttribute('aria-current','page');else $('profile-link').removeAttribute('aria-current');
            updateBell(token);
            if(module)await showRecords(module,token);
            else{
                $('panel-loading').hidden=true;$('records-view').hidden=true;
                const id=batch?'group-charge-view':mine?'profile-view':dossier?'student-view':metrics?'metrics-view':'overview-view';$(id).hidden=false;
                const live=()=>token===sequence&&!closing;
                if(batch)await window.NovaFinance.batch($(id),profile,live);
                else if(mine)personal.render($(id),profile,currentOrganization(),live,updated=>{
                    if(!live())return;
                    profile={...profile,user:{...profile.user,...updated}};
                    renderHeader();
                });
                else if(dossier)await workspace.student($(id),profile,live,dossierMatch[1],openContext);
                else if(metrics)await workspace.metrics($(id),profile,live);
                else await workspace.calendar($(id),profile,live,openContext);
            }
        } catch (error) {
            if (token !== sequence) return;
            if (error.status === 401) { window.location.replace('/access.html'); return; }
            setLoading('No pudimos comprobar tu sesión', error.message || 'Vuelve a intentar.', true);
        }
    }

    const manager = admin.createManager({
        api,
        getProfile: () => profile,
        getOrganizationName: currentOrganization,
        onSaved: async message => {
            await load();
            setNotice(message);
        },
        onSessionChanged: async message => {
            await load();
            setError(message);
        }
    });

    $('group-charge-button').addEventListener('click',()=>{location.hash='cobranza-grupo';});
    $('new-record').addEventListener('click', () => {
        if (loaded && active) manager.open(active.key, 'create');
    });

    $('panel-menu-toggle').addEventListener('click', () => {
        const open = $('panel-menu-toggle').getAttribute('aria-expanded') === 'true';
        if (open) closeMenu();
        else {
            $('panel-nav').classList.add('open');
            $('panel-menu-toggle').setAttribute('aria-expanded', 'true');
        }
    });

    $('retry-panel').addEventListener('click', load);
    $('refresh-records').addEventListener('click', load);
    $('records-search').addEventListener('input', renderRows);
    $('status-filter').addEventListener('change',()=>['class_sessions','charges'].includes(active?.key)?load():renderRows());
    $('month-filter').addEventListener('change',()=>['class_sessions','charges'].includes(active?.key)?load():renderRows());
    $('panel-logout').addEventListener('click', async () => {
        if (closing || manager.isBusy()) return;
        if (manager.isOpen()) manager.close();
        closing = true;
        savedFilters.clear();advancedFilters.clear();workspace.clear();
        ++sequence;
        resetRecords();
        $('panel-logout').disabled = true;
        $('panel-nav-wrap').hidden = true;
        setLoading('Cerrando sesión', '');
        try {
            await api.logout();
            window.location.replace('/access.html');
        } catch (error) {
            if (error.status === 401) window.location.replace('/access.html');
            else {
                closing = false;
                $('panel-logout').disabled = false;
                setLoading('No se pudo cerrar la sesión', 'Vuelve a intentar o comprueba tu conexión.', true);
                setError(error.message || 'No se pudo cerrar la sesión.');
            }
        }
    });

    document.querySelector('.skip-link').addEventListener('click', event => {
        event.preventDefault();
        $('panel-main').focus();
    });
    document.addEventListener('click',event=>{if(!$('panel-nav-wrap').contains(event.target))closeMenu();});
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') closeMenu();
    });
    window.addEventListener('hashchange', load);
    window.addEventListener('pageshow', event => { if (event.persisted) load(); });
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && $('profile-view').hidden && $('group-charge-view').hidden && !manager.isOpen() && !$('activity-dialog').open) load();
    });
    load();
})();
