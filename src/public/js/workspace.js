'use strict';
(function(){
    const el=(tag,cls='',value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=String(value);return n;};
    const $=id=>document.getElementById(id);
    const api=window.NovaApi,ops=window.NovaOperations;
    const cache=new Map();
    const monthNow=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');};
    const monthLabel=month=>new Intl.DateTimeFormat('es-MX',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z'));
    const dayLabel=date=>new Intl.DateTimeFormat('es-MX',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
    const move=(m,step)=>{const [y,n]=m.split('-').map(Number);return new Date(Date.UTC(y,n-1+step,1)).toISOString().slice(0,7);};
    const key=(profile,view)=>[profile.user.id,profile.organization.id,view].join(':');
    function state(profile,view){const k=key(profile,['calendar','metrics'].includes(view)?'activity-context':view);if(!cache.has(k))cache.set(k,{month:monthNow(),sports_center_id:'',discipline_id:'',group_id:''});return cache.get(k);}
    function clear(){cache.clear();closeActivity();}
    const button=(label,fn,cls='panel-button')=>{const b=el('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
    function heading(title,crumb='Inicio'){
        const h=el('div','panel-page-heading');const left=el('div');left.append(el('p','path-label','Mi espacio / '+crumb),el('h1','',title));h.append(left);return h;
    }
    function contextSame(a,b){return a?.user?.id===b?.user?.id&&a?.organization?.id===b?.organization?.id&&a.organization.all_sports_centers===b.organization.all_sports_centers&&
        JSON.stringify(a.organization.permissions||[])===JSON.stringify(b.organization.permissions||[])&&JSON.stringify(a.organization.sports_center_ids||[])===JSON.stringify(b.organization.sports_center_ids||[]);}
    async function verify(profile,live){if(!live())return false;const latest=await api.me();if(!live())return false;if(!contextSame(profile,latest))throw new Error('Tu sesión o permisos cambiaron. Actualiza la página.');return true;}
    function selectControl(label,values,current,onChange){
        const wrap=el('label','workspace-select',label),input=el('select');const all=el('option','','Todos');all.value='';input.append(all);
        for(const item of values||[]){const opt=el('option','',item.name||item.id);opt.value=item.id;input.append(opt);}
        input.value=current||'';input.addEventListener('change',()=>onChange(input.value));wrap.append(input);return wrap;
    }
    function filters(data,s,change){
        const wrap=el('div','workspace-filters');
        const groups=(data.groups||[]).filter(g=>(!s.sports_center_id||g.sports_center_id===s.sports_center_id)&&(!s.discipline_id||g.discipline_id===s.discipline_id));
        if((data.centers||[]).length)wrap.append(selectControl('Centro deportivo',data.centers,s.sports_center_id,v=>{s.sports_center_id=v;s.group_id='';change();}));
        if((data.disciplines||[]).length)wrap.append(selectControl('Disciplina',data.disciplines,s.discipline_id,v=>{s.discipline_id=v;s.group_id='';change();}));
        if((data.groups||[]).length)wrap.append(selectControl('Grupo',groups,s.group_id,v=>{s.group_id=v;change();}));
        if(wrap.children.length)wrap.append(button('Limpiar filtros',()=>{s.sports_center_id='';s.discipline_id='';s.group_id='';change();},'panel-text-button workspace-clear'));
        return wrap;
    }
    function monthBar(s,change,serverToday){
        const wrap=el('div','calendar-monthbar'),label=el('h2','calendar-month',monthLabel(s.month));
        const buttons=el('div','calendar-controls');
        const prev=button('‹',()=>{s.month=move(s.month,-1);change();}),next=button('›',()=>{s.month=move(s.month,1);change();});
        prev.setAttribute('aria-label','Mes anterior');next.setAttribute('aria-label','Mes siguiente');
        prev.disabled=s.month<='2000-01';next.disabled=s.month>='2099-12';
        buttons.append(prev,button('Hoy',()=>{s.month=(serverToday||'').slice(0,7)||monthNow();change();}),next);
        wrap.append(label,buttons);return wrap;
    }
    const activityStatus={planned:'Horario previsto',scheduled:'Programada',completed:'Finalizada',cancelled:'Cancelada'};
    const itemLabel=item=>item.kind==='class'?(item.start_time||'')+' '+item.name:item.name;
    function match(item,s,groups){
        if(s.sports_center_id&&item.sports_center_id!==s.sports_center_id)return false;
        if(s.discipline_id&&(item.kind==='class'?item.discipline_id!==s.discipline_id:(item.discipline_ids||[]).length&&!item.discipline_ids.includes(s.discipline_id)))return false;
        if(s.group_id){const g=groups.find(g=>g.id===s.group_id);if(item.kind==='class')return item.group_id===s.group_id;return !!g&&g.sports_center_id===item.sports_center_id&&(!(item.discipline_ids||[]).length||item.discipline_ids.includes(g.discipline_id));}
        return true;
    }
    function closeActivity(){const dialog=$('activity-dialog');if(dialog?.open)dialog.close();if($('activity-body'))$('activity-body').replaceChildren();if($('activity-actions'))$('activity-actions').replaceChildren();}
    $('activity-close').addEventListener('click',closeActivity);
    function showActivity(item,data,profile,open){
        const dialog=$('activity-dialog');if(dialog.open)closeActivity();
        const body=$('activity-body'),actions=$('activity-actions');
        $('activity-title').textContent=item.name;
        const meta=el('div','activity-meta');
        for(const [label,value] of [['Tipo',item.kind==='class'?'Clase':'Evento'],['Fecha',dayLabel(item.date)+(item.end_date&&item.end_date!==item.date?' – '+dayLabel(item.end_date):'')],
            ['Horario',item.start_time?item.start_time+' – '+item.end_time:null],['Centro',data.centers?.find(c=>c.id===item.sports_center_id)?.name],['Estado',activityStatus[item.status]||ops.labelStatus(item.status)],['Lugar',item.location],['Tema',item.topic],['Descripción',item.description]]){
            if(value) {const p=el('p');p.append(el('small','',label),el('strong','',value));meta.append(p);}
        }
        body.replaceChildren(meta);actions.replaceChildren(button('Cerrar',closeActivity));
        const run=(resource,action,ref)=>{closeActivity();open(resource,action,ref);};
        if(item.kind==='class'){
            if(item.can_operate&&item.id&&ops.allowed('class_sessions','view',profile,item))actions.append(button('Consultar clase',()=>run('class_sessions','view',item.id)));
            if(item.can_operate&&item.id&&item.status!=='cancelled'&&ops.allowed('class_sessions','attendance',profile,item))actions.append(button('Asistencia',()=>run('class_sessions','attendance',item.id),'panel-button panel-button-blue'));
            if(item.can_operate&&!item.id&&ops.allowed('class_sessions','create',profile,{organization_id:profile.organization.id,sports_center_id:item.sports_center_id}))actions.append(button('Registrar clase',()=>run('class_sessions','create',{group_id:item.group_id,date:item.date,start_time:item.start_time,end_time:item.end_time,sports_center_id:item.sports_center_id,organization_id:profile.organization.id}),'panel-button panel-button-blue'));
        }else{
            if(ops.allowed('events','view',profile,item))actions.append(button('Consultar evento',()=>run('events','view',item.id)));
            if(ops.allowed('events','participants',profile,item))actions.append(button('Participantes',()=>run('events','participants',item.id),'panel-button panel-button-blue'));
        }
        dialog.showModal();
    }
    async function calendar(root,profile,live,open){
        const s=state(profile,'calendar');let request=0;
        async function fetchMonth(){
            const id=++request,month=s.month;root.replaceChildren(heading('Calendario'),el('p','panel-empty','Consultando actividades…'));
            try{
                const data=await api.calendar(month);
                if(id!==request||!await verify(profile,live)||id!==request)return;
                draw(data);
            }catch(err){if(id===request&&live())root.replaceChildren(heading('Calendario'),el('p','panel-alert',err.message),button('Volver a intentar',fetchMonth));}
        }
        function draw(data){
            if(!live())return;
            for(const [field,values] of [['sports_center_id',data.centers],['discipline_id',data.disciplines],['group_id',data.groups]])if(s[field]&&!values.some(v=>v.id===s[field]))s[field]='';
            const title=heading('Calendario'),legend=el('div','calendar-legend');
            legend.append(el('span','class-key','Clases'),el('span','event-key','Eventos'));title.append(legend);
            const card=el('section','calendar-card');
            card.append(monthBar(s,fetchMonth,data.today),filters(data,s,()=>draw(data)));
            const visible=data.items.filter(i=>match(i,s,data.groups));
            const [y,m]=s.month.split('-').map(Number),first=new Date(Date.UTC(y,m-1,1)),days=new Date(Date.UTC(y,m,0)).getUTCDate(),offset=(first.getUTCDay()+6)%7;
            const grid=el('div','calendar-grid'),agenda=el('div','calendar-agenda');
            if(!s.selectedDay||!s.selectedDay.startsWith(s.month))s.selectedDay=data.today.startsWith(s.month)?data.today:s.month+'-01';
            const mobileDays=[];
            for(const label of ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'])grid.append(el('div','calendar-weekday',label));
            for(let i=0;i<offset;i++)grid.append(el('div','calendar-day outside'));
            let total=0;
            for(let num=1;num<=days;num++){
                const date=s.month+'-'+String(num).padStart(2,'0'),list=visible.filter(i=>i.date<=date&&(i.end_date||i.date)>=date).sort((a,b)=>(a.start_time||'').localeCompare(b.start_time||'')||a.name.localeCompare(b.name));
                total+=list.length;
                const cell=el('div','calendar-day'+(date===data.today?' current-day':'')),number=el('span','day-number',num);
                cell.append(number);
                const mobile=button(String(num),()=>{s.selectedDay=date;draw(data);},'calendar-mobile-day');
                mobile.setAttribute('aria-label',dayLabel(date)+' · '+list.length+' actividades');mobile.setAttribute('aria-pressed',String(date===s.selectedDay));
                const dots=el('span','calendar-dots');
                if(list.some(i=>i.kind==='class'))dots.append(el('i','class-dot'));if(list.some(i=>i.kind==='event'))dots.append(el('i','event-dot'));
                mobile.append(dots);cell.append(mobile);
                for(const item of list.slice(0,3)){const b=button(itemLabel(item),()=>showActivity(item,data,profile,open),'calendar-item '+item.kind+(item.status==='cancelled'?' cancelled':''));b.title=itemLabel(item);cell.append(b);}
                if(list.length>3){
                    const more=button('+'+(list.length-3)+' más',()=>{extra.hidden=!extra.hidden;more.textContent=extra.hidden?'+'+(list.length-3)+' más':'Mostrar menos';},'calendar-more');
                    const extra=el('div','calendar-extra');extra.hidden=true;for(const item of list.slice(3))extra.append(button(itemLabel(item),()=>showActivity(item,data,profile,open),'calendar-item '+item.kind+(item.status==='cancelled'?' cancelled':'')));cell.append(more,extra);
                }
                grid.append(cell);
                if(date===s.selectedDay){const section=el('section','agenda-day');section.append(el('h3','',dayLabel(date)));if(!list.length)section.append(el('p','form-hint','No hay actividades en este día.'));for(const item of list)section.append(button(itemLabel(item),()=>showActivity(item,data,profile,open),'calendar-item '+item.kind+(item.status==='cancelled'?' cancelled':'')));agenda.append(section);}
            }
            while((grid.children.length-7)%7)grid.append(el('div','calendar-day outside'));
            card.append(grid,agenda);
            if(!total)card.append(el('p','calendar-empty','No hay actividades para este mes y filtros.'));
            root.replaceChildren(title,card);
        }
        await fetchMonth();
    }
    async function metrics(root,profile,live){
        const s=state(profile,'metrics');let request=0;
        async function load(){
            const id=++request;root.replaceChildren(heading('Métricas','Métricas'),el('p','panel-empty','Calculando indicadores…'));
            try{
                const data=await api.metrics(s);
                if(id!==request||!await verify(profile,live)||id!==request)return;
                draw(data);
            }catch(err){if(id===request&&live())root.replaceChildren(heading('Métricas','Métricas'),el('p','panel-alert',err.message),button('Volver a intentar',load));}
        }
        function draw(data){
            const panel=el('section','metrics-controls calendar-card');panel.append(monthBar(s,load),filters(data,s,load));
            const m=data.metrics||{},cards=el('div','metrics-grid'),money=k=>ops.money(m[k],data.currency);
            const add=(key,label,format=()=>m[key])=>{if(!Object.hasOwn(m,key))return;const c=el('article','metric-card');c.append(el('span','',label),el('strong','',format()??'Sin datos'));cards.append(c);};
            const titles={students:'Alumnos activos',teachers:'Profesores activos',disciplines:'Disciplinas activas',groups:'Grupos activos',enrollments:'Inscripciones del mes',classes:'Clases registradas',events:'Eventos del mes',paid_months:'Mensualidades liquidadas',overdue_months:'Mensualidades vencidas'};
            for(const k of ['students','teachers','disciplines','groups','enrollments','classes','events'])add(k,titles[k]);
            add('attendance','Asistencia (presentes y retardos)',()=>m.attendance==null?'Sin datos':m.attendance+' %');
            add('received','Ingresos del mes',()=>money('received'));add('charged','Cargos del mes',()=>money('charged'));add('balance','Saldo pendiente del mes',()=>money('balance'));add('paid_months',titles.paid_months);add('overdue_months',titles.overdue_months);
            const nodes=[heading('Métricas','Métricas'),panel,cards];
            if(Object.hasOwn(m,'received')){
                const chart=el('section','metric-chart calendar-card');chart.append(el('h2','','Comparativa de ingresos'));
                const maximum=Math.max(m.received,m.previous_received,1);
                for(const [label,value] of [[monthLabel(move(s.month,-1)),m.previous_received],[monthLabel(s.month),m.received]]){
                    const row=el('div','chart-row'),bar=el('progress');bar.max=maximum;bar.value=value;bar.setAttribute('aria-label',label+' '+ops.money(value,data.currency));row.append(el('span','',label),bar,el('strong','',ops.money(value,data.currency)));chart.append(row);
                }nodes.push(chart);
            }
            if(data.financeFilteredUnavailable)nodes.push(el('p','panel-empty','Los filtros financieros requieren permiso de lectura de alumnos e inscripciones.'));
            nodes.push(el('p','workspace-note','Los totales activos corresponden al estado actual. Los ingresos, cargos y asistencia corresponden al mes elegido. Los importes se muestran en la moneda actual de la organización; no se suman otras monedas.'));
            root.replaceChildren(...nodes);
        }
        await load();
    }
    const attendanceLabels={pending:'Pendiente',present:'Presente',absent:'Ausente',late:'Retardo',excused:'Justificada'};
    const labelState=v=>v==='active'?'Activo':v==='inactive'?'Inactivo':ops.labelStatus(v);
    function listTable(rows,columns){
        if(!rows?.length)return el('p','panel-empty','No hay registros disponibles.');
        const wrap=el('div','table-card table-scroll'),table=el('table'),thead=el('thead'),head=el('tr'),tbody=el('tbody');
        for(const [label] of columns){const th=el('th','',label);th.scope='col';head.append(th);}thead.append(head);table.append(thead,tbody);
        for(const row of rows){const tr=el('tr');for(const [,fn] of columns){const v=fn(row);tr.append(el('td','',v==null||v===''?'—':v));}tbody.append(tr);}
        wrap.append(table);return wrap;
    }
    async function student(root,profile,live,id,open){
        root.replaceChildren(heading('Expediente del alumno','Alumnos'),el('p','panel-empty','Consultando expediente…'));
        try{
            const [row,data]=await Promise.all([api.getRecord('students',id),api.studentHistory(id)]);
            if(!await verify(profile,live))return;
            const name=[row.user?.first_name,row.user?.last_name,row.user?.second_last_name].filter(Boolean).join(' ')||row.user?.nick_name||row.enrollment_number||'Alumno';
            const header=heading(name,'Alumnos / Expediente'),back=el('a','panel-button','‹ Volver a alumnos');back.href='#students';header.append(back);
            const tabs=el('div','workspace-tabs'),content=el('div','student-content');
            const details=new Map((row.enrollment_details||[]).map(e=>[e.id,e])),groupNames=new Map((row.enrollments||[]).map(e=>[e.group_id,details.get(e.id)?.group_name||e.group_id]));
            const sections=[['General',()=>{
                const card=el('div','student-summary calendar-card');const avatar=el('span','student-avatar',name.split(' ').slice(0,2).map(s=>s[0]).join('').toUpperCase());
                // El catálogo de imágenes actual conserva la política CSP. Solo utilizar imágenes del mismo origen.
                if(row.user?.image){try{const u=new URL(row.user.image,location.origin);if(u.origin===location.origin){const img=el('img','student-avatar');img.src=u.href;img.alt='';card.append(img);}else card.append(avatar);}catch{card.append(avatar);}}else card.append(avatar);
                const info=el('div');info.append(el('h2','',name),el('p','','Matrícula: '+(row.enrollment_number||'—')),el('p','','Estado: '+labelState(row.state)),el('p','','Registro: '+(row.registration_date||'—')));
                card.append(info,button('Ver datos completos',()=>open('students','view',row.id)));return card;
            }],['Inscripciones',()=>{const box=el('div');box.append(button('Administrar inscripciones',()=>open('students','enrollments',row.id)),listTable(row.enrollments||[],[['Grupo',r=>details.get(r.id)?.group_name||r.group_id],['Disciplina',r=>details.get(r.id)?.discipline_name],['Nivel',r=>details.get(r.id)?.level_name],['Inicio',r=>r.start_date],['Estado',r=>labelState(r.state)]]));return box;}]];
            if(data.attendance)sections.push(['Asistencias',()=>listTable(data.attendance,[['Fecha',r=>r.date],['Grupo',r=>groupNames.get(r.group_id)||r.group_id],['Asistencia',r=>attendanceLabels[r.status]||r.status],['Observaciones',r=>r.observations]])]);
            if(data.evaluations)sections.push(['Evaluaciones',()=>listTable(data.evaluations,[['Fecha',r=>r.date],['Evaluación',r=>r.title],['Resultado',r=>ops.labelStatus(r.result)],['Puntuación',r=>r.score==null?'—':r.score+' / '+r.maximum_score]])]);
            if(data.charges||data.payments)sections.push(['Finanzas',()=>{const box=el('div','student-finance');
                if(data.charges){box.append(el('h2','','Cargos y saldos'),listTable(data.charges,[['Concepto',r=>r.concept],['Vencimiento',r=>r.due_date],['Total',r=>ops.money(r.total,r.currency)],['Saldo',r=>ops.money(r.balance,r.currency)],['Estado',r=>ops.labelStatus(r.status)]]));}
                if(data.payments)box.append(el('h2','','Historial de pagos'),listTable(data.payments,[['Folio',r=>r.receipt_number],['Fecha',r=>r.payment_date],['Importe',r=>ops.money(r.amount,r.currency)],['Estado',r=>ops.labelStatus(r.status)]]));return box;}]);
            if(data.events)sections.push(['Eventos',()=>listTable(data.events,[['Evento',r=>r.name],['Inicio',r=>r.start_date],['Fin',r=>r.end_date],['Lugar',r=>r.location],['Participación',r=>labelState(r.participation_state)],['Estado del evento',r=>labelState(r.state)]])]);
            const s=state(profile,'student:'+id);
            function select(index){s.tab=index;[...tabs.children].forEach((n,i)=>n.setAttribute('aria-pressed',String(i===index)));content.replaceChildren(sections[index][1]());}
            sections.forEach(([label],i)=>tabs.append(button(label,()=>select(i),'workspace-tab')));
            root.replaceChildren(header,tabs,content);select(Math.min(s.tab||0,sections.length-1));
        }catch(err){if(live())root.replaceChildren(heading('Expediente del alumno','Alumnos'),el('p','panel-alert',err.message),button('Volver a intentar',()=>student(root,profile,live,id,open)));}
    }
    window.NovaWorkspace={calendar,metrics,student,clear,closeActivity};
})();
