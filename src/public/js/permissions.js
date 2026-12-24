'use strict';
(function(root){
    const has=(profile,key)=>Array.isArray(profile?.organization?.permissions)&&profile.organization.permissions.includes(key);
    const full=profile=>profile?.organization?.all_sports_centers===true;
    const global=profile=>profile?.user?.is_super_admin===true;
    const center=(profile,id)=>full(profile)||(profile?.organization?.sports_center_ids||[]).includes(id);
    const roleLabel=profile=>global(profile)?'Superadministrador':(profile?.organization?.role_names||[]).join(' / ')||'Cuenta de organización';
    const canDelegate=(profile,key)=>global(profile)||has(profile,key);
    root.NovaPermissions=Object.freeze({has,full,global,center,roleLabel,canDelegate});
})(window);
