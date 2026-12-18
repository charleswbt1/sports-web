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
                    'No se pudo completar la operación.';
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
            students: '/api/students'
        });

        function pathFor(resource, id) {
            if (!Object.hasOwn(resources, resource)) throw new ApiError('Módulo no disponible.');
            if (id === undefined) return resources[resource];
            if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,150}$/.test(id)) throw new ApiError('Identificador inválido.');
            return resources[resource] + '?' + new URLSearchParams({ id });
        }

        function listRecords(resource) {
            return request(pathFor(resource) + '?limit=100');
        }

        function createRecord(resource, data) {
            return request(pathFor(resource), 'POST', data);
        }

        function updateRecord(resource, id, data) {
            return request(pathFor(resource, id), 'PATCH', data);
        }

        function deactivateRecord(resource, id) {
            if (resource === 'organizations') return updateRecord(resource, id, { state: 'inactive' });
            if (!['sports_centers', 'roles', 'memberships', 'disciplines', 'teachers', 'groups', 'students'].includes(resource)) throw new ApiError('La baja no está disponible en este módulo.');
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

        return {
            listRecords,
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
