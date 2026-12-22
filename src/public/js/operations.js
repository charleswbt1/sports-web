'use strict';

// Formularios de los módulos operativos. Cada detalle conserva sus DTO y rutas.
(function(){
    const configs={
        class_sessions:{noun:'clase',center:true,edit:true,remove:true},
        evaluations:{noun:'evaluación',center:true,edit:true,remove:true},
        payment_plans:{noun:'plan de pago',edit:true,remove:true,activate:true},
        charges:{noun:'cargo',remove:true},
        payments:{noun:'pago',remove:true},
        events:{noun:'evento',edit:true,remove:true},
        notifications:{noun:'notificación',remove:true},
        my_notifications:{noun:'notificación'}
    };
    const has=resource=>Object.hasOwn(configs,resource);
    const permission=(resource,action,profile)=>Array.isArray(profile?.organization?.permissions)&&profile.organization.permissions.includes(resource+'.'+action);
    function allowed(resource,action,profile,row){
        if(!has(resource)||!profile?.organization?.id||!profile?.user?.id)return false;
        if(resource==='my_notifications')return action==='view'||(action==='read'&&row?.is_read!==true);
        const config=configs[resource],org=profile.organization;
        if(row?.organization_id&&row.organization_id!==org.id)return false;
        if(!config.center&&org.all_sports_centers!==true)return false;
        if(config.center&&row&&org.all_sports_centers!==true&&!(org.sports_center_ids||[]).includes(row.sports_center_id))return false;
        if(action==='create')return permission(resource,'create',profile);
        if(action==='edit')return config.edit===true&&row?.state==='active'&&permission(resource,'update',profile);
        if(action==='activate')return config.activate===true&&row?.state==='inactive'&&permission(resource,'update',profile);
        if(action==='deactivate')return config.remove===true&&row?.state==='active'&&permission(resource,'delete',profile);
        if(action==='view')return permission(resource,'read',profile);
        if(action==='attendance')return resource==='class_sessions'&&permission(resource,'read',profile);
        if(action==='participants')return resource==='events'&&permission(resource,'read',profile);
        return false;
    }
    function rowActions(resource,profile,row){
        return ['edit','attendance','participants','view','read','deactivate','activate'].filter(a=>allowed(resource,a,profile,row));
    }
    const actionLabels={attendance:'Asistencia',participants:'Participantes',read:'Marcar leída'};
    const dateNow=()=>new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).reduce((result,p)=>(p.type==='year'||p.type==='month'||p.type==='day')?{...result,[p.type]:p.value}:result,{});
    const today=()=>{const d=dateNow();return d.year+'-'+d.month+'-'+d.day;};
    const statuses={scheduled:'Programada',completed:'Finalizada',cancelled:'Cancelada',draft:'Borrador',pending:'Pendiente',passed:'Aprobada',failed:'No aprobada',partial:'Parcial',paid:'Pagado',confirmed:'Confirmado',voided:'Anulado',sent:'Enviada',active:'Activo',inactive:'Inactivo'};
    const labelStatus=value=>statuses[value]||value||'—';
    const money=(amount,currency)=>amount==null?'—':new Intl.NumberFormat('es-MX',{style:'currency',currency:currency||'MXN'}).format(amount);
    const labels={
        class_sessions:{group_name:'Grupo',date:'Fecha',start_time:'Inicio',end_time:'Fin',topic:'Tema',location:'Lugar',description:'Descripción',observations:'Observaciones',status:'Estado'},
        evaluations:{student_name:'Alumno',teacher_name:'Profesor',title:'Título',date:'Fecha',description:'Descripción',type:'Tipo',criteria:'Criterios',score:'Puntuación',maximum_score:'Máxima',result:'Resultado',recommendations:'Recomendaciones',observations:'Observaciones',status:'Estado'},
        payment_plans:{name:'Plan',code:'Código',amount:'Importe',frequency:'Frecuencia',billing_day:'Día de cobro',enrollment_fee:'Cuota de inscripción',currency:'Moneda',state:'Estado'},
        charges:{user_name:'Alumno',concept:'Concepto',type:'Tipo',period:'Periodo',issue_date:'Emisión',due_date:'Vencimiento',total:'Total',paid_amount:'Pagado',balance:'Saldo',description:'Descripción',observations:'Observaciones',status:'Estado'},
        payments:{user_name:'Alumno',receipt_number:'Folio',amount:'Importe',payment_date:'Fecha de pago',method:'Método',reference:'Referencia',observations:'Observaciones',status:'Estado'},
        events:{name:'Evento',center_name:'Centro',description:'Descripción',type:'Tipo',location:'Lugar',start_date:'Inicio',end_date:'Fin',registration_start_date:'Inicio del registro',registration_end_date:'Fin del registro',capacity:'Cupo',categories:'Categorías',requirements:'Requisitos',registration_fee:'Cuota',status:'Estado',observations:'Observaciones'},
        notifications:{user_name:'Destinatario',title:'Título',message:'Mensaje',type:'Tipo',priority:'Prioridad',expiration_date:'Vencimiento',sent_date:'Enviada',is_read:'Leída',status:'Estado'},
        my_notifications:{title:'Título',message:'Mensaje',type:'Tipo',priority:'Prioridad',sent_date:'Enviada',is_read:'Leída'}
    };
    const currencyFields=new Set(['amount','total','balance','paid_amount','enrollment_fee','late_fee','registration_fee']);
    const formatValue=(key,value,row)=>{
        if(value==null||value==='')return '—';
        if(currencyFields.has(key))return money(value,row.currency);
        if(typeof value==='boolean')return value?'Sí':'No';
        if(Array.isArray(value))return value.map(v=>typeof v==='object'?v.name||v.id:String(v)).join('\n')||'—';
        if(['status','state','result'].includes(key))return labelStatus(value);
        return String(value);
    };
    function detail(fields,element,resource,row){
        for(const [key,label] of Object.entries(labels[resource]||{})){
            if(row[key]===undefined)continue;
            const block=element('div','dialog-field full');
            block.append(element('label','',label),element('p','operation-value',formatValue(key,row[key],row)));fields.append(block);
        }
    }
    const enumOptions=pairs=>pairs.map(([id,name])=>({id,name}));
    const safeOptions=list=>Array.isArray(list)?list.filter(item=>item&&typeof item.id==='string'):[];
    function formBuilder(fields,element,row={}){
        const controls=new Map();
        function field(key,label,options={}){
            const wrap=element('div','dialog-field'+(options.wide?' full':''));
            const title=element('label','',label+(options.required?' *':''));
            const input=element(options.type==='textarea'||options.type==='list'?'textarea':options.options?'select':'input');
            input.id='op-'+key;title.htmlFor=input.id;
            if(options.options){
                if(!options.required||options.placeholder!==false){const opt=element('option','','Selecciona…');opt.value='';input.append(opt);}
                const values=safeOptions(options.options);
                const selected=options.value??row[key]??options.default??'';
                if(selected!==''&&!values.some(item=>item.id===String(selected)))values.push({id:String(selected),name:String(selected)+' (guardado)'});
                for(const value of values){const opt=element('option','',value.name||value.id);opt.value=value.id;input.append(opt);}
            }else if(options.type==='textarea'||options.type==='list')input.rows=3;
            else input.type=options.type||'text';
            const value=options.value??row[key]??options.default??'';
            input.value=options.type==='list'&&Array.isArray(value)?value.join('\n'):String(value);
            input.required=!!options.required;
            if(options.maxLength)input.maxLength=options.maxLength;
            if(options.min!==undefined)input.min=options.min;
            if(options.max!==undefined)input.max=options.max;
            if(options.step!==undefined)input.step=options.step;
            wrap.append(title,input);if(options.hint)wrap.append(element('small','',options.hint));
            fields.append(wrap);controls.set(key,{input,options});
            return {input,wrap};
        }
        function select(key,label,options,extra={}){return field(key,label,{...extra,options});}
        function fillSelect(input,items,{required=false,selected='',placeholder='Selecciona…'}={}){
            input.replaceChildren();
            const opt=element('option','',placeholder);opt.value='';input.append(opt);
            const rows=safeOptions(items);
            if(selected&&!rows.some(item=>item.id===selected))rows.push({id:selected,name:selected+' (guardado)'});
            for(const item of rows){const option=element('option','',item.name||item.id);option.value=item.id;input.append(option);}
            input.required=required;input.value=selected;
        }
        function multi(key,label,options,selected=[]){
            const block=element('div','dialog-field full');
            block.append(element('label','',label));
            const list=element('div','reference-list'),inputs=[];
            const values=new Map(safeOptions(options).map(item=>[item.id,item]));
            for(const id of selected||[])if(!values.has(id))values.set(id,{id,name:id+' (guardado)'});
            for(const item of values.values()){
                const wrap=element('label','reference-option'),input=element('input');
                input.type='checkbox';input.value=item.id;input.checked=(selected||[]).includes(item.id);
                wrap.append(input,element('span','',item.name||item.id));list.append(wrap);inputs.push(input);
            }
            if(!inputs.length)list.append(element('p','form-hint','No hay opciones.'));
            block.append(list);fields.append(block);controls.set(key,{inputs,options:{multi:true}});return block;
        }
        function read(keys=null){
            const result={};
            for(const [key,control] of controls){
                if(keys&&!keys.includes(key))continue;
                const {input,inputs,options}=control;
                if(options.multi){result[key]=inputs.filter(input=>input.checked).map(input=>input.value);continue;}
                if(input.disabled)continue;
                const raw=input.value.trim();
                if(input.required&&!raw)throw new Error('Completa el campo '+(input.previousElementSibling?.textContent||key)+'.');
                if(options.type==='number'){
                    if(raw==='')result[key]=null;
                    else{const number=Number(raw);if(!Number.isFinite(number)||(options.step===1&&!Number.isInteger(number))||(options.min!==undefined&&number<options.min)||(options.max!==undefined&&number>options.max))throw new Error('Revisa el importe o número de '+(input.previousElementSibling?.textContent||key)+'.');result[key]=number;}
                }else if(options.type==='list')result[key]=raw.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
                else if(options.boolean)result[key]=raw==='true';
                else result[key]=raw||null;
            }
            return result;
        }
        const text=(key,label,extra={})=>field(key,label,{maxLength:120,...extra});
        const textarea=(key,label,extra={})=>field(key,label,{type:'textarea',wide:true,maxLength:4000,...extra});
        const number=(key,label,extra={})=>field(key,label,{type:'number',min:0,step:0.01,...extra});
        const date=(key,label,extra={})=>field(key,label,{type:'date',...extra});
        const boolean=(key,label,value=false)=>select(key,label,enumOptions([['true','Sí'],['false','No']]),{boolean:true,required:true,placeholder:false,default:String(value)});
        const enumeration=(key,label,pairs,value)=>select(key,label,enumOptions(pairs),{required:true,placeholder:false,default:value});
        return {field,select,fillSelect,multi,read,text,textarea,number,date,boolean,enumeration};
    }
    async function loadOptions(api,resource,action,row,profile){
        if(action==='view'||action==='read')return {};
        if(resource==='class_sessions'&&action==='attendance')return api.operationAction(resource,'attendance','GET',row.id);
        if(resource==='events'&&action==='participants'){
            if(!allowed(resource,'edit',profile,row))return {students:[]};
            return api.operationOptions(resource,{event_id:row.id});
        }
        if(action==='edit'&&resource==='class_sessions')return {};
        const options=await api.operationOptions(resource,resource==='payments'&&row?.charge_id?{charge_id:row.charge_id}:{});
        if(resource==='payments'&&row?.charge_id&&!(options.charges||[]).some(c=>c.id===row.charge_id))throw new Error('El cargo ya no tiene saldo disponible o no tienes acceso.');
        return options;
    }
    function render({resource,action,row,options,fields,element,profile,runAction}){
        if(action==='view'||action==='read'){
            detail(fields,element,resource,row);return {canSave:action==='read',read:()=>({})};
        }
        if(action==='attendance'){
            const editable=allowed(resource,'edit',profile,row)&&row.status!=='cancelled';
            const list=element('div','dialog-field full'),entries=[];
            const roster=Array.isArray(options.roster)?options.roster:[];
            list.append(element('p','form-hint',roster.length+' inscripciones en la lista.'));
            for(const item of roster){
                const card=element('div','level-card operation-attendance');
                card.append(element('strong','',item.name||item.student_id));
                const select=element('select');select.setAttribute('aria-label','Asistencia de '+(item.name||item.student_id));
                for(const [value,label] of [['pending','Pendiente'],['present','Presente'],['absent','Ausente'],['late','Retardo'],['excused','Justificada']]){
                    const option=element('option','',label);option.value=value;select.append(option);
                }
                select.value=item.status||'pending';select.disabled=!editable;
                const observations=element('input');observations.type='text';observations.maxLength=500;observations.placeholder='Observaciones (opcional)';
                observations.setAttribute('aria-label','Observaciones de '+(item.name||item.student_id));observations.value=item.observations||'';observations.readOnly=!editable;
                const grid=element('div','guardian-grid');grid.append(select,observations);card.append(grid);list.append(card);entries.push({item,select,observations});
            }
            if(!roster.length)list.append(element('p','form-hint','No hay alumnos inscritos en esta clase.'));
            fields.append(list);
            return {canSave:editable,read:()=>({attendance:entries.map(({item,select,observations})=>({enrollment_id:item.enrollment_id,status:select.value,observations:observations.value.trim()||null}))})};
        }
        if(action==='participants'){
            const editable=allowed(resource,'edit',profile,row),history=element('div','dialog-field full');
            const details=new Map((row.participant_details||[]).map(item=>[item.id,item.name]));
            const categories=new Map((row.categories||[]).map(item=>[item.id,item.name]));
            const people=row.participants||[];
            history.append(element('h3','dialog-group-title','Participantes'),element('p','form-hint',people.filter(p=>p.state==='active').length+' / '+row.capacity+' lugares ocupados'));
            for(const item of [...people].reverse()){
                const card=element('article','level-card'),heading=element('div','level-heading'),actions=element('div','level-actions');
                heading.append(element('strong','',details.get(item.id)||item.student_id));
                actions.append(element('span','status-label '+item.state,item.state==='active'?'Activo':'Inactivo'));
                if(editable&&item.state==='active'){
                    const button=element('button','row-button danger','Dar de baja');button.type='button';
                    button.addEventListener('click',()=>runAction('participants','DELETE',{participant_id:item.id},'¿Dar de baja a este participante?'));
                    actions.append(button);
                }
                heading.append(actions);card.append(heading,element('p','form-hint',(categories.get(item.category_id)||'Sin categoría')+' · '+item.registration_date));history.append(card);
            }
            if(!people.length)history.append(element('p','form-hint','No hay participantes registrados.'));
            fields.append(history);
            const canSave=editable&&row.allow_registration===true&&safeOptions(options.students).length>0;
            if(!canSave)return {canSave:false,read:()=>({})};
            const f=formBuilder(fields,element);
            f.select('student_id','Alumno',options.students,{required:true,wide:true});
            f.select('category_id','Categoría',row.categories||[],{required:(row.categories||[]).length>0});
            return {canSave:true,read:()=>f.read()};
        }
        const creating=action==='create',f=formBuilder(fields,element,row||{});
        const topicFields=()=>{
            f.text('topic','Tema');f.text('location','Lugar',{maxLength:500});
            f.textarea('description','Descripción');f.textarea('observations','Observaciones');
        };
        if(resource==='class_sessions'){
            if(creating){
                const group=f.select('group_id','Grupo',options.groups,{required:true,wide:true});
                const date=f.date('date','Fecha',{required:true,default:today()});
                const start=f.field('start_time','Inicio',{type:'time',required:true});
                const end=f.field('end_time','Fin',{type:'time',required:true});
                const hint=element('small','form-hint full','Selecciona grupo y fecha para sugerir un horario.');
                fields.append(hint);
                function suggest(){
                    const target=(options.groups||[]).find(g=>g.id===group.input.value);
                    const weekday=date.input.value?new Date(date.input.value+'T00:00:00').getDay()||7:null;
                    const slots=(target?.schedules||[]).filter(s=>s.day_of_week===weekday);
                    if(slots.length){start.input.value=slots[0].start_time;end.input.value=slots[0].end_time;hint.textContent='Horarios: '+slots.map(s=>s.start_time+'–'+s.end_time).join(', ');}
                    else hint.textContent='No existe horario semanal para este día; puedes registrar una clase especial.';
                }
                group.input.addEventListener('change',suggest);date.input.addEventListener('change',suggest);
            }
            topicFields();
        }else if(resource==='evaluations'){
            let group=null,discipline=null;
            if(creating){
                const student=f.select('student_id','Alumno',options.students,{required:true,wide:true});
                const enrollment=f.select('enrollment_id','Inscripción',[],{required:true,wide:true});
                const teacher=f.select('teacher_id','Profesor',[],{required:true});
                const level=f.select('next_level_id','Nivel propuesto',[],{});
                function updateEnrollment(){
                    const person=(options.students||[]).find(item=>item.id===student.input.value);
                    const values=(person?.enrollments||[]).map(item=>({id:item.id,name:(options.groups||[]).find(g=>g.id===item.group_id)?.name||item.group_id}));
                    f.fillSelect(enrollment.input,values,{required:true});updateGroup();
                }
                function updateGroup(){
                    const person=(options.students||[]).find(item=>item.id===student.input.value);
                    const selected=(person?.enrollments||[]).find(item=>item.id===enrollment.input.value);
                    group=(options.groups||[]).find(item=>item.id===selected?.group_id);
                    discipline=(options.disciplines||[]).find(item=>item.id===selected?.discipline_id);
                    f.fillSelect(teacher.input,(options.teachers||[]).filter(t=>(group?.teacher_ids||[]).includes(t.id)),{required:true});
                    f.fillSelect(level.input,discipline?.levels||[],{placeholder:'Sin propuesta'});
                }
                student.input.addEventListener('change',updateEnrollment);enrollment.input.addEventListener('change',updateGroup);
            }else{
                discipline=(options.disciplines||[]).find(item=>item.id===row.discipline_id);
                f.select('next_level_id','Nivel propuesto',discipline?.levels||[],{});
            }
            f.text('title','Título',{required:true,wide:true});f.date('date','Fecha',{required:true,default:today()});
            f.enumeration('type','Tipo',[['progress','Progreso'],['level','Cambio de nivel'],['technical','Técnica'],['other','Otra']],'progress');
            f.number('score','Puntuación',{max:10000});f.number('maximum_score','Puntuación máxima',{max:10000});
            f.field('criteria','Criterios (uno por línea)',{type:'list',wide:true,maxLength:12030});
            f.enumeration('result','Resultado',[['pending','Pendiente'],['passed','Aprobada'],['failed','No aprobada']],'pending');
            f.enumeration('status','Estado',[['draft','Borrador'],['completed','Finalizada']],'draft');
            f.textarea('description','Descripción');f.textarea('recommendations','Recomendaciones');f.textarea('observations','Observaciones');
            fields.append(element('p','form-hint full','El nivel propuesto se registra como resultado; no modifica automáticamente la inscripción.'));
        }else if(resource==='payment_plans'){
            f.text('name','Nombre',{required:true,wide:true});if(creating)f.text('code','Código',{required:true,maxLength:40,hint:'Ejemplo: MENSUALIDAD_01. Empieza con una letra.'});
            f.number('amount','Importe',{required:true,min:0.01,max:10000000});
            f.enumeration('frequency','Frecuencia',[['monthly','Mensual'],['one_time','Pago único']],'monthly');
            f.number('billing_day','Día de cobro (1–28)',{required:true,step:1,min:1,max:28,default:1});
            f.number('enrollment_fee','Cuota de inscripción',{required:true,default:0,max:10000000});
            f.boolean('is_public','Preparar publicación');
            f.multi('discipline_ids','Disciplinas (vacío: todas)',options.disciplines,row?.discipline_ids||[]);
            f.multi('group_ids','Grupos (vacío: todos)',options.groups,row?.group_ids||[]);
            fields.append(element('p','form-hint full','La moneda corresponde a la organización. Se aceptan abonos parciales sin recargos automáticos.'));
        }else if(resource==='charges'){
            const student=f.select('student_id','Alumno',options.students,{required:true,wide:true});
            const type=f.enumeration('type','Tipo',[['monthly','Mensualidad'],['enrollment','Cuota de inscripción'],['one_time','Pago único de plan'],['manual','Cargo manual']],'monthly');
            const enrollment=f.select('enrollment_id','Inscripción',[],{required:true,wide:true});
            const plan=f.select('payment_plan_id','Plan de pago',[],{required:true,wide:true});
            const period=f.field('period','Periodo AAAA-MM',{type:'month',required:true,default:today().slice(0,7)});
            const due=f.date('due_date','Fecha de vencimiento',{required:true,default:today()});
            const concept=f.text('concept','Concepto',{required:true,wide:true});
            const amount=f.number('amount','Importe',{required:true,min:0.01,max:10000000});
            const hint=element('small','form-hint full','El importe del plan se determina en el servidor.');
            fields.append(hint);f.textarea('description','Descripción');f.textarea('observations','Observaciones');
            function toggle(control,visible){control.wrap.hidden=!visible;control.input.disabled=!visible;}
            function updatePlans(){
                const person=(options.students||[]).find(item=>item.id===student.input.value);
                const selected=(person?.enrollments||[]).find(item=>item.id===enrollment.input.value);
                const kind=type.input.value;
                const plans=(options.plans||[]).filter(item=>selected&&(!(item.group_ids||[]).length||item.group_ids.includes(selected.group_id))&&
                    (!(item.discipline_ids||[]).length||item.discipline_ids.includes(selected.discipline_id))&&
                    (kind==='monthly'?item.frequency==='monthly':kind==='one_time'?item.frequency==='one_time':item.enrollment_fee>0));
                f.fillSelect(plan.input,plans.map(item=>({...item,name:item.name+' · '+money(kind==='enrollment'?item.enrollment_fee:item.amount,item.currency)})),{required:true});
                plan.input.disabled=kind==='manual';
            }
            function updateStudent(){
                const person=(options.students||[]).find(item=>item.id===student.input.value);
                f.fillSelect(enrollment.input,(person?.enrollments||[]).map(item=>({id:item.id,name:(options.groups||[]).find(g=>g.id===item.group_id)?.name||item.group_id})),{required:true});
                enrollment.input.disabled=type.input.value==='manual';updatePlans();
            }
            function updateType(){
                const manual=type.input.value==='manual',monthly=type.input.value==='monthly';
                toggle(enrollment,!manual);toggle(plan,!manual);toggle(period,monthly);toggle(due,!monthly);toggle(concept,manual);toggle(amount,manual);
                hint.textContent=manual?'Cargo independiente de un plan.':'El importe se obtiene del plan. Una mensualidad por inscripción y periodo.';
                updateStudent();
            }
            student.input.addEventListener('change',updateStudent);enrollment.input.addEventListener('change',updatePlans);type.input.addEventListener('change',updateType);updateType();
        }else if(resource==='payments'){
            const charge=f.select('charge_id','Cargo',options.charges,{required:true,wide:true});
            f.text('receipt_number','Folio único de recibo',{required:true,maxLength:80,default:'REC-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)).toUpperCase()});
            const amount=f.number('amount','Importe recibido',{required:true,min:0.01,max:10000000});
            f.enumeration('method','Método',[['cash','Efectivo'],['transfer','Transferencia'],['card','Tarjeta registrada manualmente'],['other','Otro']],'cash');
            f.date('payment_date','Fecha del pago',{required:true,default:today()});
            f.text('reference','Referencia',{maxLength:1000});f.textarea('observations','Observaciones',{maxLength:1000});
            const hint=element('small','form-hint full','Selecciona el cargo para consultar su saldo.');fields.append(hint);
            function balanceChanged(){
                const item=(options.charges||[]).find(c=>c.id===charge.input.value);amount.input.value=item?String(item.balance):'';
                amount.input.readOnly=false;
                if(item){amount.input.max=item.balance;hint.textContent='Saldo pendiente: '+money(item.balance,item.currency)+' · admite abonos parciales';}
                else{amount.input.max=10000000;hint.textContent='Selecciona un cargo vigente.';}
            }
            charge.input.addEventListener('change',balanceChanged);
            if(charge.input.value)balanceChanged();
        }else if(resource==='events'){
            f.text('name','Nombre',{required:true,wide:true});
            if(creating)f.select('sports_center_id','Centro',options.centers,{required:true});
            f.enumeration('type','Tipo',[['competition','Competencia'],['seminar','Seminario'],['exhibition','Exhibición'],['exam','Examen'],['other','Otro']],'competition');
            f.date('start_date','Inicio',{required:true});f.date('end_date','Fin',{required:true});
            f.date('registration_start_date','Inicio de registro');f.date('registration_end_date','Fin de registro');
            f.number('capacity','Cupo',{required:true,step:1,min:1,max:200});
            f.number('registration_fee','Cuota informativa',{required:true,default:0,max:10000000});
            f.text('location','Lugar',{maxLength:500});f.text('image','URL de imagen',{maxLength:500,wide:true});
            f.boolean('allow_registration','Permitir registro',true);f.boolean('is_public','Preparar publicación');
            f.textarea('description','Descripción');f.field('requirements','Requisitos (uno por línea)',{type:'list',wide:true,maxLength:12030});
            if(creating)f.field('categories','Categorías (una por línea)',{type:'list',wide:true,maxLength:6050});
            f.multi('discipline_ids','Disciplinas',options.disciplines,row?.discipline_ids||[]);
            f.multi('teacher_ids','Profesores',options.teachers,row?.teacher_ids||[]);
            f.textarea('observations','Observaciones');
            fields.append(element('p','form-hint full','Participantes internos; la cuota no genera cargos por sí sola. Las categorías no cambian después del alta.'));
        }else if(resource==='notifications'){
            f.select('user_id','Destinatario',options.users,{required:true,wide:true});
            f.text('title','Título',{required:true,wide:true});f.textarea('message','Mensaje',{required:true});
            f.enumeration('type','Tipo',[['general','General'],['payment','Pago'],['class','Clase'],['event','Evento'],['evaluation','Evaluación']],'general');
            f.enumeration('priority','Prioridad',[['normal','Normal'],['high','Alta']],'normal');
            f.date('expiration_date','Vencimiento (opcional)');
            fields.append(element('p','form-hint full','Se entrega inmediatamente en la bandeja personal. No se envían correos ni mensajes externos.'));
        }
        return {canSave:true,read:()=>{
            const data=f.read();
            if(action==='edit'){
                const normalized=value=>Array.isArray(value)?JSON.stringify(value):value??null;
                for(const key of Object.keys(data)){
                    const old=row[key];
                    if(normalized(data[key])===normalized(old))delete data[key];
                }
                if(!Object.keys(data).length)throw new Error('No hay cambios para guardar.');
            }
            return data;
        }};
    }
    async function save(api,task,data){
        if(task.action==='attendance')return api.operationAction(task.resource,'attendance','PATCH',task.row.id,data);
        if(task.action==='participants')return api.operationAction(task.resource,'participants','POST',task.row.id,data);
        if(task.action==='read')return api.operationAction('notifications','read','PATCH',task.row.id,{});
        if(task.action==='create')return api.createRecord(task.resource,data);
        if(task.action==='edit')return api.updateRecord(task.resource,task.row.id,data);
        if(task.action==='activate')return api.updateRecord(task.resource,task.row.id,{state:'active'});
        if(task.action==='deactivate')return api.deactivateRecord(task.resource,task.row.id);
        throw new Error('Operación no disponible');
    }
    window.NovaOperations={configs,has,allowed,rowActions,actionLabels,loadOptions,render,save,labelStatus,money};
})();
