'use strict';
(function(){
    const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
    function mount(parent,initial){
        const root=el('details','profile-address'),heading=el('summary','','Contactos de emergencia y tutores'),body=el('div','contact-editor'),list=el('div','level-list'),add=el('button','panel-button','+ Agregar contacto');
        add.type='button';root.append(heading,body);body.append(list,add);parent.append(root);
        let entries=[],original=[];
        function draw(){
            list.replaceChildren(...entries.map(e=>e.card));
            if(!entries.length)list.append(el('p','form-hint','Sin contactos registrados.'));
            heading.textContent='Contactos de emergencia y tutores ('+entries.length+')';add.disabled=entries.length>=5;
        }
        function append(value={}){
            if(entries.length>=5)return;
            const card=el('div','level-card'),grid=el('div','guardian-grid'),remove=el('button','row-button danger','Quitar contacto');
            remove.type='button';card.append(grid,remove);
            function field(label,key,type,max,required){
                const wrap=el('label','dialog-field',label),input=el('input');input.type=type;input.maxLength=max;input.required=required;input.value=value[key]||'';wrap.append(input);grid.append(wrap);return input;
            }
            const name=field('Nombre','name','text',200,true),relationship=field('Parentesco','relationship','text',120,true),phone=field('Teléfono','phone','tel',60,true),email=field('Correo (opcional)','email','email',254,false);
            const label=el('label','profile-reveal'),guardian=el('input');guardian.type='checkbox';guardian.checked=value.is_guardian===true;label.append(guardian,document.createTextNode('Es tutor'));grid.append(label);
            const entry={card,name,relationship,phone,email,guardian};
            remove.addEventListener('click',()=>{entries=entries.filter(e=>e!==entry);draw();});
            entries.push(entry);draw();
        }
        function read(){return entries.map(e=>{
            const name=e.name.value.trim(),relationship=e.relationship.value.trim(),phone=e.phone.value.trim();
            if(!name||!relationship||!phone){root.open=true;throw new Error('Completa nombre, parentesco y teléfono de cada contacto.');}
            return {name,relationship,phone,email:e.email.value.trim().toLowerCase()||null,is_guardian:e.guardian.checked};
        });}
        function replace(values){original=(Array.isArray(values)?values:[]).map(v=>({name:v.name||'',relationship:v.relationship||'',phone:v.phone||'',email:v.email||null,is_guardian:v.is_guardian===true}));entries=[];for(const value of original)append(value);draw();}
        add.addEventListener('click',()=>{root.open=true;append();});
        // Closed details can contain required inputs; open when native validation fails.
        root.addEventListener('invalid',()=>{root.open=true;},true);
        replace(initial);
        return {read,replace,reset:()=>replace(original),get original(){return JSON.stringify(original);}};
    }
    window.NovaContacts={mount};
})();
