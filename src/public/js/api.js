'use strict';

// El navegador administra la cookie HttpOnly. Nunca leemos, guardamos ni
// enviamos el JWT manualmente.
(function (root) {
    class ApiError extends Error {
        constructor(message, status = 0) {
            super(message);
            this.name = 'ApiError';
            this.status = status;
        }
    }

    function createApi(apiOrigin, fetcher = root.fetch.bind(root)) {
        const origin = new URL(apiOrigin).origin;
        async function request(path, method = 'GET', data) {
            const controller = new AbortController();
            const options = {
                method,
                credentials: 'include',
                cache: 'no-store',
                redirect: 'error',
                headers: { Accept: 'application/json' },
                signal: controller.signal
            };
            if (data !== undefined) {
                options.headers['Content-Type'] = 'application/json';
                options.body = JSON.stringify(data);
            }
            let response;
            let result;
            const timeout = setTimeout(() => controller.abort(), 30000);
            try {
                response = await fetcher(origin + path, options);
                try { result = await response.json(); }
                catch {
                    if (controller.signal.aborted) throw new Error('Tiempo de espera agotado');
                    if (response.ok) throw new ApiError('La API devolvió una respuesta inesperada.');
                    result = {};
                }
            } catch (error) {
                if (error instanceof ApiError) throw error;
                throw new ApiError('No se pudo conectar con Nova Sport. Comprueba que el backend esté disponible y vuelve a intentar.');
            } finally {
                clearTimeout(timeout);
            }
            if (!response.ok) {
                const message = response.status >= 500 ? 'El servicio no está disponible por el momento.' :
                    response.status === 429 ? 'Demasiados intentos. Espera un momento antes de volver a intentar.' :
                    typeof result?.message === 'string' ? result.message.slice(0, 350) :
                    'No se pudo completar la operación (HTTP '+response.status+').';
                throw new ApiError(message, response.status);
            }
            return result;
        }
        const resources = Object.freeze({
            organizations: '/api/organizations',
            sports_centers: '/api/sports-centers',
            users: '/api/users',
            roles: '/api/roles',
            memberships: '/api/memberships',
            disciplines: '/api/disciplines',
            teachers: '/api/teachers',
            groups: '/api/groups',
            students: '/api/students',
            class_sessions: '/api/class-sessions',
            evaluations: '/api/evaluations',
            payment_plans: '/api/payment-plans',
            charges: '/api/charges',
            payments: '/api/payments',
            events: '/api/events',
            notifications: '/api/notifications',
            my_notifications: '/api/notifications/inbox'
        });

        function pathFor(resource, id) {
            if (!Object.hasOwn(resources, resource)) throw new ApiError('Módulo no disponible.');
            if (id === undefined) return resources[resource];
            if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,150}$/.test(id)) throw new ApiError('Identificador inválido.');
            return resources[resource] + '?' + new URLSearchParams({ id });
        }

        function listRecords(resource, filters={}) {
            const query=new URLSearchParams({limit:'100',...Object.fromEntries(Object.entries(filters).filter(([,v])=>v!==''&&v!==undefined&&v!==null))});
            return request(pathFor(resource) + '?' + query);
        }
        async function getRecord(resource,id) {
            const rows=await request(pathFor(resource,id));
            if(!Array.isArray(rows)||!rows.length)throw new ApiError('Registro no disponible.',404);
            return rows[0];
        }
        function dashboard(sub,params={}) {
            const query=new URLSearchParams(Object.entries(params).filter(([,v])=>v!==undefined&&v!==null&&v!==''));
            return request('/api/dashboard/'+sub+(query.size?'?'+query:''));
        }

        function createRecord(resource, data) {
            return request(pathFor(resource), 'POST', data);
        }

        function updateRecord(resource, id, data) {
            return request(pathFor(resource, id), 'PATCH', data);
        }

        function deactivateRecord(resource, id) {
            if (resource === 'organizations') return updateRecord(resource, id, { state: 'inactive' });
            if (!['sports_centers', 'roles', 'memberships', 'disciplines', 'teachers', 'groups', 'students', 'class_sessions', 'evaluations', 'payment_plans', 'charges', 'payments', 'events', 'notifications'].includes(resource)) throw new ApiError('La baja no está disponible en este módulo.');
            return request(pathFor(resource, id), 'DELETE');
        }

        function updateUserAccess(id, data) {
            // Mismo validador de id que los demás recursos.
            const path = pathFor('users', id);
            return request(path.replace('/api/users?', '/api/users/access?'), 'PATCH', data);
        }

        function enrollmentPath(studentId, enrollmentId) {
            const path = pathFor('students', studentId).replace('/api/students?', '/api/students/enrollments?');
            if (enrollmentId === undefined) return path;
            if (typeof enrollmentId !== 'string' || !/^[A-Za-z0-9_-]{1,150}$/.test(enrollmentId)) throw new ApiError('Inscripción inválida.');
            return path + '&' + new URLSearchParams({ enrollment_id: enrollmentId });
        }

        function operationOptions(resource, params = {}) {
            if (!['class_sessions','evaluations','payment_plans','charges','payments','events','notifications'].includes(resource)) throw new ApiError('Opciones no disponibles.');
            const query = new URLSearchParams();
            if (params.event_id !== undefined) {
                if (resource !== 'events' || !/^[A-Za-z0-9_-]{1,150}$/.test(params.event_id)) throw new ApiError('Evento inválido.');
                query.set('event_id', params.event_id);
            }
            if (params.charge_id !== undefined) {
                if(resource!=='payments'||!(/^[A-Za-z0-9_-]{1,150}$/).test(params.charge_id))throw new ApiError('Cargo inválido.');
                query.set('charge_id',params.charge_id);
            }
            return request(pathFor(resource) + '/options' + (query.size ? '?' + query : ''));
        }

        function operationAction(resource, sub, method, id, data, extra = {}) {
            const methods = {'class_sessions:attendance':['GET','PATCH'],'events:participants':['POST','DELETE'],'notifications:read':['PATCH']};
            if (!methods[resource + ':' + sub]?.includes(method)) throw new ApiError('Operación no disponible.');
            pathFor(resource, id);
            if (id === undefined) throw new ApiError('Identificador requerido.');
            const query = new URLSearchParams({id});
            if (extra.participant_id !== undefined) {
                if (resource !== 'events' || !/^[A-Za-z0-9_-]{1,150}$/.test(extra.participant_id)) throw new ApiError('Participante inválido.');
                query.set('participant_id', extra.participant_id);
            }
            return request(pathFor(resource) + '/' + sub + '?' + query, method, data);
        }

        return {
            listRecords, getRecord,
            membershipOptions:(action,user_id)=>request('/api/memberships/options?'+new URLSearchParams({action,...(user_id?{user_id}:{})})),
            recordFilters: resource=>request(pathFor(resource)+'/filters'),
            chargeHistory:id=>request(pathFor('charges')+'/history?'+new URLSearchParams({id})),
            previewGroup:data=>request('/api/charges/group-preview','POST',data),
            createGroupCharges:data=>request('/api/charges/group','POST',data),
            calendar: month=>dashboard('calendar',{month}),
            metrics: params=>dashboard('metrics',params),
            studentHistory: id=>dashboard('student',{id}),
            unread: ()=>dashboard('unread'),
            operationOptions,
            operationAction,
            createRecord,
            updateRecord,
            deactivateRecord,
            updateUserAccess,
            teacherOptions: () => request('/api/teachers/options'),
            groupOptions: () => request('/api/groups/options'),
            studentOptions: studentId => request(studentId === undefined ? '/api/students/options' : pathFor('students', studentId).replace('/api/students?', '/api/students/options?').replace('?id=', '?student_id=')),
            enrollStudent: (studentId, data) => request(enrollmentPath(studentId), 'POST', data),
            withdrawEnrollment: (studentId, enrollmentId) => request(enrollmentPath(studentId, enrollmentId), 'DELETE'),
            login: (email, password) => request('/api/auth/login', 'POST', { email, password }),
            me: () => request('/api/auth/me'),
            updateProfile: data => request('/api/profile', 'PATCH', data),
            changePassword: (current_password, new_password) => request('/api/auth/password', 'PATCH', { current_password, new_password }),
            organizations: () => request('/api/auth/organizations'),
            selectOrganization: organization_id => request('/api/auth/select-organization', 'POST', { organization_id }),
            logout: () => request('/api/auth/logout', 'POST'),
            createOrganization: (name, slug) => request('/api/organizations', 'POST', { name, slug })
        };
    }

    if (typeof module === 'object' && module.exports) {
        module.exports = { createApi, ApiError };
    } else if (root.NovaConfig?.apiOrigin) {
        root.NovaApi = createApi(root.NovaConfig.apiOrigin);
    }
})(globalThis);
