'use strict';
(function(){
    const api=window.NovaApi,ops=window.NovaOperations;
    const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
    function button(label,fn,primary=false){const b=el('button','panel-button'+(primary?' panel-button-blue':''),label);b.type='button';b.addEventListener('click',fn);return b;}
    function select(label,parent){const wrap=el('label','dialog-field',label),input=el('select');input.required=true;wrap.append(input);parent.append(wrap);return input;}
    function fill(input,rows,placeholder){const empty=el('option','',placeholder);empty.value='';input.replaceChildren(empty);for(const row of rows){const option=el('option','',row.name);option.value=row.id;input.append(option);}}
    function message(box,text,error=false){box.className=error?'panel-alert':'panel-notice';box.textContent=text;box.hidden=!text;}
    async function batch(root,profile,live){
        const h=el('div','panel-page-heading'),title=el('div'),crumb=el('p','path-label'),link=el('a','','Cobranza');
        link.href='#charges';crumb.append(link,document.createTextNode(' / Cargos por grupo'));title.append(crumb,el('h1','','Generar cargos por grupo'));h.append(title);
        root.replaceChildren(h,el('p','panel-empty','Cargando grupos y planes…'));
        try{
            const [options,groupMeta]=await Promise.all([api.operationOptions('charges'),api.recordFilters('charges')]);
            if(!live())return;
            const form=el('form','calendar-card'),fields=el('fieldset','dialog-fields'),notice=el('p','panel-alert');notice.hidden=true;
            form.append(el('h2','metric-chart-title','Mensualidades'),notice,fields);
            const discipline=select('Disciplina',fields),group=select('Grupo',fields),plan=select('Plan mensual',fields);
            const periodWrap=el('label','dialog-field','Periodo'),period=el('input');period.type='month';period.required=true;
            const date=new Date(),localMonth=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0');period.value=localMonth;periodWrap.append(period);fields.append(periodWrap);
            const dueWrap=el('label','dialog-field','Fecha de vencimiento'),due=el('input');due.type='date';due.required=true;dueWrap.append(due);fields.append(dueWrap);
            const actions=el('div','profile-actions'),previewBtn=el('button','panel-button panel-button-blue','Vista previa');previewBtn.type='submit';
            const result=el('section','calendar-card batch-result');result.hidden=true;actions.append(previewBtn);form.append(actions);root.replaceChildren(h,form,result);
            const names=new Map((groupMeta.disciplines||[]).map(d=>[d.id,d.name]));
            for(const g of options.groups||[])if(g.discipline_id&&!names.has(g.discipline_id))names.set(g.discipline_id,g.discipline_name||g.discipline_id);
            fill(discipline,[...names].map(([id,name])=>({id,name})),'Selecciona disciplina');
            let key=null,busy=false,preview=null;
            function invalidate(){key=null;preview=null;result.hidden=true;message(notice,'');}
            function groupOptions(){fill(group,(options.groups||[]).filter(g=>g.discipline_id===discipline.value),'Selecciona grupo');planOptions();}
            function planOptions(){const g=(options.groups||[]).find(x=>x.id===group.value);
                fill(plan,(options.plans||[]).filter(p=>g&&p.frequency==='monthly'&&(!(p.group_ids||[]).length||p.group_ids.includes(g.id))&&(!(p.discipline_ids||[]).length||p.discipline_ids.includes(g.discipline_id))),'Selecciona plan');suggest();invalidate();}
            function suggest(){const p=(options.plans||[]).find(x=>x.id===plan.value);if(p&&period.value)due.value=period.value+'-'+String(p.billing_day).padStart(2,'0');}
            discipline.addEventListener('change',groupOptions);group.addEventListener('change',planOptions);
            plan.addEventListener('change',()=>{suggest();invalidate();});period.addEventListener('change',()=>{suggest();invalidate();});due.addEventListener('change',invalidate);
            groupOptions();
            function data(){return {group_id:group.value,payment_plan_id:plan.value,period:period.value,due_date:due.value};}
            async function verify(){const latest=await api.me();if(!live())return false;if(latest.user?.id!==profile.user.id||latest.organization?.id!==profile.organization.id||!ops.allowed('charges','create',latest)){window.location.reload();return false;}return true;}
            function lock(value){busy=value;fields.disabled=value;previewBtn.disabled=value;}
            form.addEventListener('submit',async ev=>{
                ev.preventDefault();if(busy||!live())return;
                invalidate();lock(true);
                try{if(!await verify())return;const payload=data();const r=await api.previewGroup(payload);if(!live())return;
                    preview=payload;key=r.preview_key;result.hidden=false;result.replaceChildren(el('h2','','Vista previa'),
                        el('p','batch-total',ops.money(r.total,r.currency)),
                        el('p','form-hint',r.count+' cargos por generar · '+r.skipped+' cargos existentes omitidos · '+ops.money(r.amount,r.currency)+' por alumno · vence '+r.due_date));
                    const list=el('ul','batch-list');for(const student of r.students||[])list.append(el('li','',student.name));result.append(list);
                    if(!r.count)result.append(el('p','panel-empty','No hay mensualidades pendientes de generar para este grupo y periodo.'));
                    else result.append(button('Confirmar '+r.count+' cargos',commit,true));
                }catch(err){if(live())message(notice,err.message||'No se pudo realizar la vista previa.',true);}finally{lock(false);}
            });
            async function commit(){
                if(busy||!key||!preview||!live())return;
                lock(true);const btn=result.querySelector('button');if(btn)btn.disabled=true;
                try{if(!await verify())return;const r=await api.createGroupCharges({...preview,preview_key:key});if(!live())return;
                    key=null;preview=null;result.replaceChildren(el('h2','','Cargos generados'),el('p','panel-notice',r.count+' mensualidades registradas. Los registros existentes no se duplicaron.'));
                    const back=el('a','panel-button','Ir a Cobranza');back.href='#charges';result.append(back);
                }catch(err){if(live()){invalidate();message(notice,err.message||'No se pudo confirmar; genera una nueva vista previa.',true);}}finally{lock(false);}
            }
        }catch(err){if(live())root.replaceChildren(h,el('p','panel-alert',err.message));}
    }
    async function history(row,profile,onUpdated){
        const dialog=document.getElementById('activity-dialog'),body=document.getElementById('activity-body'),actions=document.getElementById('activity-actions');
        if(dialog.open)return;
        document.getElementById('activity-title').textContent='Historial de pagos';
        actions.replaceChildren(button('Cerrar',()=>dialog.close()));body.replaceChildren(el('p','','Consultando pagos…'));
        dialog.showModal();
        async function load(){
            try{
                const [rows,latest]=await Promise.all([api.chargeHistory(row.id),api.me()]);
                if(!dialog.open)return;
                if(latest.user?.id!==profile.user.id||latest.organization?.id!==profile.organization.id){dialog.close();onUpdated();return;}
                body.replaceChildren(el('h3','',row.concept),el('p','form-hint',row.user_name+' · '+ops.money(row.total,row.currency)));
                if(!rows.length)body.append(el('p','panel-empty','Sin pagos registrados.'));
                for(const payment of rows){
                    const card=el('article','level-card'),head=el('div','level-heading');
                    head.append(el('strong','',ops.money(payment.amount,payment.currency)),el('span','status-label '+payment.state,ops.labelStatus(payment.status)));
                    card.append(head,el('p','',payment.receipt_number+' · '+payment.payment_date),el('p','form-hint',({cash:'Efectivo',transfer:'Transferencia',card:'Tarjeta',other:'Otro'})[payment.method]||payment.method||''));
                    if(payment.state==='active'&&ops.allowed('payments','deactivate',latest,payment)){
                        const annul=button('Anular pago',async()=>{
                            if(!window.confirm('¿Anular este pago? No se realiza una devolución bancaria.'))return;
                            annul.disabled=true;
                            try{const current=await api.me();if(current.user?.id!==profile.user.id||current.organization?.id!==profile.organization.id||!ops.allowed('payments','deactivate',current,payment))throw new Error('El acceso cambió.');
                                await api.deactivateRecord('payments',payment.id);dialog.close();await onUpdated();
                            }catch(err){card.append(el('p','panel-alert',err.message));annul.disabled=false;}
                        });card.append(annul);
                    }
                    body.append(card);
                }
            }catch(err){if(dialog.open)body.replaceChildren(el('p','panel-alert',err.message));}
        }
        await load();
    }
    window.NovaFinance={batch,history};
})();
